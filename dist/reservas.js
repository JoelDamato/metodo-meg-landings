// /reservas (SOL-261125-16): funcionamiento de la maqueta de Walter con el calendario real.
// 1) WhatsApp + nombre; al empezar a escribir el nombre se despliegan las demás preguntas.
// 2) Continuar guarda los datos y recién entonces muestra el calendario que corresponde.
// 3) Día → horarios (en la hora del visitante) → «Confirmar mi llamada» crea la cita → pantalla de listo.
(()=>{
 const $=id=>document.getElementById(id);
 const f=$('f'),more=$('more'),nom=$('nom'),tel=$('tel'),err=$('err'),err2=$('err2'),cal=$('cal'),grid=$('grid');
 const tz=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Argentina/Buenos_Aires'}catch{return 'America/Argentina/Buenos_Aires'}})();
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
 let comprobante=null,chosen=null,sending=false,agenda='resto',faltan=null;
 // Agenda de un setter: /reservas-1 (o ?agendaset=NI) usa la misma página; el servidor valida el código y el calendario.
 const qs=new URLSearchParams(location.search),AGS=(qs.get('agendaset')||(location.pathname.replace(/\/$/,'')==='/reservas-1'?'NI':'')).trim().toUpperCase().slice(0,8);
 if(/^[A-Z]{1,8}$/.test(AGS))agenda=AGS;

 // Preguntas: mismas opciones que los campos de GHL.
 const box=$('preguntas');
 for(const q of window.MEG_RESERVA_PREGUNTAS||[]){
  const d=document.createElement('div');d.className='fld';
  const l=document.createElement('label');l.htmlFor='q_'+q.id;l.textContent=q.label+' ';const rq=document.createElement('span');rq.className='rq';rq.textContent='*';l.appendChild(rq);
  const s=document.createElement('select');s.id='q_'+q.id;s.name=q.id;s.required=true;
  s.appendChild(new Option('Seleccionar',''));for(const o of q.picklistOptions)s.appendChild(new Option(o,o));
  s.addEventListener('change',()=>s.classList.toggle('has',!!s.value));
  d.append(l,s);box.appendChild(d);
  if(q.showIf)d.dataset.showIf=JSON.stringify(q.showIf);
 }
 // Pregunta condicional (como en /metodomeg): la del Excel sólo aparece si en finanzas eligen una opción con Excel.
 // Oculta queda deshabilitada: no se valida ni se envía.
 function conditionals(){
  for(const d of box.querySelectorAll('[data-show-if]')){
   const c=JSON.parse(d.dataset.showIf),src=$('q_'+c.field),s=d.querySelector('select');
   // Con datos precargados el servidor ya dijo qué falta; si la pregunta de la que depende también falta, manda lo que elijan acá.
   const show=faltan&&!faltan.includes(c.field)?faltan.includes(s.name):!!src&&src.value.includes(c.contains);d.hidden=!show;s.disabled=!show;
   if(!show){s.value='';s.classList.remove('has')}
  }
 }
 box.addEventListener('change',conditionals);conditionals();
 // Landing de origen: los botones de las landings mandan ?landing_path=/finanzas (attribution.js pondría /reservas).
 const lp=new URLSearchParams(location.search).get('landing_path');
 const setHidden=(n,v)=>{let i=f.querySelector('input[name="'+n+'"]');if(!i){i=document.createElement('input');i.type='hidden';i.name=n;f.appendChild(i)}i.value=v};
 setHidden('landing_path',['/','/finanzas','/costos','/rentabilidad','/metodo','/metodomeg','/seguidor'].includes(lp)?lp:'/');
 // SOL-261207-03: de la landing /seguidor llegan la palabra clave y el usuario de Instagram (ManyChat); sólo se guardan si vienen.
 for(const k of ['origen_actual','contact_id']){const v=qs.get(k);if(v)setHidden(k,v.slice(0,120))}
 if(/^[A-Z]{1,8}$/.test(AGS))setHidden('agendaset',AGS);
 for(const k of ['kw','ig']){const v=new URLSearchParams(location.search).get(k);if(v)setHidden(k,v.slice(0,120))}

 const open=()=>{if(nom.value.trim().length>=1)more.classList.add('open')};
 nom.addEventListener('input',open);tel.addEventListener('input',open);
 // Pixel (SOL-261124-24, Walter 1/12): InicioRegistro una sola vez, cuando empieza a completar el formulario.
 // SOL-261206-05 (Walter 6/12): en el formulario incrustado de /metodo y /metodomeg sale recién cuando ya hay
 // nombre (2 letras o más) y WhatsApp (6 números o más), las mismas validaciones de Continuar. En /finanzas sigue con la primera tecla.
 const fb=(...a)=>{if(typeof window.fbq==='function')window.fbq(...a)};
 const sid=Date.now().toString(36)+Math.random().toString(36).slice(2,8);let inicio=false;
 const conDatos=['/metodo','/metodomeg'].includes(lp);
 const datosOk=()=>nom.value.trim().length>=2&&tel.value.replace(/\D/g,'').length>=6;
 const empezo=()=>{if(inicio)return;if(conDatos&&!datosOk())return;inicio=true;fb('trackCustom','InicioRegistro',{},{eventID:'inicio_'+sid})};
 f.addEventListener('input',empezo);f.addEventListener('change',empezo);

 const cc=$('cc'),mail=$('mail'),go=$('go'),continueLabel=go.innerHTML;
 const example='Ej: 11 5539 1100';
 const argentinaLocal=value=>value.replace(/\D/g,'').replace(/^0+/,'').replace(/^(?:549|54|9)(?=\d{10}$)/,'');
 function phoneError(){
  const digits=cc.value==='54'?argentinaLocal(tel.value):tel.value.replace(/\D/g,'');
  if(cc.value!=='54')return digits.length<6?'Ingresá tu WhatsApp completo, con el código de área.':'';
  if(!digits)return 'Escribí tu WhatsApp. '+example;
  if(digits.length===12&&/^\d{2,4}15/.test(digits))return 'Sin el 15. '+example;
  const missing=10-digits.length;
  if(missing>0)return (missing===1?'Falta 1 número.':'Faltan '+missing+' números.')+' '+example;
  if(missing<0)return (missing===-1?'Sobra 1 número.':'Sobran '+(-missing)+' números.')+' '+example;
  return '';
 }
 function fieldError(field){
  if(field===tel)return phoneError();
  if(field===nom)return nom.value.trim().length<2?'Escribí tu nombre y apellido.':'';
  if(field===mail)return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail.value.trim())?'':'Ingresá un correo electrónico válido. Ej: nombre@gmail.com';
  return field.value?'':'Elegí una opción.';
 }
 const fields=[tel,nom,mail,...box.querySelectorAll('select')];
 function showError(field,message){
  const control=field===tel?tel.closest('.ph'):field;
  control.classList.toggle('bad',Boolean(message));
  const id='error_'+field.id;
  let hint=$(id);
  if(!message){
   field.removeAttribute('aria-invalid');
   field.removeAttribute('aria-describedby');
   hint?.remove();
   return;
  }
  if(!hint){
   hint=document.createElement('p');
   hint.className='ferr';
   hint.id=id;
   field.closest('.fld').append(hint);
  }
  hint.textContent=message;
  field.setAttribute('aria-invalid','true');
  field.setAttribute('aria-describedby',id);
 }
 function focusError(field){
  field.focus({preventScroll:true});
  field.scrollIntoView({behavior:reduce,block:'center'});
 }
 function updateSummary(){
  const n=f.querySelectorAll('[aria-invalid="true"]').length;
  err.textContent=n>1?'Revisá los '+n+' datos en rojo.':n===1?'Revisá el dato en rojo.':'';
 }
 function refreshErrors(event){
  const edited=event.target===cc?tel:event.target;
  for(const field of fields){
   if(field.disabled)showError(field,'');
   else if(field===edited&&field.hasAttribute('aria-invalid'))showError(field,fieldError(field));
  }
  updateSummary();
  go.classList.toggle('listo',fields.every(field=>field.disabled||!fieldError(field)));
 }
 f.addEventListener('input',refreshErrors);
 f.addEventListener('change',refreshErrors);
 tel.addEventListener('blur',()=>{
  if(cc.value==='54')tel.value=tel.value.replace(/^\s*0+/,'');
 });
 function validate(){
  more.classList.add('open');
  for(const field of fields)showError(field,field.disabled?'':fieldError(field));
  const firstInvalid=f.querySelector('[aria-invalid="true"]');
  updateSummary();
  if(firstInvalid)focusError(firstInvalid);
  return !firstInvalid;
 }
 function showRegistrationError(data){
  const field=fields.find(field=>field.name===data.campo&&!field.disabled);
  if(!field){
   err.textContent=data.error||'No pudimos guardar tus datos. Intentá nuevamente.';
   return;
  }
  showError(field,data.error||'Revisá este dato.');
  updateSummary();
  focusError(field);
 }

 // ---- Calendario ----
 const months=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
 const today=new Date();let view={y:today.getFullYear(),m:today.getMonth()};const first={...view};
 const cache={};let selDay=null;
 const key=(y,m)=>y+'-'+String(m+1).padStart(2,'0');
 async function load(y,m){
  const k=agenda+':'+key(y,m);if(cache[k])return cache[k];
  cache[k]=fetch('/api/reserva?accion=horarios&agenda='+agenda+'&desde='+key(y,m)+'-01&tz='+encodeURIComponent(tz)).then(r=>r.ok?r.json():Promise.reject()).then(d=>d.dias||{}).catch(()=>{delete cache[k];return null});
  return cache[k];
 }
 async function render(){
  const {y,m}=view;$('mes').textContent=months[m]+' '+y;
  $('prev').disabled=y===first.y&&m===first.m;$('next').disabled=(y*12+m)-(first.y*12+first.m)>=2;
  grid.innerHTML='';
  for(const d of ['DOM','LUN','MAR','MIÉ','JUE','VIE','SÁB']){const s=document.createElement('div');s.className='dw';s.textContent=d;grid.appendChild(s)}
  const start=new Date(y,m,1).getDay(),n=new Date(y,m+1,0).getDate();
  for(let i=0;i<start;i++)grid.appendChild(document.createElement('span'));
  const btns=[];for(let d=1;d<=n;d++){const b=document.createElement('button');b.type='button';b.textContent=d;b.disabled=true;b.dataset.day=key(y,m)+'-'+String(d).padStart(2,'0');grid.appendChild(b);btns.push(b)}
  $('calmsg').textContent='Buscando horarios disponibles…';
  const dias=await load(y,m);if(view.y!==y||view.m!==m)return;
  if(!dias){$('calmsg').textContent='No pudimos cargar los horarios. Recargá la página.';return}
  let any=false;for(const b of btns)if(dias[b.dataset.day]){any=true;b.classList.add('av');b.disabled=!comprobante;if(b.dataset.day===selDay)b.classList.add('sel')}
  $('calmsg').textContent=any?'':'No quedan horarios libres este mes.'+($('next').disabled?'':' Mirá el mes siguiente.');
  return any;
 }
 $('prev').onclick=()=>{view.m--;if(view.m<0){view.m=11;view.y--}render()};
 $('next').onclick=()=>{view.m++;if(view.m>11){view.m=0;view.y++}render()};

 function showSlots(day,list){
  const box=$('slots');box.innerHTML='';chosen=null;$('book').style.display='none';err2.textContent='';
  for(const s of list){const b=document.createElement('button');b.type='button';b.textContent=s.slice(11,16);b.dataset.start=s;box.appendChild(b)}
  $('tzl').textContent='En tu hora local ('+tz.replace(/_/g,' ')+')';
  box.classList.add('show');$('slt').classList.add('show');
 }
 grid.addEventListener('click',async e=>{
  const b=e.target.closest('button.av');if(!b||!cal.classList.contains('on'))return;
  grid.querySelectorAll('.sel').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');selDay=b.dataset.day;
  const dias=await load(view.y,view.m);showSlots(selDay,(dias&&dias[selDay])||[]);
 });
 $('slots').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  $('slots').querySelectorAll('.sel').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');chosen=b.dataset.start;
  $('book').style.display='flex';err2.textContent='';$('book').scrollIntoView({behavior:reduce,block:'center'});
 });

 // ---- Paso 1: Continuar ----
 f.addEventListener('submit',async e=>{
  e.preventDefault();if(sending)return;
  if(!validate())return;
  sending=true;go.disabled=true;go.textContent='Guardando tus datos…';
  try{
   const body=Object.fromEntries(new FormData(f));body.accion='registro';
   if(cc.value==='54')body.phone=argentinaLocal(tel.value);
   const r=await fetch('/api/reserva',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   const d=await r.json().catch(()=>({}));if(!r.ok||!d.ok){showRegistrationError(d);return}
   // CompleteRegistration: el registro de los datos quedó guardado (aplique o no).
   fb('track','CompleteRegistration',{aplica:d.aplica?'si':'no'},{eventID:'registro_'+sid});
   $('step1').style.display='none';$('s1').classList.remove('on');$('s2').classList.add('on');
   comprobante=d.comprobante;cal.classList.add('on');
   // Cada uno ve los horarios del calendario que le toca (SOL-261201-07): «Aplica +» con Patricia, el resto sin ella;
   // los que no aplican (SOL-261207-41) agendan en el calendario «No aplica».
   agenda=d.agenda||agenda;
   cal.scrollIntoView({behavior:reduce,block:'start'});
   if((await render())===false&&!$('next').disabled)$('next').click();
  }catch{
   err.textContent='No pudimos guardar tus datos. Intentá nuevamente.';
  }finally{
   sending=false;
   go.disabled=false;
   go.innerHTML=continueLabel;
  }
 });

 // ---- Precarga: link personalizado /reservas?contact_id={{contact.id}} (Walter 22/12) ----
 // Si el contacto ya está en GHL con todo cargado va directo al calendario; si le falta algo, se le pide sólo eso.
 // Ante cualquier problema (id inexistente, sin conexión, demora) queda el formulario completo de siempre.
 async function precargar(id){
  const paso=$('step1'),aviso=document.createElement('p');
  aviso.className='precarga';aviso.setAttribute('role','status');aviso.textContent='Buscando tus datos…';
  paso.before(aviso);paso.style.display='none';
  let d=null;
  try{
   const r=await fetch('/api/reserva',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(9000),
    body:JSON.stringify({accion:'precarga',contact_id:id,origen_actual:qs.get('origen_actual')||'',landing_path:f.elements.landing_path.value})});
   if(r.ok)d=await r.json();
  }catch{}
  if(!d||!d.encontrado){aviso.remove();paso.style.display='';return}
  const nombre=d.nombre?d.nombre[0].toUpperCase()+d.nombre.slice(1):'';
  const otro=new URL(location.href);otro.searchParams.delete('contact_id');
  const link=document.createElement('a');link.href=otro.href;link.textContent='¿No sos vos? Completá tus datos';
  const decir=t=>aviso.replaceChildren('Hola'+(nombre?' '+nombre:'')+', ya tenemos '+(d.faltan.length?'parte de ':'')+'tus datos'+(d.telefono?' (WhatsApp terminado en '+d.telefono+')':'')+'. '+t,link);
  if(d.yaReservada){
   decir('');$('ftit').textContent='Ya tenés tu llamada agendada';
   $('fmsg').textContent='Si necesitás cambiar el horario, escribinos por WhatsApp.';$('final').classList.add('show');return;
  }
  if(d.comprobante){
   decir('Sólo elegí día y horario. ');
   comprobante=d.comprobante;agenda=d.agenda||agenda;
   $('s1').classList.remove('on');$('s2').classList.add('on');cal.classList.add('on');
   if((await render())===false&&!$('next').disabled)$('next').click();
   return;
  }
  decir('Completá lo que falta y elegí tu horario. ');
  faltan=d.faltan;
  for(const field of fields)if(!field.closest('[data-show-if]')&&!faltan.includes(field.name)){field.disabled=true;field.closest('.fld').hidden=true}
  if(tel.disabled)cc.disabled=true;
  conditionals();more.classList.add('open');paso.style.display='';
 }
 const cid=(qs.get('contact_id')||'').trim();
 if(/^[A-Za-z0-9]{15,30}$/.test(cid)&&!AGS)precargar(cid);

 // ---- Paso 2: Confirmar ----
 function pixel(r){if(typeof window.fbq!=='function'||!r.appointmentId)return;const rubro=(f.querySelector('[name="auI2TkFngL0NXTEDjMiy"]')||{}).value||r.rubro||'';
  // Walter 1/12 15:18: LlamadaAgendada en TODA cita confirmada; si es de calidad (aplica + capital) sale además Schedule.
  window.fbq('trackCustom','LlamadaAgendada',{lead_calidad:r.quality?'si':'no',modelo_negocio:rubro},{eventID:'llamada_'+r.appointmentId});
  if(r.quality)window.fbq('track','Schedule',{modelo_negocio:rubro},{eventID:'schedule_'+r.appointmentId});}
 $('book').addEventListener('click',async()=>{
  if(!chosen||sending)return;const btn=$('book');sending=true;btn.disabled=true;btn.textContent='Reservando…';err2.textContent='';
  try{
   const r=await fetch('/api/reserva',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accion:'reservar',comprobante,inicio:chosen,tz})});
   const d=await r.json().catch(()=>({}));
   if(!r.ok||!d.ok){if(d.ocupado){delete cache[agenda+':'+key(view.y,view.m)];await render();const dias=await load(view.y,view.m);showSlots(selDay,(dias&&dias[selDay])||[])}throw Error(d.error||'No pudimos reservar ese horario. Intentá nuevamente.')}
   const when=new Date(chosen.slice(0,19)+'Z');
   const fecha=new Intl.DateTimeFormat('es',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(when).replace(',','');
   pixel(d);
   // SOL-261203-60 (Walter 3/12): sin cartel ni espera; va directo a la gracias del rubro y, si la reserva está embebida
   // en un iframe (/metodo, /metodomeg), la gracias se abre a pantalla completa (ventana superior), no dentro del recuadro.
   if(d.path&&d.path.startsWith('/gracias-por-agendar/')){const u=new URL(d.path,location.href).href;setTimeout(()=>{try{window.top.location.href=u}catch{location.assign(u)}},300);return}
   cal.style.display='none';$('final').classList.add('show');
   $('fmsg').textContent=d.yaReservada?'Ya tenías tu llamada reservada con estos datos. Te confirmamos por WhatsApp.':'Reservaste el '+fecha+' a las '+chosen.slice(11,16)+' hs. Te confirmamos por WhatsApp.';
   $('final').scrollIntoView({behavior:reduce,block:'center'});
  }catch(x){err2.textContent=x.message;btn.disabled=false;btn.textContent='Confirmar mi llamada'}
  finally{sending=false}
 });
})();
