// Pruebas de seguridad de la base de datos.
// Prepara un PostgreSQL 17 vacío para que se parezca a Supabase (roles, auth.uid(), storage),
// ejecuta TODOS los schema*.sql en orden y comprueba que cada rol solo puede hacer lo que le toca.
// Nunca toca la base de datos real.
import pg from 'pg';
import fs from 'fs';
const R=new URL('../', import.meta.url).pathname;
// Conexión: variables PGHOST, PGPORT, PGUSER, PGPASSWORD (en GitHub, un PostgreSQL 17 de prueba)
const c=new pg.Client({database:process.env.PGDATABASE||'postgres'});await c.connect();
const q=async(s,p)=>{try{return await c.query(s,p)}catch(e){throw new Error(e.message+'\n  en: '+s.slice(0,120))}};
// --- imitación mínima de Supabase ---
await q(`create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users(id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
create schema storage; create table storage.buckets(id text primary key,name text,public boolean);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated; grant all on storage.objects to authenticated;
create publication supabase_realtime;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;`);
const archivos=fs.readdirSync(R).filter(f=>/^schema(_v\d+)?\.sql$/.test(f)).sort((a,b)=>(+(a.match(/\d+/)||[1])[0])-(+(b.match(/\d+/)||[1])[0]));
for(const f of archivos){
  const s=fs.readFileSync(R+f,'utf8');try{await c.query(s);console.log('OK  ',f)}catch(e){console.log('FALLA',f,'→',e.message);process.exitCode=1;break}
}
// --- pruebas de seguridad ---
const A='00000000-0000-0000-0000-00000000000a',T='00000000-0000-0000-0000-00000000000b',P='00000000-0000-0000-0000-00000000000c',G='00000000-0000-0000-0000-00000000000d';
await q(`insert into auth.users values ($1,'a@x'),($2,'t@x'),($3,'p@x'),($4,'g@x')`,[A,T,P,G]);
await q(`insert into perfiles(id,nombre,rol) values ($1,'Cristian','admin'),($2,'Pedro','tecnico'),($3,'Beatriz','gestor')`,[A,T,G]);
const como=async(uid,sql,p)=>{await q('begin');await q(`set local role authenticated`);await q(`select set_config('request.uid',$1,true)`,[uid]);
  try{const r=await c.query(sql,p);await q('commit');return r}catch(e){await q('rollback');return {error:e.message}}};
