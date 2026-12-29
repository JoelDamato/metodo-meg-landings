// /reservas nueva (SOL-261125-16, maqueta de Walter del 25-11-2026): formulario corto que se despliega
// y calendario propio contra el calendario real de GHL (horarios libres y cita creados por API, sin salir de la página).
// Preguntas confirmadas por Walter el 25-11 13:17/13:24: nombre y apellido en un campo, WhatsApp, email,
// modelo de negocio, facturación, urgencia («¿Cuándo te gustaría empezar…?»), capital y decisor.
// Walter 30-11: vuelve «¿Cómo registrás las finanzas?» con la condicional del Excel, como en /metodomeg; la llamada previa de 10 min no.
const crypto=require('node:crypto');
const LOCATION='WU2z8kl23Dr3IyBW1hv5';
// Reparto en dos calendarios (Walter 01-12 12:33 y 02-12 09:26, SOL-261201-07): «Aplica +» (aplica y con capital)
// va al calendario con Patricia en prioridad alta; el resto de los que aplican (sin capital, o menos de 10.000 con capital)
// al calendario de Carlos, Claudio y Mauro. Los que no aplican (SOL-261207-41) agendan en el calendario «No aplica» (Brenda e Ignacio).
// SOL-261207-41 (Jota 7/12): los que NO aplican también agendan, en un calendario propio («No aplica») que atienden Brenda e Ignacio.
const CALENDARS={plus:process.env.MEG_RESERVAS_CALENDAR_PLUS||'0urfSkacU8NLC2yIKjID',resto:process.env.MEG_RESERVAS_CALENDAR_RESTO||'fpIAkMG5NoN61oFOHche',noaplica:process.env.MEG_RESERVAS_CALENDAR_NOAPLICA||'hZts7OcO8jpnYfdQTRCG'};
const agendaFor=(quality,noAplica)=>noAplica?'noaplica':quality?'plus':'resto';
// Agendas por setter (links /reservas-1?agendaset=NI&origen_actual=…&contact_id=…): misma página y mismo formulario que /reservas,
// pero la cita se crea en el calendario del setter. NI: «Postulacion Meg | RT - NI» (round robin del equipo de Nahuel; él no es miembro,
// por eso la cita va SIN assignedUserId y el contacto sigue asignado a él). Se elige por lista cerrada: el navegador no puede inventar calendarios ni orígenes.
const AGENDAS={NI:{setter:'Nahuel Iasci',origen:'Postulación MEG - APSET',calendar:()=>process.env.MEG_RESERVAS_CALENDAR_NI||'3Z12qbkFmtPSa4Bed2zu'}};
const AGENDASET_FIELD='yzoKPGQN6D6lCNmwDx91',ORIGEN_ACTUAL_FIELD='7hvQNlK6e3JGPiW1JaJ4';
const agendasetOf=v=>{const k=String(v||'').trim().toUpperCase();return AGENDAS[k]?k:'';};
const calendarOf=k=>AGENDAS[k]?AGENDAS[k].calendar():'';
// SOL-261228-22 (Walter 28/12): link reutilizable de las clases, /postulacion-clase/<clase> (p. ej. planificacion-2027).
// Es la misma /reservas; la clase (de la ruta, minúsculas, números y guiones) va como origen, URL de atribución y etiqueta.
const claseOf=v=>{const c=String(v||'').trim().toLowerCase();return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c)&&c.length<=60?c:'';};
// SOL-261229-36 (Walter 29/12): cualquier nombre después de /reservas/ (p. ej. /reservas/pepito-juarez) es la misma /reservas
// y ese nombre queda como origen del contacto. /reservas/formulario-meta es la versión corta para quien viene del formulario de Meta:
// ya contestó sistema, Excel, facturación, urgencia y decisor (esas respuestas entran a GHL por el formulario y acá NO se escriben),
// y si no manda nombre y correo el servidor busca su contacto por WhatsApp (etiqueta formulario-meta).
const paginaOf=claseOf;
const FORM_PAGINA='formulario-meta',FORM_ORIGEN='Postulación MEG - Formulario META',FORM_TAG='formulario-meta';
const YA_RESPONDIDAS=['2sg2SekJNPo7FQMGrGJS','DKxaXQRPf3AdTwIqAXJl','PddCUxnULUR7V2KwinRk','a2H1LZ5GVQGhfqr34ZbI','8eyr5zRYlfYJY40pSqWx'];
const contactIdOf=v=>/^[A-Za-z0-9]{15,30}$/.test(String(v||'').trim())?String(v).trim():'';
const allowedPaths=['/','/finanzas','/costos','/rentabilidad','/metodo','/metodomeg','/seguidor'];
const adFields={adname:'fbraf4GlIIY4qyaU3ulz',adset:'agLfNOcYOIHA3P9raIhT',campaign:'rywciNKckxiB9Sz2zuHm',h_ad_id:'8BMK5AwLnR2F6hzMf3eY',fbc_id:'QsiV01Qgfv26HZHDGkYq'};
const utmFields={utm_source:'k96ikVbLB6JfxXSE2DG1',utm_medium:'sitlucva1eFh1SgpxWLq',utm_campaign:'rI1TDim3BRrjF5IoC7r2',utm_content:'8sD386EIim4vYYrwRMXd',utm_term:'5upv4d9nF42Q56X2jdP1',fbclid:'W9nmlqGjevDucBnlVQbq'};
const questions=require('./reserva-questions.json').fields;
const REVENUE='PddCUxnULUR7V2KwinRk',CAPITAL='s1ftWyoSj9TTkKdJNNhF',MODEL='auI2TkFngL0NXTEDjMiy',SYSTEM='2sg2SekJNPo7FQMGrGJS',EXCEL='DKxaXQRPf3AdTwIqAXJl';
const opts=id=>questions.find(f=>f.id===id).picklistOptions;
const visible=(f,answers)=>!f.showIf||String(answers[f.showIf.field]||'').includes(f.showIf.contains);
const str=(v,n=500)=>typeof v==='string'?v.trim().slice(0,n):'';

