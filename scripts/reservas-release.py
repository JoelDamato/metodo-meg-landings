# /reservas con el diseño y funcionamiento de la maqueta de Walter (SOL-261125-16, 25-11-2026):
# formulario que se despliega + calendario propio contra el calendario real de GHL (api/reserva.js).
# Reemplaza la /reservas que arma corta-release.py. Idempotente.
from pathlib import Path
import json,shutil
root=Path(__file__).resolve().parents[1];out=root/'dist'
q=json.loads((root/'server/reserva-questions.json').read_text())['fields']
preguntas=json.dumps([{k:f[k] for k in ('id','label','picklistOptions','showIf') if k in f} for f in q],ensure_ascii=False)
(out/'reservas.html').write_text((root/'web/reservas.html').read_text().replace('__PREGUNTAS__',preguntas))
shutil.copyfile(root/'web/reservas.js',out/'reservas.js')
(out/'server').mkdir(exist_ok=True);(out/'api').mkdir(exist_ok=True)
for n in ['reserva.cjs','reserva-questions.json','thank-you-routing.cjs']:shutil.copyfile(root/'server'/n,out/'server'/n)
(out/'api/reserva.js').write_text((root/'server/reserva-handler.cjs').read_text().replace("require('./","require('../server/"))
# Agenda de setter (Nahuel): /reservas-1 sirve la misma página; el código de agenda se toma de la ruta (web/reservas.js). Idempotente.
v=json.loads((out/'vercel.json').read_text());v.setdefault('rewrites',[])
if not any(r.get('source')=='/reservas-1' for r in v['rewrites']):v['rewrites'].append({'source':'/reservas-1','destination':'/reservas'})
# Link reutilizable de las clases (Walter 28/12, SOL-261228-22): /postulacion-clase/<clase> sirve /reservas; la clase la toma web/reservas.js de la ruta.
if not any(r.get('source')=='/postulacion-clase/:clase' for r in v['rewrites']):v['rewrites'].append({'source':'/postulacion-clase/:clase','destination':'/reservas'})
# SOL-261229-36 (Walter 29/12): cualquier nombre después de /reservas/ sirve la misma /reservas (p. ej. /reservas/formulario-meta, versión corta del formulario de Meta); el nombre queda como origen.
if not any(r.get('source')=='/reservas/:pagina' for r in v['rewrites']):v['rewrites'].append({'source':'/reservas/:pagina','destination':'/reservas'})
(out/'vercel.json').write_text(json.dumps(v))
# /reservas-bonificacion (Walter 22/12): clon de /reservas con precarga por contact_id, etiqueta y origen propios. Mismo HTML, otro script y otra API.
h=(out/'reservas.html').read_text();assert h.count('src="/reservas.js"')==1 and h.count('</head>')==1
(out/'reservas-bonificacion.html').write_text(h.replace('src="/reservas.js"','src="/reservas-bonificacion.js"').replace('</head>','<style id="precarga">.precarga{margin:16px 20px 0;padding:12px 14px;border-radius:10px;background:#eef3ff;color:#18223c;font-size:14px;line-height:1.45}.precarga a{color:var(--royal);font-weight:600}</style>\n</head>'))
shutil.copyfile(root/'web/reservas-bonificacion.js',out/'reservas-bonificacion.js')
shutil.copyfile(root/'server/reserva-bonificacion.cjs',out/'server/reserva-bonificacion.cjs')
(out/'api/reserva-bonificacion.js').write_text((root/'server/reserva-bonificacion-handler.cjs').read_text().replace("require('./reserva-handler.cjs')","require('./reserva.js')").replace("require('./reserva.cjs')","require('../server/reserva.cjs')").replace("require('./reserva-bonificacion.cjs')","require('../server/reserva-bonificacion.cjs')").replace("require('./thank-you-routing.cjs')","require('../server/thank-you-routing.cjs')"))
print('/reservas: maqueta de Walter con el calendario real (api/reserva).')
