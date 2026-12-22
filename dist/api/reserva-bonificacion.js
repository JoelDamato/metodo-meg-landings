// /api/reserva-bonificacion — clon de /api/reserva para /reservas-bonificacion?contact_id={{contact.id}} (Walter 22/12/2026).
//   POST {accion:'precarga', contact_id} → dice qué datos faltan; si no falta ninguno, devuelve el comprobante firmado
//   POST {accion:'registro', …respuestas} → guarda en el contacto del link (o upsert si no hay) con origen y etiqueta de la campaña
//   POST {accion:'reservar', comprobante, inicio, tz} → origen, cita (la crea /api/reserva) y etiqueta
// Los horarios libres se piden a /api/reserva, igual que en /reservas.
// Trazabilidad para Walter: etiqueta TAG + campo «Origen actual» + una nota en el contacto por cada paso (registro y cita).
const {payload,classify,sign,verify,LOCATION,MODEL,CALENDARS,agendaFor,AGENDAS,calendarOf}=require('../server/reserva.cjs');
const {ORIGEN,TAG,ORIGEN_ACTUAL_FIELD,APLICA_FIELD,contactIdOf,datosDe,faltantes,completar}=require('../server/reserva-bonificacion.cjs');
const routing=require('../server/thank-you-routing.cjs');
const reserva=require('./reserva.js');
const GHL='https://services.leadconnectorhq.com',RECUPERO_TAG='reservas-inicio-sin-agenda',SITIO='https://metodo.matirandazzook.com';
const origins=[SITIO,'https://meg-landings-wally.vercel.app',...String(process.env.MEG_EXTRA_ORIGINS||'').split(',').filter(Boolean),
 // Sólo en las previews de Vercel: su propia URL, para poder probar antes de publicar.
 ...(process.env.VERCEL_ENV==='preview'?[process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL].filter(Boolean).map(u=>'https://'+u):[])];
const key=()=>process.env.MEG_GHL_API_KEY;
const ghl=(path,method='GET',body)=>fetch(GHL+path,{method,body:body&&JSON.stringify(body),headers:{Authorization:'Bearer '+key(),Version:'2021-07-28','Content-Type':'application/json'},signal:AbortSignal.timeout(20000)}).catch(()=>null);
const ruta=id=>'/contacts/'+encodeURIComponent(id);
const NO_GUARDO={error:'No pudimos guardar tus datos. Revisá que estén bien e intentá nuevamente.'};

async function contacto(id){
 if(!id)return null;
 const g=await ghl(ruta(id)),c=g&&g.ok?((await g.json().catch(()=>({}))).contact||null):null;
 return c&&c.id===id&&(!c.locationId||c.locationId===LOCATION)?c:null;
}
// Llamada futura activa en cualquiera de los calendarios de reservas. La hora viene sin zona, en la de la cuenta (Argentina).
async function llamadaFutura(id){
 const g=await ghl(ruta(id)+'/appointments'),d=g&&g.ok?await g.json().catch(()=>({})):{};
 const propios=[...Object.values(CALENDARS),...Object.keys(AGENDAS).map(calendarOf)];
 const hora=e=>{const s=String(e.startTime||'').replace(' ','T');return Date.parse(/(Z|[+-]\d{2}:?\d{2})$/.test(s)?s:s+'-03:00');};
 return (d.events||[]).find(e=>propios.includes(e.calendarId)&&!['cancelled','invalid'].includes(e.appointmentStatus)&&hora(e)>Date.now());
}
// Etiquetas (se SUMAN, no pisan las que tiene) y nota. Si fallan no se le corta la reserva a la persona: queda en el log.
async function trazar(id,tags,nota){
 const [t,n]=await Promise.all([ghl(ruta(id)+'/tags','POST',{tags}),ghl(ruta(id)+'/notes','POST',{body:ORIGEN+' · '+nota})]);
 if(!t||!t.ok)console.error('GHL bonificacion tags rejected',t&&t.status);
 if(!n||!n.ok)console.error('GHL bonificacion nota rejected',n&&n.status);
}

// Abrir el link NO escribe en GHL ni pone etiquetas. El link se puede reenviar: nunca se devuelven teléfono, email ni
// respuestas, sólo el nombre y los 4 últimos números para que la persona se reconozca.
async function precarga(b,res){
 const c=await contacto(contactIdOf(b.contact_id));
 if(!c)return res.json({ok:true,encontrado:false});
 const datos=datosDe(c),faltan=faltantes(datos);
 const base={ok:true,encontrado:true,nombre:(datos.name||'').split(' ')[0],telefono:(datos.phone||'').slice(-4),faltan};
 if(await llamadaFutura(c.id))return res.json({...base,yaReservada:true});
 if(faltan.length)return res.json(base);
 const {result,quality}=classify(datos),aplica=result==='aplica';
 return res.json({...base,agenda:agendaFor(quality,!aplica),comprobante:sign({id:c.id,rubro:datos[MODEL],q:quality?1:0,n:aplica?0:1,b:1,at:Date.now()},key())});
}

