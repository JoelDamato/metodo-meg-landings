const {test}=require('node:test');const assert=require('node:assert/strict');
const {payload,classify,sign,verify}=require('../server/reserva.cjs');const q=require('../server/reserva-questions.json').fields;
function input(){const b={name:'  Prueba   Claude QA ',country:'54',phone:'11 5555-1234',email:'QA@Example.com',landing_path:'/finanzas',utm_source:'meta',utm_campaign:'c1',fbclid:'x'};for(const f of q)if(!f.showIf)b[f.id]=f.picklistOptions[0];return b;}
test('nombre y apellido en un campo, WhatsApp con país, email y las preguntas de GHL',()=>{
 const p=payload(input());assert.equal(p.data.firstName,'Prueba');assert.equal(p.data.lastName,'Claude QA');assert.equal(p.data.phone,'+5491155551234');assert.equal(p.data.email,'qa@example.com');
 assert.deepEqual(p.data.customFields.find(f=>f.id==='auI2TkFngL0NXTEDjMiy').field_value,['Reventa minorista']);
 assert.equal(p.data.customFields.find(f=>f.id==='a2H1LZ5GVQGhfqr34ZbI').field_value,'Es una prioridad, quiero arrancar ahora.');
 assert.equal(p.data.customFields.find(f=>f.id==='DC17cPmLtcRSKjQufUFa').field_value,'Aplica');
 assert.ok(p.data.lastAttributionSource.url.startsWith('https://metodo.matirandazzook.com/finanzas?'));assert.equal(p.data.lastAttributionSource.fbclid,'x');
 assert.equal(p.data.customFields.find(f=>f.id==='2sg2SekJNPo7FQMGrGJS').field_value,'Solamente con sistema de gestión');
 assert.ok(!p.data.customFields.some(f=>f.id==='DKxaXQRPf3AdTwIqAXJl'),'sin Excel en finanzas, la pregunta del Excel no se manda');
 assert.equal(q.length,7);assert.ok(!q.some(f=>['UEEQfDnRFOW78au7KUkV','EAA7ulVA29hb0LeAKQYg','0xbzKxaNJNPvr5xMHmlY'].includes(f.id)),'sin B2B/B2C ni llamada previa de 10 min');
 const full=require('../server/questions.json').fields;for(const f of q){const o=full.find(x=>x.id===f.id);if(o)assert.deepEqual(f.picklistOptions,o.picklistOptions,f.label);}});
test('condicional del Excel: obligatoria sólo si en finanzas eligen una opción con Excel',()=>{
 const S='2sg2SekJNPo7FQMGrGJS',X='DKxaXQRPf3AdTwIqAXJl';
 for(const sys of ['Con sistema de gestión y planillas Excel','Solamente con planillas Excel']){const b=input();b[S]=sys;assert.throws(()=>payload(b),{message:"Elegí una opción válida.",campo:X});b[X]='Sí';assert.equal(payload(b).data.customFields.find(f=>f.id===X).field_value,'Sí');}
 const b=input();b[S]='Tenemos sistema de gestión pero casi no lo usamos';b[X]='No';const p=payload(b);assert.ok(!p.data.customFields.some(f=>f.id===X));assert.equal(p.result,'aplica');});
