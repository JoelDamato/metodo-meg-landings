(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MEGThankYou=api;})(typeof window!=='undefined'?window:this,function(){
 'use strict';
 const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const routes={fabricante:'/gracias-por-agendar/fabricante',fabricacion:'/gracias-por-agendar/fabricante',gastronomico:'/gracias-por-agendar/gastronomia',gastronomia:'/gracias-por-agendar/gastronomia','reventa minorista':'/gracias-por-agendar/reventa','reventa mayorista / distribucion':'/gracias-por-agendar/reventa',reventa:'/gracias-por-agendar/reventa',importador:'/gracias-por-agendar/reventa','servicios logisticos':'/gracias-por-agendar/servicios','servicios esteticos':'/gracias-por-agendar/servicios',servicios:'/gracias-por-agendar/servicios','servicios digitales':'/gracias-por-agendar/servicios','otro tipo de servicios':'/gracias-por-agendar/servicios','servicios (otros)':'/gracias-por-agendar/servicios'};
 function resolve(value){return routes[normalize(value)]||null;}
 function confirmedDestination(booking,rubro){if(!booking||booking.confirmed!==true||typeof booking.appointmentId!=='string'||!booking.appointmentId.trim())return null;return resolve(rubro);}
 return {resolve,confirmedDestination};
});