let ok=0,mal=0;const chk=(n,b,extra)=>{b?ok++:mal++;console.log((b?'  ✓ ':'  ✗ ')+n+(b?'':'  '+JSON.stringify(extra)))};
// alta de una cuenta nueva: queda pendiente
let r=await como(P,`insert into perfiles(id,nombre) values ($1,'Intruso') returning rol`,[P]);chk('cuenta nueva queda pendiente',r.rows?.[0]?.rol==='pendiente',r);
r=await como(P,`insert into perfiles(id,nombre,rol) values ($1,'Intruso2','admin')`,[P]);chk('no puede darse de alta como admin',!!r.error,r);
// datos
let tp=(await como(A,`insert into tipos(nombre) values ('Moldes') returning id`)).rows[0].id;
let ub=(await como(A,`insert into ubicaciones(nombre,clase) values ('F21','maquina') returning id`)).rows[0].id;
let ut=(await como(A,`insert into utillajes(codigo,nombre,tipo_id,ubicacion_id) values ('MO-1','Molde',$1,$2) returning id`,[tp,ub])).rows[0].id;
// gestores configuran (v8): crean y cambian ubicaciones y tipos; borrar sigue siendo del admin
r=await como(G,`insert into ubicaciones(nombre,clase) values ('Almacén nuevo','almacen') returning id`);chk('gestor crea un almacén',!r.error&&r.rows?.length===1,r);
const alm=r.rows?.[0]?.id;
r=await como(G,`update ubicaciones set nombre='Almacén A' where id=$1 returning nombre`,[alm]);chk('gestor modifica un almacén',r.rows?.[0]?.nombre==='Almacén A',r);
r=await como(G,`insert into tipos(nombre) values ('Matrices') returning id`);chk('gestor crea un tipo de utillaje',!r.error&&r.rows?.length===1,r);
r=await como(G,`delete from ubicaciones where id=$1`,[alm]);r=await como(A,`select count(*)::int n from ubicaciones where id=$1`,[alm]);chk('gestor no puede borrar ubicaciones',r.rows[0].n===1,r);
r=await como(T,`insert into ubicaciones(nombre,clase) values ('X','almacen')`);chk('técnico no puede crear ubicaciones',!!r.error,r);
r=await como(T,`update ubicaciones set nombre='HACK' where id=$1 returning id`,[alm]);chk('técnico no puede modificar ubicaciones',!r.rows?.length,r);
r=await como(G,`update perfiles set rol='admin' where id=$1`,[G]);r=await como(A,`select rol from perfiles where id=$1`,[G]);chk('gestor no puede hacerse admin',r.rows[0].rol==='gestor',r);
r=await como(G,`select count(*)::int n from auditoria`);chk('gestor no ve la auditoría',r.rows?.[0]?.n===0,r);
r=await como(P,`select count(*)::int n from utillajes`);chk('pendiente no ve el utillaje',r.rows?.[0]?.n===0,r);
r=await como(P,`select count(*)::int n from perfiles`);chk('pendiente solo ve su propio perfil',r.rows?.[0]?.n===1,r);
r=await como(P,`insert into movimientos(utillaje_id,usuario,accion) values ($1,'Cristian','montado')`,[ut]);chk('pendiente no puede escribir',!!r.error,r);
r=await como(T,`select count(*)::int n from utillajes`);chk('técnico sí ve el utillaje',r.rows?.[0]?.n===1,r);
r=await como(T,`insert into movimientos(utillaje_id,usuario,accion) values ($1,'Cristian','montado') returning usuario`,[ut]);chk('el nombre lo pone la base de datos (no se suplanta)',r.rows?.[0]?.usuario==='Pedro',r);
r=await como(T,`update utillajes set estado='montado' where id=$1`,[ut]);chk('técnico puede cambiar el estado',!r.error,r);
r=await como(T,`update utillajes set codigo='HACK' where id=$1`,[ut]);chk('técnico no puede cambiar el código',!!r.error,r);
r=await como(T,`insert into utillajes(codigo,nombre) values ('X','x')`);chk('técnico no puede crear utillaje',!!r.error,r);
r=await como(T,`delete from utillajes where id=$1`,[ut]);r=await como(A,`select count(*)::int n from utillajes`);chk('técnico no puede borrar',r.rows[0].n===1,r);
r=await como(T,`update perfiles set rol='admin' where id=$1`,[T]);r=await como(A,`select rol from perfiles where id=$1`,[T]);chk('técnico no puede hacerse admin',r.rows[0].rol==='tecnico',r);
r=await como(T,`select count(*)::int n from relevos`);chk('técnico no ve relevos',r.rows?.[0]?.n===0,r);
let inc=(await como(T,`insert into incidencias(utillaje_id,usuario,titulo) values ($1,'x','Fuga') returning id`,[ut])).rows[0].id;
r=await como(A,`update incidencias set estado='cerrada',cerrada_por='Otro',usuario='Otro' where id=$1 returning usuario,cerrada_por`,[inc]);chk('al cerrar: autor se conserva y cierra el conectado',r.rows?.[0]?.usuario==='Pedro'&&r.rows?.[0]?.cerrada_por==='Cristian',r);
// referencias (v9): ver todos los activos, crear y editar gestores, borrar solo admin
r=await como(G,`insert into referencias(codigo,nombre,cliente,usuario) values ('CB-40','Carcasa bomba','Cliente A','Otro') returning id,usuario`);chk('gestor crea una referencia (y la firma la base de datos)',r.rows?.[0]?.usuario==='Beatriz',r);
const ref=r.rows?.[0]?.id;
r=await como(T,`insert into referencias(codigo,nombre) values ('X','x')`);chk('técnico no puede crear referencias',!!r.error,r);
r=await como(T,`select count(*)::int n from referencias`);chk('técnico sí ve las referencias',r.rows?.[0]?.n===1,r);
r=await como(P,`select count(*)::int n from referencias`);chk('pendiente no ve las referencias',r.rows?.[0]?.n===0,r);
r=await como(G,`update utillajes set referencia_id=$1,uso='Molde' where id=$2 returning referencia_id`,[ref,ut]);chk('gestor asigna el utillaje a una referencia',r.rows?.[0]?.referencia_id===ref,r);
r=await como(T,`update utillajes set referencia_id=null where id=$1`,[ut]);chk('técnico no puede cambiar la referencia de un utillaje',!!r.error,r);
r=await como(T,`update utillajes set uso='HACK' where id=$1`,[ut]);chk('técnico no puede cambiar el uso',!!r.error,r);
r=await como(G,`update referencias set usuario='Otro' where id=$1 returning usuario`,[ref]);chk('nadie cambia quién creó la referencia',r.rows?.[0]?.usuario==='Beatriz',r);
r=await como(G,`delete from referencias where id=$1`,[ref]);r=await como(A,`select count(*)::int n from referencias`);chk('gestor no puede borrar referencias',r.rows[0].n===1,r);
r=await como(A,`delete from referencias where id=$1`,[ref]);r=await como(A,`select referencia_id from utillajes where id=$1`,[ut]);chk('al borrar una referencia el utillaje se queda sin ella (no se borra)',r.rows?.length===1&&r.rows[0].referencia_id===null,r);
r=await como(A,`select count(*)::int n from auditoria where tabla='referencias' and accion='DELETE'`);chk('borrar una referencia queda en auditoría',r.rows?.[0]?.n===1,r);
// el SQL v9 pasa los textos «pieza» antiguos a referencias, y se puede repetir sin romper nada
await q(`insert into utillajes(codigo,nombre,datos) values ('MO-9','Molde viejo','{"pieza":" Brida 3 "}')`);
try{await c.query(fs.readFileSync(R+'schema_v9.sql','utf8'));await c.query(fs.readFileSync(R+'schema_v9.sql','utf8'));r=await q(`select r.codigo from utillajes u join referencias r on r.id=u.referencia_id where u.codigo='MO-9'`);chk('v9 crea y enlaza las referencias desde «pieza» (y se puede repetir)',r.rows?.[0]?.codigo==='Brida 3',r.rows)}catch(e){chk('v9 crea y enlaza las referencias desde «pieza» (y se puede repetir)',false,e.message)}
r=await como(A,`delete from utillajes where id=$1`,[ut]);r=await como(A,`select count(*)::int n from auditoria where tabla='utillajes' and accion='DELETE'`);chk('el borrado queda en auditoría',r.rows?.[0]?.n===1,r);
r=await como(T,`select count(*)::int n from auditoria`);chk('técnico no ve la auditoría',r.rows?.[0]?.n===0,r);
r=await como(A,`delete from auditoria`);r=await como(A,`select count(*)::int n from auditoria`);chk('la auditoría no se puede borrar',r.rows[0].n>0,r);
r=await q(`select public from storage.buckets where id='fotos'`);chk('carpeta de fotos privada',r.rows[0].public===false,r.rows);
r=await como(P,`select count(*)::int n from storage.objects`);await q(`insert into storage.objects(bucket_id,name) values ('fotos','a.jpg')`);
r=await como(P,`select count(*)::int n from storage.objects`);chk('pendiente no ve fotos',r.rows?.[0]?.n===0,r);
r=await como(T,`select count(*)::int n from storage.objects`);chk('técnico sí ve fotos',r.rows?.[0]?.n===1,r);
await q('set role anon');r=await c.query(`select count(*)::int n from tipos`).catch(e=>({error:e.message}));await q('reset role');chk('sin sesión no se ve nada',!!r.error||r.rows?.[0]?.n===0,r.error||r.rows);
r=await q(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity`);chk('todas las tablas con seguridad por filas (RLS)',r.rows.length===0,r.rows);
console.log(`\n${ok} bien, ${mal} mal`);if(mal)process.exitCode=1;
await c.end();
