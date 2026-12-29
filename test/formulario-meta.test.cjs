// /reservas/<nombre> y la versión corta del formulario de Meta (Walter 29/12, SOL-261229-36).
const {test}=require('node:test');const assert=require('node:assert/strict');
const {payload,YA_RESPONDIDAS}=require('../server/reserva.cjs');
const q=require('../server/reserva-questions.json').fields;
const ORIGEN='7hvQNlK6e3JGPiW1JaJ4',CAPITAL='s1ftWyoSj9TTkKdJNNhF',MODEL='auI2TkFngL0NXTEDjMiy';
const form=(extra={})=>{const b={name:'Juana Pérez',email:'juana@example.com',country:'54',phone:'1155551234',landing_path:'/'};for(const f of q)if(!f.showIf)b[f.id]=f.picklistOptions[0];return {...b,...extra};};
const corto=(extra={})=>({country:'54',phone:'3517527229',landing_path:'/',origen_pagina:'formulario-meta',origen_form:'meta',[MODEL]:'Fabricante',[CAPITAL]:q.find(f=>f.id===CAPITAL).picklistOptions[2],...extra});
const origen=p=>p.data.customFields.find(f=>f.id===ORIGEN).field_value;
const ids=p=>p.data.customFields.map(f=>f.id);

test('formulario de Meta sin nombre ni correo: busca por WhatsApp, no escribe las 5 preguntas ya contestadas',()=>{
 const p=payload(corto());
 assert.equal(p.buscar,true);assert.deepEqual(p.phones,['+5493517527229','+543517527229']);
 for(const id of YA_RESPONDIDAS)assert.ok(!ids(p).includes(id),id);
 assert.ok(ids(p).includes(MODEL)&&ids(p).includes(CAPITAL));
 assert.equal(origen(p),'Postulación MEG - Formulario META');
 assert.equal(p.result,'aplica');assert.equal(p.quality,true);assert.deepEqual(p.tags,[]);
 assert.equal(p.data.lastAttributionSource.url,'https://metodo.matirandazzook.com/reservas/formulario-meta');
});
test('formulario de Meta sin capital: aplica pero no es «aplica +» (calendario resto)',()=>{
 const p=payload(corto({[CAPITAL]:q.find(f=>f.id===CAPITAL).picklistOptions[0]}));
 assert.equal(p.result,'aplica');assert.equal(p.quality,false);
});
test('formulario de Meta con nombre y correo (no estaba el contacto): se validan y se registra como siempre, sin las 5 preguntas',()=>{
 const p=payload(corto({name:'Juana Pérez',email:'juana@example.com'}));
 assert.equal(p.buscar,false);assert.equal(p.data.email,'juana@example.com');
 for(const id of YA_RESPONDIDAS)assert.ok(!ids(p).includes(id),id);
 assert.throws(()=>payload(corto({name:'Juana Pérez'})),e=>e.campo==='email');
});
test('/reservas/<nombre>: todas las preguntas y el nombre como origen',()=>{
 const p=payload(form({origen_pagina:'pepito-juarez'}));
 assert.equal(p.buscar,false);assert.equal(origen(p),'pepito-juarez');
 assert.equal(p.data.lastAttributionSource.url,'https://metodo.matirandazzook.com/reservas/pepito-juarez');
 assert.throws(()=>payload({...form({origen_pagina:'prueba'}),[MODEL]:undefined}),e=>e.campo===MODEL);
 // origen_form=meta fuera de /reservas/formulario-meta no habilita la versión corta
 assert.throws(()=>payload(corto({origen_pagina:'prueba'})),e=>e.campo==='name');
});
test('/reservas sin nombre: igual que hoy; nombres inválidos se ignoran',()=>{
 assert.equal(origen(payload(form())),'Reservas · /');
 assert.equal(origen(payload(form({origen_pagina:'<script>'}))),'Reservas · /');
 assert.equal(origen(payload(form({origen_pagina:'Prueba'}))),'prueba');
 assert.equal(origen(payload(form({origen_pagina:'prueba',agendaset:'NI'}))),'Postulación MEG - APSET');
});
