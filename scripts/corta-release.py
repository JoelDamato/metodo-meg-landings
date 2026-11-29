# Landing corta (/ y /finanzas) según Walter, 24-11-2026 (SOL-261124-08):
# sin franja de números, sin formulario, sin «¿Te pasa alguna de estas?» ni preguntas frecuentes,
# y todos los botones de agendar llevan a /reservas, que pasa a ser una página aparte sólo con el formulario
# (para que la persona no se distraiga). Las largas (/metodo, /metodomeg) siguen con el formulario adentro.
from pathlib import Path
from bs4 import BeautifulSoup
import json
root=Path(__file__).resolve().parents[1];out=root/'dist'
base=BeautifulSoup((out/'finanzas.html').read_text(),'html.parser')

# /reservas: la misma cabecera, estilos y scripts de la corta, con el formulario como único contenido.
r=BeautifulSoup(str(base),'html.parser')
r.title.string='Aplicá a una llamada de diagnóstico | MEG'
nav=r.select_one('.nav')
for a in nav.select('a[href^="#"]'):a.decompose()
for el in nav.select('.live'):el.decompose()
keep={'nav','agendar','foot'}
for el in list(r.body.find_all(recursive=False)):
 if el.name=='script':
  if not el.get('src') or 'converteai' in el.get('src',''):el.decompose()
  continue
 if el.name in ('meta','link','style'):continue
 if el.get('id') in keep or set(el.get('class') or [])&keep:continue
 el.decompose()
section=r.select_one('#agendar');section['style']='padding-top:120px;min-height:80vh'
r.head.append(BeautifulSoup('<style>#agendar>h2,#agendar>p{max-width:720px;margin-left:auto;margin-right:auto}</style>','html.parser'))
# El registro guarda desde qué landing llegó (?landing_path=/finanzas); attribution.js pondría /reservas.
r.body.append(BeautifulSoup("""<script>(()=>{const p=new URLSearchParams(location.search).get('landing_path');if(!['/','/finanzas'].includes(p))return;const f=document.getElementById('f');if(!f)return;let i=f.querySelector('input[name="landing_path"]');if(!i){i=document.createElement('input');i.type='hidden';i.name='landing_path';f.appendChild(i)}i.value=p;})();</script>""",'html.parser'))
(out/'reservas.html').write_text(str(r))

for route,landing in [('finanzas','/finanzas'),('index','/')]:
 p=out/(route+'.html');s=BeautifulSoup(p.read_text(),'html.parser')
 for el in s.select('.meg-metrics, #agendar, #preguntas'):el.decompose()
 for sec in s.select('section.meg-extra'):
  if sec.find('h2') and '¿Te pasa alguna de estas?' in sec.find('h2').get_text():sec.decompose()
 for a in s.select('a[href="#agendar"]'):a['href']='/reservas?landing_path='+landing
 for sc in s.select('script[src="/qualification.js"], script[src="/native-form.js"]'):sc.decompose()
 p.write_text(str(s))

v=json.loads((out/'vercel.json').read_text())
v['redirects']=[x for x in v.get('redirects',[]) if x.get('source')!='/reservas']
if not v['redirects']:v.pop('redirects')
(out/'vercel.json').write_text(json.dumps(v))
print('Corta sin formulario; /reservas es una página aparte con el formulario.')

# SOL-261128-14 (Walter, 28-11-2026): en el celular tienen que verse el título (la promesa) y el video sin scrollear.
# Se saca la línea «Más de 400 empresas…» del inicio y se suben el bloque azul del video y el cartel rojo.
for route in ['finanzas','index']:
 p=out/(route+'.html');s=BeautifulSoup(p.read_text(),'html.parser')
 for el in s.select('.hero > p'):
  if 'Más de 400 empresas y pymes ya lo lograron' in el.get_text():el.decompose()
 s.head.append(BeautifulSoup('<style id="sol-261128-14">.hero{padding-bottom:20px!important}.hero h1{margin-bottom:0!important}.dark#video{padding-top:18px!important}.dark#video .alert{margin:0 0 12px!important;font-size:14px;padding:8px 18px}@media(max-width:640px){.hero{padding-top:84px!important;padding-bottom:14px!important}.hero h1{margin-top:16px!important}.dark#video{padding-top:14px!important}}</style>','html.parser'))
 p.write_text(str(s))
