const test=require('node:test'),assert=require('node:assert');
process.env.MEG_GHL_API_KEY='k';
const {sign,CALENDARS}=require('../server/reserva.cjs');
const handler=require('../server/reserva-handler.cjs');
// SOL-261203-60: la reserva devuelve la gracias del rubro (no la genérica) para redirigir al instante.
for(const [rubro,path] of [['Fabricante','/gracias-por-agendar/fabricante'],['Servicios digitales','/gracias-por-agendar/servicios'],['Gastronómico','/gracias-por-agendar/gastronomia'],[undefined,'/gracias-por-agendar/general']])
test('reservar devuelve '+path,async()=>{
 global.fetch=async()=>({ok:true,json:async()=>({events:[{id:'ap1',calendarId:CALENDARS.plus,appointmentStatus:'confirmed',dateAdded:new Date(Date.now()+1000).toISOString()}]})});
 let out;const res={setHeader(){},status(){return this},json(o){out=o},end(){}};
 await handler({method:'POST',headers:{origin:'https://metodo.matirandazzook.com'},body:{accion:'reservar',comprobante:sign({id:'c1',rubro,q:1,at:Date.now()},'k'),inicio:new Date(Date.now()+864e5).toISOString(),tz:'America/Argentina/Buenos_Aires'}},res);
 assert.equal(out.path,path);
});