// Regla de aplica de Walter (24-11, SOL-261124-24): NO aplica si factura menos de 10.000 USD al mes, si lleva las
// finanzas en un cuaderno / nada sistematizado, o si usa solamente Excel y en el Excel no tiene cargadas compras y ventas.
// El resto aplica. «Aplica +» (lead de calidad) = aplica y tiene capital.
// La etiqueta de «no aplica» NO va en el upsert: ahí GHL reemplaza todas las etiquetas del contacto (verificado 02-12-2026).
// Se suma aparte, con POST /contacts/{id}/tags, en reserva-handler.cjs.
function classify(answers){
 const revenue=opts(REVENUE),system=opts(SYSTEM),capital=opts(CAPITAL);
 const sinCapital=answers[CAPITAL]===capital[0],menos10k=answers[REVENUE]===revenue[revenue.length-1];
 // Walter 01-12 (SOL-261201-08): menos de 10.000 USD CON capital para invertir sí puede agendar (calendario sin Patricia: nunca es «Aplica +»).
 const no=(menos10k&&sinCapital)||answers[SYSTEM]===system[4]||(answers[SYSTEM]===system[2]&&answers[EXCEL]==='No');
 const result=no?'no_aplica':'aplica';
 // Motivo del «no aplica» (SOL-261201-08): decide qué plantilla de WhatsApp recibe. Si cae en varios, el orden es cuaderno, Excel sin datos, menos de 10.000.
 const motivo=!no?null:answers[SYSTEM]===system[4]?'cuaderno':(answers[SYSTEM]===system[2]&&answers[EXCEL]==='No')?'excel':'menos10k';
 return {result,motivo,quality:result==='aplica'&&!menos10k&&capital.slice(1).includes(answers[CAPITAL])};
}