print('Landing corta: sin línea de 400 empresas, video y cartel más arriba.')

# SOL-261128-14 (Walter, 28-11-2026, corregido 22:53): el nombre «Matías Randazzo» de la barra superior lleva directo a la agenda (/reservas),
# igual que el botón AGENDAR UNA LLAMADA; ya no va a la landing larga (/metodo).
for route,landing in [('finanzas','/finanzas'),('index','/')]:
 p=out/(route+'.html');s=BeautifulSoup(p.read_text(),'html.parser')
 for a in s.select('.nav a.brand'):
  a['href']='/reservas?landing_path='+landing
  for k in ('target','rel'):a.attrs.pop(k,None)
 p.write_text(str(s))
p=out/'reservas.html';s=BeautifulSoup(p.read_text(),'html.parser')
for a in s.select('.nav a.brand'):
 a.name='span'
 for k in ('href','target','rel'):a.attrs.pop(k,None)
s.head.append(BeautifulSoup('<style>.nav .brand,.nav .brand:hover{text-decoration:none!important;cursor:default}</style>','html.parser'))
p.write_text(str(s))
print('Barra superior: el nombre lleva a /reservas.')

# SOL-261128-16 (Walter, 28-11-2026): en la landing larga (/metodo) los casos de éxito van SOLO con imagen, sin video,
# en modo tarjeta como la corta (foto, rubro, título, resultado y antes/después). Las 6 primeras tarjetas salen tal cual de /finanzas;
# las otras 6 se arman con los textos que ya tenía la larga (titular, rubro y antes/ahora de la maqueta), sin datos nuevos.
import re
fin=BeautifulSoup((out/'finanzas.html').read_text(),'html.parser')
p=out/'metodo.html';s=BeautifulSoup(p.read_text(),'html.parser')
sec=s.select_one('#casos')
if sec:
 fin_cards=fin.select('#casos .list > article.card')
 extra={ # nombre -> (rubro, título, resultado, antes, después)
  'Dueñas de pet shop':('Pet shop','5 locales y distribuidora','17 años sin entender una parte fundamental','17 años sin entender una parte fundamental del negocio.','Entienden sus números y deciden con datos.'),
  'Aníbal y Rosario':('Diseño de baños','Ara Designs','De “¿dónde está la plata?” a poner orden','“¿Dónde está la plata?”','Orden y control de cada peso.'),
  'Emiliano Light':('Capacitación automotriz','ITCA Banfield','“Hoy tengo una claridad espectacular”','Decidía sin ver los números.','“Hoy tengo una claridad espectacular.”'),
  'Candelaria':('Panadería','Panadería 748, San Miguel del Monte','De trabajar a ciegas a identificar sus productos más rentables','Trabajaba a ciegas.','Identificó sus productos más rentables.'),
  'Maxi Puyol':('Peluquería premium','28 años en el rubro','Creía que perdía plata y estaba ganando','Creía que perdía plata.','Descubrió que estaba ganando.'),
  'Mariela Martínez':('Transporte escolar y de empresas','Narbu SRL','De emprendedora a empresaria','Emprendedora tapada de operación.','Empresaria con números claros.'),
 }
 cards=[str(c) for c in fin_cards]
 have={c.select_one('.who').get_text(strip=True) for c in fin_cards}
 for old in sec.select('#rail article.cc'):
  nombre=old.select_one('.cwho').get_text(strip=True)
  if nombre in have or nombre not in extra:continue
  rub,tit,res,ant,des=extra[nombre]
  img=old.select_one('figure img:not(.clg)');lg=old.select_one('img.clg')
  cards.append('<article class="card"><div class="thumb wide"><img alt="%s" class="wimg" src="%s"/><span class="who">%s</span><img alt="%s" class="lgi" src="%s"/></div><div><span class="badge">%s</span><h3>%s</h3><div class="res">%s</div><div class="ba"><div class="a"><div class="k">Antes</div><p>%s</p></div><div class="d"><div class="k">Después</div><p>%s</p></div></div></div></article>'%(img['alt'],img['src'],nombre,lg['alt'],lg['src'],rub,tit,res,ant,des))
 wrap=sec.select_one('.wrap')
 wrap.select_one('h2.t').clear();wrap.select_one('h2.t').append(BeautifulSoup('Empresas que ya incrementaron su <em>rentabilidad</em>','html.parser'))
 wrap.select_one('p.lead').string='Dueños de pymes que ya profesionalizaron sus finanzas: cómo estaban antes y cómo están hoy.'
 for el in sec.select('#rail, .ctl, .hint'):el.decompose()
 sec.append(BeautifulSoup('<div class="list" id="casos-tarjetas">'+''.join(cards)+'</div>','html.parser'))
 # El carrusel y el modal de video ya no existen: se saca ese tramo del script y el modal.
 for el in s.select('#vm'):el.decompose()
 for sc in s.select('script'):
  t=sc.string or ''
  if "var rail=$('rail')" in t:
   a=t.index('// carrusel automático');b=t.index('// formulario que se despliega')
   sc.string=t[:a]+t[b:]
 for el in s.find_all(string='casos en video'):el.replace_with('testimonios de clientes')
 s.head.append(BeautifulSoup('''<style id="sol-261128-16">#casos .list{max-width:1100px;margin:30px auto 0;padding:0 16px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;align-items:start;color:var(--text)}
@media(max-width:860px){#casos .list{grid-template-columns:minmax(0,1fr)}}
#casos .card{background:var(--paper);border-radius:24px;padding:14px 14px 20px;display:grid;grid-template-columns:minmax(0,1fr);gap:16px;box-shadow:0 20px 50px rgba(29,45,107,.28);text-align:left}
#casos .card>div:last-child{padding:0 8px}
#casos .thumb.wide{position:relative;aspect-ratio:16/9;border-radius:16px;overflow:hidden;background:#0b1636}
#casos .thumb.wide .wimg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#casos .thumb.wide .who{position:absolute;left:12px;top:12px;z-index:2;background:rgba(29,45,107,.78);color:#fff;font-family:var(--f-display);font-weight:600;font-size:12px;padding:4px 12px;border-radius:999px}
#casos .thumb.wide .lgi{position:absolute;right:12px;bottom:12px;z-index:2;width:56px;height:56px;border-radius:50%;background:#fff;border:2px solid #fff;object-fit:cover}
#casos .badge{display:inline-block;background:var(--royal);color:#fff;font-family:var(--f-mono);font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;padding:3px 10px;border-radius:999px;margin:0 0 8px}
#casos .card h3{font-family:var(--f-display);font-weight:800;font-size:clamp(18px,2vw,22px);line-height:1.2;margin:0 0 4px;color:var(--ink)}
#casos .res{font-family:var(--f-display);font-weight:800;font-size:clamp(16px,1.8vw,19px);color:var(--royal);margin:0 0 12px}
#casos .ba{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin:0 0 8px}
@media(max-width:520px){#casos .ba{grid-template-columns:minmax(0,1fr)}}
#casos .ba .a,#casos .ba .d{border-radius:12px;padding:10px 12px;font-size:13.5px;color:#2a3550}
#casos .ba .a{background:#fff;border:1px solid #f0c9cd}
#casos .ba .d{background:#dbe7ff;border:1px solid #b6cdfb}
#casos .ba .k{font-family:var(--f-mono);font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;margin:0 0 3px;font-weight:700}
#casos .ba .a .k{color:var(--red)}#casos .ba .d .k{color:var(--royal)}
#casos .ba p{margin:0}
#casos .card>div>.by{display:none}
#casos h2.t em{font-style:normal}</style>''','html.parser'))
 p.write_text(str(s))
print('Landing larga: casos de éxito sólo con imagen, en tarjetas.')