async function registro(b,res){
 const gc=await contacto(contactIdOf(b.contact_id));
 let p;
 // La página es de una sola campaña: no acepta agendas de setters.
 try{p=payload({...(gc?completar(b,datosDe(gc)):b),agendaset:''});}
 catch(e){return res.status(400).json({ok:false,error:e.message,...(e.campo?{campo:e.campo}:{})});}
 // Los campos vacíos (UTM que no vienen en el link) no se mandan: borrarían la atribución que ya tiene el contacto.
 const customFields=p.data.customFields.filter(f=>f.field_value!=='').map(f=>f.id===ORIGEN_ACTUAL_FIELD?{...f,field_value:ORIGEN}:f);
 let id=null;
 if(gc){
  // Se trabaja sobre ESE contacto: email, teléfono y nombre se completan sólo si le faltan. Si GHL los rechaza (los tiene otro contacto), se guardan las respuestas.
  const fill={};
  if(!gc.email)fill.email=p.data.email;
  if(!gc.phone)fill.phone=p.data.phone;
  if(!gc.firstName&&!gc.lastName&&!gc.name){fill.firstName=p.data.firstName;if(p.data.lastName)fill.lastName=p.data.lastName;}
  let u=await ghl(ruta(gc.id),'PUT',{customFields,...fill});
  if((!u||!u.ok)&&Object.keys(fill).length)u=await ghl(ruta(gc.id),'PUT',{customFields});
  if(u&&u.ok)id=gc.id;else console.error('GHL bonificacion update rejected',u&&u.status);
 }else{
  const url=new URL(p.data.lastAttributionSource.url);url.pathname='/reservas-bonificacion';
  const r=await ghl('/contacts/upsert','POST',{...p.data,customFields,lastAttributionSource:{...p.data.lastAttributionSource,url:url.href}});
  const d=r?await r.json().catch(()=>({})):{};
  if(r&&r.ok&&d.contact?.id)id=d.contact.id;else console.error('GHL bonificacion registration rejected',r&&r.status);
 }
 if(!id)return res.status(502).json(NO_GUARDO);
 const aplica=p.result==='aplica';
 await trazar(id,[TAG,...p.tags,...(aplica?[RECUPERO_TAG]:[])],'completó el formulario de /reservas-bonificacion ('+(gc?'link personalizado':'sin link personalizado')+', '+(aplica?'aplica':'no aplica')+').');
 return res.json({ok:true,aplica,agenda:agendaFor(p.quality,!aplica),comprobante:sign({id,rubro:p.rubro,q:p.quality?1:0,n:aplica?0:1,b:1,at:Date.now()},key())});
}

async function reservar(b,res){
 const r=verify(b.comprobante,key());
 if(!r||r.b!==1)return res.status(403).json({error:'Pasó mucho tiempo desde que completaste el formulario. Recargá la página y volvé a completarlo.'});
 // El link se puede abrir muchas veces: con una llamada futura no se crea otra.
 const ya=await llamadaFutura(r.id);
 if(ya)return res.json({ok:true,yaReservada:true,path:routing.resolve(r.rubro)||'/gracias-por-agendar/general',rubro:r.rubro,appointmentId:ya.id,quality:r.q===1});
 // El origen va antes de la cita: lo usa el aviso al closer.
 const u=await ghl(ruta(r.id),'PUT',{customFields:[{id:ORIGEN_ACTUAL_FIELD,field_value:ORIGEN},{id:APLICA_FIELD,field_value:r.n?'No aplica':'Aplica'}]});
 if(!u||!u.ok)console.error('GHL bonificacion origen rejected',u&&u.status);
 // La cita la crea el mismo código de /reservas (calendario del comprobante, horario todavía libre).
 let status=200,d={};
 await reserva({method:'POST',headers:{origin:SITIO},body:{accion:'reservar',comprobante:b.comprobante,inicio:b.inicio,tz:b.tz}},{setHeader(){},status(s){status=s;return this},json(x){d=x;return this}});
 if(status===200&&d.ok&&!d.yaReservada){
  const cuando=new Intl.DateTimeFormat('es-AR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Argentina/Buenos_Aires'}).format(new Date(b.inicio));
  await trazar(r.id,[TAG],'agendó su llamada para el '+cuando+' (hora de Argentina) desde /reservas-bonificacion.');
 }
 return res.status(status).json({...d,rubro:r.rubro});
}

module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');
 if(!key())return res.status(503).json({error:'La agenda no está disponible en este momento. Intentá nuevamente en unos minutos.'});
 try{
  if(req.method!=='POST')return res.status(405).json({error:'Método no permitido.'});
  if(!origins.includes(req.headers.origin))return res.status(403).json({error:'Origen inválido.'});
  let b=req.body;try{if(typeof b==='string')b=JSON.parse(b);if(JSON.stringify(b).length>16000)throw Error();}catch{return res.status(400).json({error:'Datos inválidos.'});}
  if(b?.website)return res.status(400).json({error:'No se pudo enviar el formulario.'});
  if(b?.accion==='precarga')return await precarga(b,res);
  if(b?.accion==='registro')return await registro(b,res);
  if(b?.accion==='reservar')return await reservar(b,res);
  return res.status(400).json({error:'Acción inválida.'});
 }catch(e){console.error('reserva bonificacion error',e?.message);return res.status(502).json({error:'Hubo un problema de conexión. Intentá nuevamente.'});}
};
