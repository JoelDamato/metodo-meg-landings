// /reservas-bonificacion (Walter 22/12): clon de /reservas con precarga por contact_id, etiqueta, origen y nota de la campaña.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {verify,LOCATION,CALENDARS}=require('../server/reserva.cjs');
const {ORIGEN,TAG,ORIGEN_ACTUAL_FIELD}=require('../server/reserva-bonificacion.cjs');
const q=require('../server/reserva-questions.json').fields;
process.env.MEG_GHL_API_KEY='k';
const h=require('../server/reserva-bonificacion-handler.cjs');
const ID='AbCdEfGhIjKlMnOpQrSt',S='2sg2SekJNPo7FQMGrGJS',X='DKxaXQRPf3AdTwIqAXJl';
const respuestas=()=>q.filter(f=>!f.showIf).map(f=>({id:f.id,value:f.type==='multiple_options'?[f.picklistOptions[0]]:f.picklistOptions[0]}));
const contacto=()=>({id:ID,locationId:LOCATION,firstName:'Juana',lastName:'Pérez',phone:'+5491155551234',email:'juana@example.com',customFields:respuestas()});
function mundo(t,{c=contacto(),events=[],falla=()=>false,libre=true}={}){
 const calls=[];
 t.mock.method(console,'error',()=>{});
 t.mock.method(global,'fetch',async(u,o={})=>{
  const path=new URL(u).pathname,method=o.method||'GET',body=o.body&&JSON.parse(o.body);calls.push({path,method,body});
  const ok=d=>({ok:true,status:200,json:async()=>d}),mal={ok:false,status:422,json:async()=>({})};
  if(falla(path,method,body))return mal;
  if(path.endsWith('/free-slots'))return ok(libre?{'2099-01-05':{slots:['2099-01-05T10:00:00-03:00']}}:{});
  if(path.endsWith('/appointments')&&method==='GET')return ok({events});
  if(path==='/calendars/events/appointments')return ok({id:'cita1'});
  if(path==='/contacts/upsert')return ok({contact:{id:'nuevo'}});
  if(path==='/contacts/'+ID&&method==='GET')return c?ok({contact:c}):mal;
  return ok({});
 });
 return calls;
}
async function post(body,origin='https://metodo.matirandazzook.com'){let status=200,out;await h({method:'POST',body,headers:{origin}},{setHeader(){},status(s){status=s;return this},json(d){out=d;return this}});return {status,...out};}
const abrir=()=>post({accion:'precarga',contact_id:ID});
const agendar=c=>post({accion:'reservar',comprobante:c,inicio:'2099-01-05T10:00:00-03:00',tz:'America/Argentina/Buenos_Aires'});
const tags=calls=>calls.filter(c=>c.path.endsWith('/tags')).flatMap(c=>c.body.tags);
const origen=b=>b.customFields.find(f=>f.id===ORIGEN_ACTUAL_FIELD).field_value;

