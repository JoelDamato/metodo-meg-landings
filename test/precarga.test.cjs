// Link personalizado /reservas?contact_id=… (Walter 22/12): precarga desde GHL sin exponer datos ni escribir al abrir.
const {test}=require('node:test');const assert=require('node:assert/strict');
const {verify,LOCATION,CALENDARS,ORIGEN_ACTUAL_FIELD,origenDe}=require('../server/reserva.cjs');
const q=require('../server/reserva-questions.json').fields;
process.env.MEG_GHL_API_KEY='k';
const h=require('../server/reserva-handler.cjs');
const ID='AbCdEfGhIjKlMnOpQrSt',S='2sg2SekJNPo7FQMGrGJS',X='DKxaXQRPf3AdTwIqAXJl',ORIGEN='Postulacion Meg - Bonificacion Diciembre 2026';
const contacto=()=>({id:ID,locationId:LOCATION,firstName:'Juana',lastName:'Pérez',phone:'+5491155551234',email:'juana@example.com',
 customFields:q.filter(f=>!f.showIf).map(f=>({id:f.id,value:f.type==='multiple_options'?[f.picklistOptions[0]]:f.picklistOptions[0]}))});
function mundo(t,{c=contacto(),events=[]}={}){
 const calls=[];
 t.mock.method(global,'fetch',async(u,o={})=>{
  const path=new URL(u).pathname,method=o.method||'GET',body=o.body&&JSON.parse(o.body);calls.push({path,method,body});
  const ok=d=>({ok:true,status:200,json:async()=>d});
  if(path.endsWith('/free-slots'))return ok({'2099-01-05':{slots:['2099-01-05T10:00:00-03:00']}});
  if(path.endsWith('/appointments')&&method==='GET')return ok({events});
  if(path==='/calendars/events/appointments')return ok({id:'cita1'});
  if(path==='/contacts/upsert')return ok({contact:{id:'nuevo'}});
  if(path==='/contacts/'+ID)return c?ok({contact:c}):{ok:false,status:404,json:async()=>({})};
  return ok({});
 });
 return calls;
}
async function post(body){let status=200,out;await h({method:'POST',body,headers:{origin:'https://metodo.matirandazzook.com'}},{setHeader(){},status(s){status=s;return this},json(d){out=d}});return {status,...out};}
const abrir=(x={})=>post({accion:'precarga',contact_id:ID,origen_actual:ORIGEN,...x});

test('contacto completo: directo al calendario, sin escribir en GHL ni exponer teléfono, email o respuestas',async t=>{
 const calls=mundo(t),d=await abrir();
 assert.equal(d.nombre,'Juana');assert.equal(d.telefono,'1234');assert.deepEqual(d.faltan,[]);
 const r=verify(d.comprobante,'k');assert.equal(r.id,ID);assert.equal(r.o,ORIGEN);
 assert.ok(calls.every(c=>c.method==='GET'));
 const visible=JSON.stringify({...d,comprobante:''});for(const s of ['juana@example.com','55551234','Pérez'])assert.ok(!visible.includes(s));
});
test('al confirmar guarda el origen de campaña antes de crear la cita en el calendario que corresponde',async t=>{
 const calls=mundo(t),d=await abrir();calls.length=0;
 const r=await post({accion:'reservar',comprobante:d.comprobante,inicio:'2099-01-05T10:00:00-03:00',tz:'America/Argentina/Buenos_Aires'});
 assert.equal(r.appointmentId,'cita1');
 const w=calls.filter(c=>c.method!=='GET');assert.deepEqual(w.map(c=>c.method),['PUT','POST']);
 assert.equal(w[0].body.customFields.find(f=>f.id===ORIGEN_ACTUAL_FIELD).field_value,ORIGEN);
 assert.equal(w[1].body.contactId,ID);assert.equal(w[1].body.calendarId,CALENDARS[d.agenda]);
});
test('si falta algo pide sólo eso y el resto se completa con lo del contacto',async t=>{
 const c=contacto();c.email='';c.customFields=c.customFields.map(f=>f.id===S?{...f,value:'Solamente con planillas Excel'}:f);
 const calls=mundo(t,{c}),d=await abrir();
 assert.deepEqual(d.faltan,['email',X]);assert.equal(d.comprobante,undefined);
 const r=await post({accion:'registro',contact_id:ID,origen_actual:ORIGEN,phone:'',email:'nuevo@example.com',[X]:'Sí'});
 assert.equal(r.ok,true);assert.ok(!calls.some(x=>x.path==='/contacts/upsert'));
 const put=calls.find(x=>x.method==='PUT').body;
 assert.equal(put.email,'nuevo@example.com');assert.ok(!('phone' in put)&&!('firstName' in put));
 assert.ok(put.customFields.every(f=>f.field_value!==''),'no borra la atribución');
 assert.equal(put.customFields.find(f=>f.id===ORIGEN_ACTUAL_FIELD).field_value,ORIGEN);
});
test('respuesta que ya no es una opción válida cuenta como faltante',async t=>{
 const c=contacto();c.customFields[0].value=['Rubro viejo'];mundo(t,{c});assert.deepEqual((await abrir()).faltan,[q[0].id]);
});
test('con una llamada futura no deja agendar otra; cancelada o pasada, sí',async t=>{
 const e=x=>({id:'c',calendarId:CALENDARS.plus,appointmentStatus:'confirmed',startTime:'2099-01-05 10:00:00',dateAdded:'2020-01-01 10:00:00',...x});
 const events=[e()];mundo(t,{events});const d=await abrir();assert.equal(d.yaReservada,true);assert.equal(d.comprobante,undefined);
 for(const x of [{appointmentStatus:'cancelled'},{startTime:'2020-01-05 10:00:00'}]){events[0]=e(x);assert.ok((await abrir()).comprobante);}
});
test('id inexistente, de otra cuenta o inválido: formulario de siempre',async t=>{
 mundo(t,{c:null});assert.equal((await abrir()).encontrado,false);
 t.mock.restoreAll();mundo(t,{c:{...contacto(),locationId:'otra'}});assert.equal((await abrir()).encontrado,false);
 t.mock.restoreAll();const calls=mundo(t);assert.equal((await abrir({contact_id:'{{contact.id}}'})).encontrado,false);assert.equal(calls.length,0);
});
test('el origen sale de una lista cerrada',()=>{
 assert.equal(origenDe({origen_actual:'postulación MEG -  bonificación diciembre 2026'}),ORIGEN);
 assert.equal(origenDe({origen_actual:'cualquier cosa',landing_path:'/finanzas'}),'Reservas · /finanzas');
});
