// Link reutilizable de las clases (Walter 28/12, SOL-261228-22): /postulacion-clase/<clase> = /reservas con origen y etiqueta de la clase.
const {test}=require('node:test');const assert=require('node:assert/strict');
const {payload,claseOf}=require('../server/reserva.cjs');
const q=require('../server/reserva-questions.json').fields;
const ORIGEN='7hvQNlK6e3JGPiW1JaJ4',SYSTEM='2sg2SekJNPo7FQMGrGJS';
const form=(extra={})=>{const b={name:'Juana Pérez',email:'juana@example.com',country:'54',phone:'1155551234',landing_path:'/'};for(const f of q)if(!f.showIf)b[f.id]=f.picklistOptions[0];return {...b,...extra};};
const origen=p=>p.data.customFields.find(f=>f.id===ORIGEN).field_value;

test('con clase: origen, URL de atribución y etiqueta de la clase; mismo cálculo de aplica',()=>{
 const p=payload(form({clase:'planificacion-2027',utm_source:'meet'}));
 assert.equal(origen(p),'Postulacion Meg - Clase planificacion-2027');
 assert.equal(p.data.lastAttributionSource.url,'https://metodo.matirandazzook.com/postulacion-clase/planificacion-2027?utm_source=meet');
 assert.deepEqual(p.tags,['postulacion clase - planificacion 2027']);
 assert.equal(p.result,'aplica');
});
test('con clase y no aplica: suma las dos etiquetas (sigue el circuito de no aplica de /reservas)',()=>{
 const s=q.find(f=>f.id===SYSTEM);const p=payload(form({clase:'planificacion-2027',[SYSTEM]:s.picklistOptions[4]}));
 assert.deepEqual(p.tags,['reservas-no-aplica-cuaderno','postulacion clase - planificacion 2027']);
});
test('sin clase: /reservas queda igual que hoy',()=>{
 const p=payload(form({landing_path:'/finanzas'}));
 assert.equal(origen(p),'Reservas · /finanzas');assert.deepEqual(p.tags,[]);
 assert.equal(p.data.lastAttributionSource.url,'https://metodo.matirandazzook.com/finanzas');
});
test('clase inválida se ignora; la agenda de setter manda sobre la clase',()=>{
 for(const c of ['<script>','a b','x'.repeat(61),'-x','a--b'])assert.equal(claseOf(c),'');
 assert.equal(claseOf('Planificacion-2027'),'planificacion-2027');
 assert.equal(origen(payload(form({clase:'a b'}))),'Reservas · /');
 assert.equal(origen(payload(form({clase:'planificacion-2027',agendaset:'NI'}))),'Postulación MEG - APSET');
});