test('la etiqueta y el origen son los que pidió Walter',()=>{assert.equal(TAG,'bonificacion_diciembre_2026');assert.equal(ORIGEN,'Postulacion Meg - Bonificacion Diciembre 2026');});
test('abrir el link completo: comprobante, sin escribir en GHL ni exponer datos',async t=>{
 const calls=mundo(t),d=await abrir();
 assert.equal(d.nombre,'Juana');assert.equal(d.telefono,'1234');assert.deepEqual(d.faltan,[]);assert.equal(verify(d.comprobante,'k').id,ID);
 assert.ok(calls.every(c=>c.method==='GET'));
 const v=JSON.stringify({...d,comprobante:''});for(const s of ['juana@example.com','55551234','Pérez'])assert.ok(!v.includes(s));
});
test('agendar: origen antes de la cita, etiqueta y nota después, en el calendario que corresponde',async t=>{
 const calls=mundo(t),d=await abrir();calls.length=0;const r=await agendar(d.comprobante);
 assert.equal(r.appointmentId,'cita1');
 const w=calls.filter(c=>c.method!=='GET');assert.equal(w[0].method,'PUT');assert.equal(origen(w[0].body),ORIGEN);
 assert.equal(w[1].path,'/calendars/events/appointments');assert.equal(w[1].body.calendarId,CALENDARS[d.agenda]);assert.equal(w[1].body.contactId,ID);
 assert.deepEqual(tags(calls),[TAG]);assert.ok(calls.find(c=>c.path.endsWith('/notes')).body.body.includes('5/1/99, 10:00'));
});
test('horario ocupado: ni etiqueta ni nota',async t=>{const calls=mundo(t,{libre:false}),d=await abrir();const r=await agendar(d.comprobante);assert.equal(r.status,409);assert.equal(r.ocupado,true);assert.deepEqual(tags(calls),[]);});
test('completar lo que falta: sobre el mismo contacto, con etiqueta, origen y nota, sin pisar atribución',async t=>{
 const c=contacto();c.email='';c.customFields=c.customFields.map(f=>f.id===S?{...f,value:'Solamente con planillas Excel'}:f);
 const calls=mundo(t,{c});assert.deepEqual((await abrir()).faltan,['email',X]);
 const r=await post({accion:'registro',contact_id:ID,phone:'',email:'nuevo@example.com',[X]:'Sí'});assert.equal(r.ok,true);
 assert.ok(!calls.some(x=>x.path==='/contacts/upsert'));const put=calls.find(x=>x.method==='PUT').body;
 assert.equal(put.email,'nuevo@example.com');assert.ok(!('phone' in put)&&!('firstName' in put));assert.equal(origen(put),ORIGEN);
 assert.ok(put.customFields.every(f=>f.field_value!==''));assert.ok(tags(calls).includes(TAG));assert.ok(calls.some(x=>x.path.endsWith('/notes')));
});
test('sin contact_id: formulario completo, con la misma etiqueta y origen',async t=>{
 const calls=mundo(t),b={accion:'registro',name:'Ana Paz',country:'54',phone:'11 5555-1234',email:'ana@example.com',agendaset:'NI'};for(const f of respuestas())b[f.id]=[].concat(f.value)[0];
 const r=await post(b);assert.equal(r.ok,true);assert.ok(['plus','resto','noaplica'].includes(r.agenda));
 assert.equal(origen(calls.find(x=>x.path==='/contacts/upsert').body),ORIGEN);assert.ok(tags(calls).includes(TAG));
});
test('si fallan la etiqueta y la nota, la reserva sale igual',async t=>{mundo(t,{falla:p=>/(tags|notes)$/.test(p)});const d=await abrir();assert.equal((await agendar(d.comprobante)).ok,true);});
test('con una llamada futura no agenda otra; cancelada o pasada, sí',async t=>{
 const e=x=>({id:'c',calendarId:CALENDARS.plus,appointmentStatus:'confirmed',startTime:'2099-01-05 10:00:00',...x}),events=[];
 const calls=mundo(t,{events}),{comprobante}=await abrir();events[0]=e();
 assert.equal((await abrir()).yaReservada,true);assert.equal((await agendar(comprobante)).yaReservada,true);assert.ok(!calls.some(c=>c.method!=='GET'));
 for(const x of [{appointmentStatus:'cancelled'},{startTime:'2020-01-05 10:00:00'}]){events[0]=e(x);assert.ok((await abrir()).comprobante);}
});
test('id inexistente, de otra cuenta o sin reemplazar; y origen ajeno',async t=>{
 mundo(t,{c:null});assert.equal((await abrir()).encontrado,false);
 t.mock.restoreAll();mundo(t,{c:{...contacto(),locationId:'otra'}});assert.equal((await abrir()).encontrado,false);
 t.mock.restoreAll();const calls=mundo(t);assert.equal((await post({accion:'precarga',contact_id:'{{contact.id}}'})).encontrado,false);assert.equal(calls.length,0);
 assert.equal((await post({accion:'precarga',contact_id:ID},'https://otro.com')).status,403);
});
test('/reservas queda sin precarga y el clon usa su propia API',()=>{
 const w=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 assert.ok(!w('web/reservas.js').includes('precarga'));assert.ok(w('dist/reservas.html').includes('src="/reservas.js"'));
 assert.ok(w('dist/reservas-bonificacion.html').includes('src="/reservas-bonificacion.js"'));
 assert.equal(w('web/reservas-bonificacion.js').split("fetch('/api/reserva-bonificacion'").length,4);
});
