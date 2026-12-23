"""Favicon, vista previa al compartir (Open Graph) y Microsoft Clarity en dist/*.html.

SOL-261202-64 (Jota, 02-12-2026). Idempotente: se puede correr las veces que
haga falta; reemplaza el bloque marcado <!--cabecera--> ... <!--/cabecera-->.
No toca el pixel de Meta ni nada fuera de ese bloque.

Clarity se activa sólo si config/site.json tiene "clarityProjectId".
Uso: python3 scripts/cabecera.py
"""
import html, json, os, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
CFG = json.loads((ROOT / "config/site.json").read_text())
# MEG_BASE permite armar una copia de prueba con las portadas de su propio dominio.
BASE = os.environ.get("MEG_BASE") or "https://" + CFG["domain"]
CLARITY = (CFG.get("clarityProjectId") or "").strip()

# página -> (og:title, og:description, portada)
OG = {
    "finanzas": ("Profesionalizá las finanzas de tu empresa y hacela entre un 5 y un 15% más rentable",
                 "Para dueños de empresas y pymes. Método Acelerador de Ganancias de Matías Randazzo.", "finanzas"),
    "metodo": ("El método con el que +500 pymes lograron ser entre un 5 y un 15% más rentables",
               "Para dueños de empresas y pymes. Método Acelerador de Ganancias de Matías Randazzo.", "metodo"),
    "costos": ("Conocé tus costos reales y dejá de perder margen sin verlo",
               "Identificá qué productos y gastos se llevan tu rentabilidad para decidir con información.", "costos"),
    "rentabilidad": ("Encontrá oportunidades para mejorar la rentabilidad sin vender más",
                     "Revisá tus precios, costos y márgenes con el Método Acelerador de Ganancias.", "rentabilidad"),
    "reservas": ("Agendá tu llamada de diagnóstico",
                 "Elegí día y horario para tu llamada con el equipo de Matías Randazzo.", "reservas"),
    "clase-2027": ("Clase en vivo y gratis: profesionalizá las finanzas de tu empresa para el 2027",
              "Lunes 28/12, 19 hs (ARG). Planificación económica financiera 2027 con Matías Randazzo.", "finanzas"),
    "clase-2027-gracias": ("Te falta un paso: entrá a la comunidad",
                "Clase en vivo: planificación económica financiera 2027 con Matías Randazzo.", "finanzas"),
}
OG["index"] = OG["finanzas"]
OG["reservas-bonificacion"] = OG["reservas"]
OG["metodomeg"] = OG["metodo"]
RUTA = {"index": "/", "gracias-general": "/gracias/general",
        "clase-2027": "/clases/planificacion2027", "clase-2027-gracias": "/clases/planificacion2027/gracias"}

def bloque(pagina: str, titulo_html: str) -> str:
    t, d, img = OG.get(pagina, (titulo_html, "Método Acelerador de Ganancias de Matías Randazzo.", "metodo"))
    url = BASE + RUTA.get(pagina, "/" + pagina.replace("gracias-", "gracias/"))
    e = lambda s: html.escape(s, quote=True)
    tags = [
        '<link rel="icon" href="/favicon.ico" sizes="any">',
        '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">',
        '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
        '<meta name="theme-color" content="#1d2d6b">',
        f'<meta name="description" content="{e(d)}">',
        '<meta property="og:type" content="website">',
        '<meta property="og:locale" content="es_AR">',
        '<meta property="og:site_name" content="Matías Randazzo">',
        f'<meta property="og:title" content="{e(t)}">',
        f'<meta property="og:description" content="{e(d)}">',
        f'<meta property="og:url" content="{url}">',
        f'<meta property="og:image" content="{BASE}/assets/og/{img}.jpg">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        f'<meta property="og:image:alt" content="{e(t)}">',
        '<meta name="twitter:card" content="summary_large_image">',
    ]
    if re.fullmatch(r"[a-z0-9]{6,20}", CLARITY):
        tags.append(
            '<script>(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};'
            't=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;'
            'y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);'
            f'}})(window,document,"clarity","script","{CLARITY}");</script>')
    return "<!--cabecera-->" + "".join(tags) + "<!--/cabecera-->"

for f in sorted(DIST.glob("*.html")):
    s = f.read_text()
    s = re.sub(r"<!--cabecera-->.*?<!--/cabecera-->", "", s, flags=re.S)
    titulo = (re.search(r"<title>([^<]*)</title>", s) or [None, "Matías Randazzo"])[1]
    b = bloque(f.stem, html.unescape(titulo))
    if re.search(r'<meta\s+name="description"', s):  # la descripción propia manda
        b = re.sub(r'<meta name="description"[^>]*>', "", b)
    s = re.sub(r"</title>", "</title>" + b, s, count=1) if "</title>" in s else s.replace("</head>", b + "</head>", 1)
    f.write_text(s)
    print(f.name, "ok", "(con Clarity)" if CLARITY else "(sin Clarity: falta clarityProjectId)")
