// /api/reserva — registro, horarios libres y cita del calendario real de GHL (SOL-261125-16).
//   POST {accion:'registro', …respuestas}  → guarda el contacto en GHL y devuelve un comprobante firmado
//   GET  ?accion=horarios&desde=AAAA-MM-DD&tz=… → días y horarios libres del mes (en la hora del visitante)
//   POST {accion:'reservar', comprobante, inicio, tz} → crea la cita para ese contacto
const {payload,FORM_TAG,sign,verify,validTimezone,LOCATION,CALENDARS,agendaFor,AGENDAS,agendasetOf,calendarOf}=require('../server/reserva.cjs');
const routing=require('../server/thank-you-routing.cjs');
// Al confirmar la cita va a la thank you publicada que usa hoy el flujo actual (Walter 1/12 14:57, SOL-261201-06).
// SOL-261203-60 (Walter 3/12): al confirmar va directo a la gracias del rubro (conversión trackeable), no a la genérica.
const graciasDe=r=>routing.resolve(r&&r.rubro)||'/gracias-por-agendar/general';
const GHL='https://services.leadconnectorhq.com';
const RECUPERO_TAG='reservas-inicio-sin-agenda';
const origins=['https://metodo.matirandazzook.com','https://meg-landings-wally.vercel.app',...String(process.env.MEG_EXTRA_ORIGINS||'').split(',').filter(Boolean),
 // Sólo en las previews de Vercel: su propia URL, para poder probar antes de publicar (igual que /api/reserva-bonificacion).
 ...(process.env.VERCEL_ENV==='preview'?[process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL].filter(Boolean).map(u=>'https://'+u):[])];
const key=()=>process.env.MEG_GHL_API_KEY;
const ghl=(path,opt={})=>fetch(GHL+path,{...opt,headers:{Authorization:'Bearer '+key(),Version:opt.version||'2021-04-15','Content-Type':'application/json'},signal:AbortSignal.timeout(20000)});

// GHL rechaza pedidos de más de 31 días («Date range cannot be more than 31 days»): se piden en tramos de 30.
const SPAN=30*86400000;
async function freeSlots(calendar,from,to,tz){
 const days={};
 for(let a=from;a<to;a+=SPAN){
  const r=await ghl(`/calendars/${calendar}/free-slots?startDate=${a}&endDate=${Math.min(a+SPAN,to)}&timezone=${encodeURIComponent(tz)}`);
  if(!r.ok)throw Error('slots '+r.status);
  const d=await r.json();
  for(const [day,v] of Object.entries(d))if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&v?.slots?.length)days[day]=[...new Set([...(days[day]||[]),...v.slots])].sort();
 }
 return days;
}