test('regla de Walter: no aplica <10.000 USD, cuaderno o sólo Excel sin datos; aplica + con capital',()=>{
 const S='2sg2SekJNPo7FQMGrGJS',X='DKxaXQRPf3AdTwIqAXJl';
 for(const [sys,xl,exp] of [['Registro todo en un cuaderno / no tengo nada sistematizado',undefined,'no_aplica'],['Solamente con planillas Excel','No','no_aplica'],['Solamente con planillas Excel','Sí','aplica'],['Con sistema de gestión y planillas Excel','No','aplica'],['Tenemos sistema de gestión pero casi no lo usamos',undefined,'aplica']]){const c=input();c[S]=sys;if(xl)c[X]=xl;assert.equal(payload(c).result,exp,sys+' / '+xl);}
 const b=input();b.PddCUxnULUR7V2KwinRk='Menos de 10.000 USD al mes';assert.equal(payload(b).result,'no_aplica');
 b.s1ftWyoSj9TTkKdJNNhF='Entre USD 8.000 y 15.000.';assert.deepEqual([payload(b).result,payload(b).quality,payload(b).motivo,payload(b).tags],['aplica',false,null,[]]);b.s1ftWyoSj9TTkKdJNNhF='No cuento con el capital suficiente en este momento.';
 b.PddCUxnULUR7V2KwinRk='Entre 10.000 y 30.000 USD al mes';assert.equal(payload(b).result,'aplica');assert.equal(payload(b).quality,false);
 b.s1ftWyoSj9TTkKdJNNhF='Entre USD 3.500 y 4.500.';assert.equal(payload(b).quality,true);});
test('rechaza opciones inventadas, sin teléfono o sin nombre',()=>{
 const b=input();b.a2H1LZ5GVQGhfqr34ZbI='mañana';assert.throws(()=>payload(b));
 const c=input();c.phone='12';assert.throws(()=>payload(c));const d=input();d.name='';assert.throws(()=>payload(d));
 for(const n of ['0cAIVhkDH2P3Uqe9ipUXF0S1bFwvHPR26MWaMeEzINSvXBszkXsopFNypr4Ke-g_691Li3OV_iUF0th_5isk4NV-goBGAUVUbq9i1fSX3UUA_AmnpBPsoaGtOV2paTDr5ehu3bfCP1FOoQ-XoGMBpEiyBIa7zavZBVn9g1PfNfsuzsbyWtuhFoJmLeHyakFEDcT2x-DD','Juan '+'a'.repeat(30),'x '.repeat(40)]){const e=input();e.name=n;assert.throws(()=>payload(e));}
 const ok=input();ok.name='María de los Ángeles Fernández-Gómez';assert.equal(payload(ok).data.firstName,'María');});
test('comprobante firmado: no se puede falsificar ni usar vencido',()=>{
 const r=sign({id:'abc',at:Date.now()},'k');assert.equal(verify(r,'k').id,'abc');assert.equal(verify(r,'otra'),null);assert.equal(verify(r.replace(/^./,'x'),'k'),null);
 assert.equal(verify(sign({id:'a',at:Date.now()-3*3600000},'k'),'k'),null);});
test('teléfono: 9 de celular en Argentina y sin duplicar el código de país',()=>{
 const b=input();for(const [c,ph,exp] of [['54','0351 15 512-3456','+5493515123456'],['54','011 15 5555-1234','+5491155551234'],['54','+54 9 351 000 0125','+5493510000125'],['54','5493510000125','+5493510000125'],['598','99 123 456','+59899123456'],['52','55 1234 5678','+525512345678']]){b.country=c;b.phone=ph;assert.equal(payload(b).data.phone,exp,ph);}});
test('horarios: nunca le pide a GHL más de 31 días de una vez (el mes siguiente fallaba a fin de mes)',async()=>{
 const urls=[];global.fetch=async u=>{urls.push(u);return {ok:true,json:async()=>({'2026-12-02':{slots:['2026-12-02T09:00:00-03:00']}})}};process.env.MEG_GHL_API_KEY='k';
 const h=require('../server/reserva-handler.cjs');let out;await h({method:'GET',query:{accion:'horarios',desde:'2099-12-01',tz:'America/Argentina/Cordoba'},headers:{}},{setHeader(){},status(){return this},json(x){out=x}});
 assert.ok(urls.length>=2);for(const u of urls){const q=new URL(u).searchParams;assert.ok(q.get('endDate')-q.get('startDate')<=31*86400000);}
 assert.deepEqual(out.dias['2026-12-02'],['2026-12-02T09:00:00-03:00']);});
