// /reservas-bonificacion (Walter 22/12/2026): clon de /reservas para la campaña «Bonificación Diciembre 2026».
// Lógica propia de la precarga; la calificación, los calendarios y la firma son los de /reservas (reserva.cjs, sin cambios).
const questions=require('./reserva-questions.json').fields;
const ORIGEN='Postulacion Meg - Bonificacion Diciembre 2026',TAG='bonificacion_diciembre_2026';
const ORIGEN_ACTUAL_FIELD='7hvQNlK6e3JGPiW1JaJ4',APLICA_FIELD='DC17cPmLtcRSKjQufUFa';
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str=(v,n=500)=>typeof v==='string'?v.trim().slice(0,n):'';
const visible=(f,d)=>!f.showIf||String(d[f.showIf.field]||'').includes(f.showIf.contains);
const contactIdOf=v=>/^[A-Za-z0-9]{15,30}$/.test(String(v||'').trim())?String(v).trim():'';
// Lo que el contacto ya tiene cargado, con las claves del formulario. Sólo cuentan los valores que hoy son válidos.
function datosDe(c){
 const out={},name=[c.firstName,c.lastName].filter(Boolean).join(' ').trim()||str(c.name,200);
 if(name.length>1)out.name=name;
 const phone=String(c.phone||'').replace(/\D/g,'');if(/^\d{8,15}$/.test(phone))out.phone=phone;
 const email=str(c.email,254).toLowerCase();if(EMAIL.test(email))out.email=email;
 for(const f of questions){const raw=(c.customFields||[]).find(x=>x.id===f.id)?.value,v=str(Array.isArray(raw)?raw[0]:raw);if(f.picklistOptions.includes(v))out[f.id]=v;}
 return out;
}
const faltantes=d=>[...['phone','name','email'].filter(k=>!d[k]),...questions.filter(f=>visible(f,d)&&!d[f.id]).map(f=>f.id)];
// Completa SOLO lo que el formulario mandó vacío; lo que la persona escribió manda.
function completar(b,d){
 const out={...b};
 for(const [k,v] of Object.entries(d))if(!str(out[k])){out[k]=v;if(k==='phone')out.country='';}
 return out;
}
module.exports={ORIGEN,TAG,ORIGEN_ACTUAL_FIELD,APLICA_FIELD,contactIdOf,datosDe,faltantes,completar};
