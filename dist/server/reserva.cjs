// /reservas nueva (SOL-261125-16, maqueta de Walter del 25-11-2026): formulario corto que se despliega
// y calendario propio contra el calendario real de GHL (horarios libres y cita creados por API, sin salir de la página).
// Preguntas confirmadas por Walter el 25-11 13:17/13:24: nombre y apellido en un campo, WhatsApp, email,
// modelo de negocio, facturación, urgencia («¿Cuándo te gustaría empezar…?»), capital y decisor.
// Walter 30-11: vuelve «¿Cómo registrás las finanzas?» con la condicional del Excel, como en /metodomeg; la llamada previa de 10 min no.
const crypto=require('node:crypto');
const LOCATION='WU2z8kl23Dr3IyBW1hv5';
// Reparto en dos calendarios (Walter 01-12 12:33 y 02-12 09:26, SOL-261201-07): «Aplica +» (aplica y con capital)
// va al calendario con Patricia en prioridad alta; el resto de los que aplican (sin capital, o menos de 10.000 con capital)
// al calendario de Carlos, Claudio y Mauro. Los que no aplican no ven calendario.
const CALENDARS={plus:process.env.MEG_RESERVAS_CALENDAR_PLUS||'0urfSkacU8NLC2yIKjID',resto:process.env.MEG_RESERVAS_CALENDAR_RESTO||'fpIAkMG5NoN61oFOHche'};
const agendaFor=quality=>quality?'plus':'resto';
const allowedPaths=['/','/finanzas','/costos','/rentabilidad','/metodo','/metodomeg'];
const utmFields={utm_source:'k96ikVbLB6JfxXSE2DG1',utm_medium:'sitlucva1eFh1SgpxWLq',utm_campaign:'rI1TDim3BRrjF5IoC7r2',utm_content:'8sD386EIim4vYYrwRMXd',utm_term:'5upv4d9nF42Q56X2jdP1',fbclid:'W9nmlqGjevDucBnlVQbq'};
// Origen del contacto (SOL-261203-36, Walter 03-12): con anuncio = «red · campaña»; sin campaña (entra directo) = «Directo · landing».
const originFields={actual:'7hvQNlK6e3JGPiW1JaJ4',primero:'RiQFFRZIKDl3m282TAiC',ultimo:'4ztqffaiHCHNrPADkxvO',adname:'fbraf4GlIIY4qyaU3ulz'};
const NETWORKS={ig:'Instagram',msg:'Messenger',an:'Audience Network',instagram:'Instagram',fb:'Facebook',facebook:'Facebook',meta:'Meta',google:'Google',youtube:'YouTube',tiktok:'TikTok',whatsapp:'WhatsApp',email:'Email'};
function origin(b,landing){
 const src=str(b.utm_source,100),camp=str(b.utm_campaign,200)||str(b.campaign,200);
 if(!src&&!camp&&!str(b.fbclid)&&!str(b.gclid))return 'Directo · '+landing;
 const red=NETWORKS[src.toLowerCase()]||src||(str(b.fbclid)||str(b.adname)||str(b.fbc_id)||str(b.h_ad_id)?'Meta':str(b.gclid)?'Google':'');
 return [red,camp].filter(Boolean).join(' · ');
}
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

function payload(b){
 if(!b||typeof b!=='object')throw Error('Datos inválidos.');
 const email=str(b.email,254).toLowerCase();
 const country=str(b.country,6).replace(/\D/g,'');let local=str(b.phone,30).replace(/\D/g,'').replace(/^0+/,'');
 // Celulares de Argentina: WhatsApp los necesita con 9 después del 54 (+54 9 351…); si lo pegan con 54 adelante, no se duplica.
 if(country==='54'){local=local.replace(/^549?(?=\d{10}$)/,'');if(local.length===12)for(const a of [4,3,2])if(local.substr(a,2)==='15'){local=local.slice(0,a)+local.slice(a+2);break;}if(!local.startsWith('9'))local='9'+local;}
 else if(country&&local.startsWith(country)&&local.length>country.length+7)local=local.slice(country.length);
 const phone=country+local;
 if(!/^\d{8,15}$/.test(phone))throw Error('Ingresá tu WhatsApp completo, con el código de área.');
 const name=str(b.name,200).replace(/\s+/g,' ');
 if(name.length<2)throw Error('Ingresá tu nombre y apellido.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Ingresá un correo electrónico válido.');
 const [firstName,...rest]=name.split(' ');
 const answers={},customFields=[];
 for(const f of questions){if(!visible(f,answers))continue;const value=str(b[f.id]);if(!f.picklistOptions.includes(value))throw Error('Completá todas las preguntas para continuar.');answers[f.id]=value;customFields.push({id:f.id,field_value:f.type==='multiple_options'?[value]:value});}
 const {result,quality,motivo}=classify(answers);
 const landing=allowedPaths.includes(b.landing_path)?b.landing_path:'/';
 const url=new URL('https://metodo.matirandazzook.com'+landing);
 for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','fbclid','gclid','wbraid','gbraid']){const v=str(b[k]);if(v)url.searchParams.set(k,v);}
 for(const [k,id] of Object.entries(utmFields))customFields.push({id,field_value:str(b[k])});
 const origen=origin(b,landing);
 customFields.push({id:originFields.actual,field_value:origen},{id:originFields.ultimo,field_value:origen});
 // Ad Name = el anuncio real (utm_content o adname de los Parámetros de URL); sin anuncio no se manda, para no pisar el que ya tenga el contacto.
 const adn=str(b.utm_content)||str(b.adname);
 if(adn)customFields.push({id:originFields.adname,field_value:adn});
 customFields.push({id:'DC17cPmLtcRSKjQufUFa',field_value:result==='aplica'?'Aplica':'No aplica'});
 return {result,quality,motivo,origen,rubro:answers[MODEL],tags:motivo?['reservas-no-aplica-'+motivo]:[],data:{locationId:LOCATION,firstName,lastName:rest.join(' '),name,email,phone:'+'+phone,customFields,lastAttributionSource:{url:url.href,utmSource:str(b.utm_source)||'direct',utmMedium:str(b.utm_medium)||'none',campaign:str(b.utm_campaign),utmContent:str(b.utm_content),utmTerm:str(b.utm_term),fbclid:str(b.fbclid),gclid:str(b.gclid)}}};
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

module.exports={originFields,payload,classify,sign,verify,validTimezone,LOCATION,MODEL,CALENDARS,agendaFor};