test('no aplica: motivo y etiqueta para la plantilla de WhatsApp (SOL-261201-08)',()=>{
 const S='2sg2SekJNPo7FQMGrGJS',X='DKxaXQRPf3AdTwIqAXJl';
 const base=()=>{const c=input();return c;};
 let c=base();c[S]='Registro todo en un cuaderno / no tengo nada sistematizado';assert.deepEqual([payload(c).motivo,payload(c).tags],['cuaderno',['reservas-no-aplica-cuaderno']]);
 c=base();c[S]='Solamente con planillas Excel';c[X]='No';assert.equal(payload(c).motivo,'excel');
 c=base();c.PddCUxnULUR7V2KwinRk='Menos de 10.000 USD al mes';assert.deepEqual([payload(c).motivo,payload(c).tags],['menos10k',['reservas-no-aplica-menos10k']]);
 c=base();c.PddCUxnULUR7V2KwinRk='Menos de 10.000 USD al mes';c[S]='Registro todo en un cuaderno / no tengo nada sistematizado';assert.equal(payload(c).motivo,'cuaderno');
 assert.deepEqual([payload(input()).motivo,payload(input()).tags],[null,[]]);
});
test('la etiqueta de no aplica no va en el upsert (GHL pisaría las etiquetas del contacto)',()=>{let c=input();c.PddCUxnULUR7V2KwinRk='Menos de 10.000 USD al mes';c.s1ftWyoSj9TTkKdJNNhF='No cuento con el capital suficiente en este momento.';const p=payload(c);assert.equal(p.data.tags,undefined);assert.deepEqual(p.tags,['reservas-no-aplica-menos10k']);assert.equal(payload(input()).data.tags,undefined);});

test('SOL-261204-37: el origen del lead dice de qué embudo vino (para el aviso al closer)',()=>{
 const f=payload(input()).data.customFields.find(x=>x.id==='7hvQNlK6e3JGPiW1JaJ4');
 assert.equal(f.field_value,'Reservas · /finanzas');
});
test('datos del anuncio (SOL-261206-03): se guardan si vienen y no se mandan vacíos',()=>{
 const ids={adname:'fbraf4GlIIY4qyaU3ulz',adset:'agLfNOcYOIHA3P9raIhT',campaign:'rywciNKckxiB9Sz2zuHm',h_ad_id:'8BMK5AwLnR2F6hzMf3eY',fbc_id:'QsiV01Qgfv26HZHDGkYq'};
 const con=payload({...input(),adname:'AD 231',adset:'MIX ADS',campaign:'CP VSL',h_ad_id:'111',fbc_id:'222'});
 for(const [k,id] of Object.entries(ids))assert.equal(con.data.customFields.find(f=>f.id===id).field_value,{adname:'AD 231',adset:'MIX ADS',campaign:'CP VSL',h_ad_id:'111',fbc_id:'222'}[k]);
 assert.ok(con.data.lastAttributionSource.url.includes('h_ad_id=111'));
 const sin=payload(input());for(const id of Object.values(ids))assert.ok(!sin.data.customFields.some(f=>f.id===id),'sin anuncio no pisa lo que ya tiene el contacto');
});

test('el registro inválido devuelve el campo y el mensaje sin contactar a GHL',async t=>{
 const h=require('../server/reserva-handler.cjs');
 process.env.MEG_GHL_API_KEY='k';
 const fetch=t.mock.method(global,'fetch',()=>{throw Error('No debe llamar a GHL')});
 for(const [campo,value] of [['phone','12'],['name',''],['email','correo'],[q[0].id,'opción inventada']]){
  let status,result;
  const body={...input(),accion:'registro',[campo]:value};
  await h({method:'POST',body,headers:{origin:'https://metodo.matirandazzook.com'}},{
   setHeader(){},status(code){status=code;return this},json(data){result=data}
  });
  assert.equal(status,400);
  assert.equal(result.ok,false);
  assert.equal(result.campo,campo);
  assert.ok(result.error);
 }
 assert.equal(fetch.mock.callCount(),0);
});