function invalidField(campo,message){
 return Object.assign(new Error(message),{campo});
}
function payload(b){
 if(!b||typeof b!=='object')throw Error('Datos inválidos.');
 const pagina=paginaOf(b.origen_pagina),desdeForm=b.origen_form==='meta'&&pagina===FORM_PAGINA;
 const email=str(b.email,254).toLowerCase();
 const country=str(b.country,6).replace(/\D/g,'');let local=str(b.phone,30).replace(/\D/g,'').replace(/^0+/,'');
 // Celulares de Argentina: WhatsApp los necesita con 9 después del 54 (+54 9 351…); si lo pegan con 54 adelante, no se duplica.
 if(country==='54'){local=local.replace(/^549?(?=\d{10}$)/,'');if(local.length===12)for(const a of [4,3,2])if(local.substr(a,2)==='15'){local=local.slice(0,a)+local.slice(a+2);break;}if(!local.startsWith('9'))local='9'+local;}
 else if(country&&local.startsWith(country)&&local.length>country.length+7)local=local.slice(country.length);
 const phone=country+local;
 if(!/^\d{8,15}$/.test(phone))throw invalidField('phone','Ingresá tu WhatsApp completo, con el código de área.');
 const name=str(b.name,200).replace(/\s+/g,' ');
 // Del formulario de Meta sin nombre ni correo: se busca su contacto por WhatsApp (reserva-handler.cjs). Si manda alguno, se validan los dos como siempre.
 const buscar=desdeForm&&!name&&!email;
 if(!buscar){
 if(name.length<2)throw invalidField('name','Ingresá tu nombre y apellido.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw invalidField('email','Ingresá un correo electrónico válido.');
 }
 const [firstName,...rest]=name.split(' ');
 const answers={},customFields=[];
 for(const f of questions){if(desdeForm&&YA_RESPONDIDAS.includes(f.id))continue;if(!visible(f,answers))continue;const value=str(b[f.id]);if(!f.picklistOptions.includes(value))throw invalidField(f.id,'Elegí una opción válida.');answers[f.id]=value;customFields.push({id:f.id,field_value:f.type==='multiple_options'?[value]:value});}
 // Del formulario: para el calendario se toma que tiene sistema y factura más de 10.000 USD (Walter); el capital se evalúa como hoy.
 const {result,quality,motivo}=classify(desdeForm?{...answers,[SYSTEM]:opts(SYSTEM)[0],[REVENUE]:opts(REVENUE)[0]}:answers);
 const landing=allowedPaths.includes(b.landing_path)?b.landing_path:'/';
 const agendaset=agendasetOf(b.agendaset),clase=agendaset?'':claseOf(b.clase);
 const url=new URL('https://metodo.matirandazzook.com'+(clase?'/postulacion-clase/'+clase:pagina?'/reservas/'+pagina:landing));
 for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','fbclid','gclid','wbraid','gbraid','adname','adset','campaign','h_ad_id','fbc_id']){const v=str(b[k]);if(v)url.searchParams.set(k,v);}
 for(const [k,id] of Object.entries(utmFields))customFields.push({id,field_value:str(b[k])});
 // SOL-261206-03: datos del anuncio (adname, adset, campaign, h_ad_id, fbc_id). Sólo si vienen: sin anuncio no se pisa lo que ya tiene el contacto; con anuncio se actualizan aunque ya existiera.
 for(const [k,id] of Object.entries(adFields)){const v=str(b[k],300);if(v)customFields.push({id,field_value:v});}
 customFields.push({id:'DC17cPmLtcRSKjQufUFa',field_value:result==='aplica'?'Aplica':'No aplica'});
 // SOL-261207-03: desde /seguidor llegan la palabra clave («Palabra clave») y el usuario de Instagram («Usuario IG»); sólo si vienen, para no pisar lo que ya tenga el contacto.
 if(str(b.kw,120))customFields.push({id:'mEiLnkE2dyNBCOLkOu44',field_value:str(b.kw,120)});
 if(str(b.ig,120))customFields.push({id:'8YWCEVO8NMJdXay7OaYa',field_value:str(b.ig,120).replace(/^@+/,'').toLowerCase()});
 // SOL-261204-37: el aviso al closer («Origen: …») sale de «Origen actual»; desde acá dice de qué embudo vino el lead.
 // Agenda de un setter (agendaset): el origen es el de su lista cerrada (no el que mande la URL) y se guarda quién es el setter.
 if(agendaset)customFields.push({id:AGENDASET_FIELD,field_value:agendaset});
 customFields.push({id:ORIGEN_ACTUAL_FIELD,field_value:agendaset?AGENDAS[agendaset].origen:clase?'Postulacion Meg - Clase '+clase:desdeForm?FORM_ORIGEN:pagina||'Reservas · '+landing});
 // Variantes del WhatsApp para buscarlo en GHL: Meta puede pasar los celulares de Argentina con o sin el 9.
 const phones=['+'+phone,...(country==='54'&&local.startsWith('9')?['+54'+local.slice(1)]:[])];
 return {buscar,desdeForm,phones,pagina,agendaset,contactHint:contactIdOf(b.contact_id),result,quality,motivo,rubro:answers[MODEL],tags:[...(motivo?['reservas-no-aplica-'+motivo]:[]),...(clase?['postulacion clase - '+clase.replace(/-/g,' ')]:[])],data:{locationId:LOCATION,firstName,lastName:rest.join(' '),name,email,phone:'+'+phone,customFields,lastAttributionSource:{url:url.href,utmSource:str(b.utm_source)||'direct',utmMedium:str(b.utm_medium)||'none',campaign:str(b.utm_campaign),utmContent:str(b.utm_content),utmTerm:str(b.utm_term),fbclid:str(b.fbclid),gclid:str(b.gclid)}}};
}

// Comprobante firmado: el navegador no puede reservar para otro contacto ni saltear el formulario.
function sign(data,key){const raw=Buffer.from(JSON.stringify(data)).toString('base64url');return raw+'.'+crypto.createHmac('sha256',key).update(raw).digest('base64url');}
function verify(receipt,key,maxAge=7200000){
 const [raw,sig]=String(receipt||'').split('.');if(!raw||!sig)return null;
 const expected=crypto.createHmac('sha256',key).update(raw).digest('base64url');
 if(sig.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected)))return null;
 const r=JSON.parse(Buffer.from(raw,'base64url'));return Date.now()-r.at>maxAge?null:r;
}
function validTimezone(tz){try{new Intl.DateTimeFormat('es',{timeZone:tz});return tz;}catch{return 'America/Argentina/Buenos_Aires';}}

module.exports={claseOf,paginaOf,FORM_TAG,YA_RESPONDIDAS,payload,classify,sign,verify,validTimezone,LOCATION,MODEL,CALENDARS,agendaFor,AGENDAS,agendasetOf,calendarOf};
