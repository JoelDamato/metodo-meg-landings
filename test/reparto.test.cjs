// Reparto en dos calendarios (SOL-261201-07): «Aplica +» al calendario con Patricia, el resto de los que aplican al otro.
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const r=require('../server/reserva.cjs');
test('aplica + → calendario con Patricia; aplica sin capital → calendario sin ella',()=>{
 assert.equal(r.CALENDARS.plus,'0urfSkacU8NLC2yIKjID');assert.equal(r.CALENDARS.resto,'fpIAkMG5NoN61oFOHche');
 assert.equal(r.agendaFor(true),'plus');assert.equal(r.agendaFor(false),'resto');
 assert.equal(r.CALENDARS.noaplica,'hZts7OcO8jpnYfdQTRCG');assert.equal(r.agendaFor(false,true),'noaplica');assert.equal(r.agendaFor(true,true),'noaplica','el que no aplica va al calendario No aplica aunque tenga capital');
 const h=fs.readFileSync(path.join(__dirname,'..','server','reserva-handler.cjs'),'utf8');
 assert.ok(h.includes('const calendar=CALENDARS[agendaFor(r.q===1,r.n===1)];'),'la cita usa el calendario del comprobante firmado');
 assert.ok(h.includes('calendarId:calendar,'));assert.ok(!/CALENDAR[^S]/.test(h),'no queda el calendario único');
 const w=fs.readFileSync(path.join(__dirname,'..','web','reservas.js'),'utf8');
 assert.ok(w.includes("&agenda='+agenda"));assert.ok(w.includes('agenda=d.agenda'));assert.ok(!w.includes('todavía no podemos asignarte una llamada'),'el que no aplica ve el calendario, no el cartel de cierre');
});