// SOL-261229-36: del formulario de Meta llega sólo el WhatsApp. Se busca su contacto en GHL (con la etiqueta formulario-meta)
// y se reintenta unos segundos porque el contacto puede estar entrando. Nunca se devuelven sus datos a la página.
// Límite por visitante (IP) para que no sirva para averiguar qué números tenemos: pasado el límite se contesta como «no está».
const BUSQUEDAS=new Map(),MAX_BUSQUEDAS=5,VENTANA=15*60000;
function puedeBuscar(req){
 const ip=String(req.headers?.['x-forwarded-for']||req.socket?.remoteAddress||'').split(',')[0].trim()||'?',now=Date.now();
 for(const [k,v] of BUSQUEDAS)if(now-v.desde>VENTANA)BUSQUEDAS.delete(k);
 const v=BUSQUEDAS.get(ip)||{desde:now,n:0};v.n++;BUSQUEDAS.set(ip,v);return v.n<=MAX_BUSQUEDAS;
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function contactoDelForm(phones){
 for(const espera of [0,2500,3500]){
  if(espera)await sleep(espera);
  for(const value of phones){
   const r=await ghl('/contacts/search',{method:'POST',version:'2021-07-28',body:JSON.stringify({locationId:LOCATION,pageLimit:10,filters:[{field:'phone',operator:'eq',value}]})}).catch(()=>null);
   if(!r||!r.ok){console.error('GHL contact search rejected',r&&r.status);continue;}
   const c=((await r.json().catch(()=>({}))).contacts||[]).find(c=>(c.tags||[]).map(t=>String(t).toLowerCase()).includes(FORM_TAG));
   if(c)return c;
  }
 }
 return null;
}

async function registro(b,res,req={}){
 let p;
 try{
  p=payload(b);
 }catch(e){
  return res.status(400).json({ok:false,error:e.message,...(e.campo?{campo:e.campo}:{})});
 }
 if(p.agendaset&&!calendarOf(p.agendaset))return res.status(503).json({error:'Esta agenda no está disponible en este momento. Intentá nuevamente en unos minutos.'});
 // Agenda de un setter con contact_id en el link: esos contactos YA existen en GHL (y ya están asignados al setter). Se trabaja sobre ESE registro:
 // se le cargan las respuestas del formulario y, si le faltan, email/teléfono/nombre (nunca se pisan los que tiene ni la asignación); no se crea un contacto nuevo.
 // Si el id no existe (o es de otra location) se cae al upsert por email/teléfono de siempre.
 let d=null;
 if(p.buscar){
  const c=puedeBuscar(req)?await contactoDelForm(p.phones):null;
  if(!c)return res.status(200).json({ok:false,falta_contacto:true});
  // Sólo las respuestas nuevas, el origen y las UTM: nombre, correo y las preguntas que ya contestó en el formulario no se tocan.
  const u=await ghl(`/contacts/${c.id}`,{method:'PUT',version:'2021-07-28',body:JSON.stringify({customFields:p.data.customFields})}).catch(()=>null);
  if(!u||!u.ok){console.error('GHL contact update rejected',u&&u.status);return res.status(502).json({error:'No pudimos guardar tus datos. Intentá nuevamente.'});}
  d={contact:{id:c.id}};
 }
 if(!d&&p.agendaset&&p.contactHint){
  const g=await ghl(`/contacts/${p.contactHint}`,{version:'2021-07-28'}).catch(()=>null);
  const gc=g&&g.ok?((await g.json().catch(()=>({}))).contact||null):null;
  if(gc&&gc.id===p.contactHint&&(!gc.locationId||gc.locationId===LOCATION)){
   // El contacto del setter (p. ej. el de Instagram) suele venir sin teléfono ni mail: se completan SOLO los que le faltan (nunca se pisan los que ya tiene),
   // así los datos del formulario quedan en ESTE contacto y GHL no genera un duplicado. Si GHL rechaza esos datos (ya los tiene otro contacto), se guardan sólo las respuestas.
   const fill={};
   if(!gc.email&&p.data.email)fill.email=p.data.email;
   if(!gc.phone&&p.data.phone)fill.phone=p.data.phone;
   if(!gc.firstName&&!gc.lastName&&!gc.name&&p.data.firstName){fill.firstName=p.data.firstName;if(p.data.lastName)fill.lastName=p.data.lastName;}
   const put=body=>ghl(`/contacts/${gc.id}`,{method:'PUT',version:'2021-07-28',body:JSON.stringify(body)}).catch(()=>null);
   let u=await put({customFields:p.data.customFields,...fill});
   if((!u||!u.ok)&&Object.keys(fill).length){console.warn('GHL contact update con datos rechazado',u&&u.status,': se guardan sólo las respuestas');u=await put({customFields:p.data.customFields});}
   if(u&&u.ok)d={contact:{id:gc.id}};
   else{console.error('GHL contact update rejected',u&&u.status);return res.status(502).json({error:'No pudimos guardar tus datos. Revisá que estén bien e intentá nuevamente.'});}
  }else console.warn('contact_id del link no existe en GHL: se usa el upsert por email/teléfono');
 }
 if(!d){
  const r=await ghl('/contacts/upsert',{method:'POST',version:'2021-07-28',body:JSON.stringify(p.data)});
  d=await r.json().catch(()=>({}));
  if(!r.ok||!d.contact?.id){console.error('GHL registration rejected',r.status);return res.status(502).json({error:'No pudimos guardar tus datos. Revisá que estén bien e intentá nuevamente.'});}
 }
 // Etiqueta de «no aplica» (dispara el WhatsApp de SOL-261201-08): se SUMA, sin pisar las que ya tiene el contacto.
 const aplica=p.result==='aplica';
 // SOL-261204-02 (Walter 4/12): el que aplica y se registra queda marcado para el recupero sin agenda
 // («Reservas · Recupero sin agenda»: a los 15 min, si no agendó (o si agendó y canceló), le escribe Mati). Vale para nuevos y existentes.
 const tags=[...p.tags,...(aplica?[RECUPERO_TAG]:[])];
 if(tags.length){const t=await ghl(`/contacts/${d.contact.id}/tags`,{method:'POST',version:'2021-07-28',body:JSON.stringify({tags})});if(!t.ok)console.error('GHL tags rejected',t.status);}
 return res.status(200).json({ok:true,aplica,agenda:p.agendaset||agendaFor(p.quality,!aplica),comprobante:sign({id:d.contact.id,a:p.agendaset||undefined,rubro:p.rubro,q:p.quality?1:0,n:aplica?0:1,at:Date.now()},key())});
}

async function horarios(q,res){
 const tz=validTimezone(String(q.tz||''));
 const desde=/^\d{4}-\d{2}-\d{2}$/.test(q.desde||'')?Date.parse(q.desde+'T00:00:00Z'):Date.now();
 const from=Math.max(Date.now(),desde-86400000),to=desde+33*86400000;
 if(to<=from)return res.json({dias:{}});
 // Antes de completar el formulario (vista previa) se muestran los horarios del calendario general («resto»).
 const as=agendasetOf(q.agenda);
 const calendar=as?calendarOf(as):CALENDARS[['plus','noaplica'].includes(q.agenda)?q.agenda:'resto'];
 if(!calendar)return res.status(503).json({error:'Esta agenda no está disponible en este momento.'});
 res.setHeader('Cache-Control','public, max-age=30');
 return res.json({dias:await freeSlots(calendar,from,to,tz)});
}

async function reservar(b,res){
 const r=verify(b.comprobante,key());
 if(!r)return res.status(403).json({error:'Pasó mucho tiempo desde que completaste el formulario. Recargá la página y volvé a completarlo.'});
 const inicio=String(b.inicio||''),tz=validTimezone(String(b.tz||''));
 const t=Date.parse(inicio);if(!t)return res.status(400).json({error:'Elegí un horario.'});
 // El calendario sale del comprobante firmado (calidad calculada en el servidor), no de lo que mande el navegador.
 const as=agendasetOf(r.a);
 const calendar=as?calendarOf(as):CALENDARS[agendaFor(r.q===1,r.n===1)];
 if(!calendar)return res.status(503).json({error:'Esta agenda no está disponible en este momento.'});
 // Si ya reservó con este formulario, no se crea otra cita.
 const prev=await ghl(`/contacts/${encodeURIComponent(r.id)}/appointments`,{version:'2021-07-28'}).then(x=>x.ok?x.json():{}).catch(()=>({}));
 const done=(prev.events||[]).find(e=>[...Object.values(CALENDARS),...Object.keys(AGENDAS).map(calendarOf)].includes(e.calendarId)&&!['cancelled','invalid'].includes(e.appointmentStatus)&&Date.parse(String(e.dateAdded||'').replace(' ','T'))>r.at-5000);
 if(done)return res.json({ok:true,yaReservada:true,path:graciasDe(r),appointmentId:done.id,quality:r.q===1});
 // El horario tiene que seguir libre (otra persona pudo tomarlo mientras completaba).
 const day=new Date(t);const slots=await freeSlots(calendar,t-86400000,t+86400000,tz);
 if(!Object.values(slots).flat().some(s=>Date.parse(s)===t))return res.status(409).json({error:'Ese horario se acaba de ocupar. Elegí otro, por favor.',ocupado:true});
 const c=await ghl('/calendars/events/appointments',{method:'POST',body:JSON.stringify({calendarId:calendar,locationId:LOCATION,contactId:r.id,startTime:new Date(t).toISOString(),appointmentStatus:'confirmed',toNotify:true})});
 const a=await c.json().catch(()=>({}));
 if(!c.ok||!a.id){console.error('GHL appointment rejected',c.status,JSON.stringify(a).slice(0,300));return res.status(502).json({error:'No pudimos reservar ese horario. Probá con otro o intentá nuevamente.'});}
 return res.json({ok:true,inicio:a.startTime||day.toISOString(),path:graciasDe(r),appointmentId:a.id,quality:r.q===1});
}

module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');
 if(!key())return res.status(503).json({error:'La agenda no está disponible en este momento. Intentá nuevamente en unos minutos.'});
 try{
  if(req.method==='GET'&&req.query?.accion==='horarios')return await horarios(req.query,res);
  if(req.method!=='POST')return res.status(405).json({error:'Método no permitido.'});
  if(!origins.includes(req.headers.origin))return res.status(403).json({error:'Origen inválido.'});
  let b=req.body;try{if(typeof b==='string')b=JSON.parse(b);if(JSON.stringify(b).length>16000)throw Error();}catch{return res.status(400).json({error:'Datos inválidos.'});}
  if(b?.website)return res.status(400).json({error:'No se pudo enviar el formulario.'});
  if(b?.accion==='registro')return await registro(b,res,req);
  if(b?.accion==='reservar')return await reservar(b,res);
  return res.status(400).json({error:'Acción inválida.'});
 }catch(e){console.error('reserva error',e?.message);return res.status(502).json({error:'Hubo un problema de conexión. Intentá nuevamente.'});}
};
