"""Clase en vivo 2027 (SOL-261223-19, pedido de Walter del 23-12-2026).

Toma las maquetas aprobadas de maquetas/clase-2027/ y las publica en dist/:
  /clases/planificacion2027          <- Clase_2027_registro.html  (archivo dist/clase-2027.html)
  /clases/planificacion2027/gracias  <- Clase_2027_gracias.html   (archivo dist/clase-2027-gracias.html)
  Las rutas las pidió Walter el 23-12 18:54; se sirven con rewrites en dist/vercel.json.
  /clase_2027/  video guía, portadas y logos (rutas absolutas, andan con o sin barra final).
El píxel ya viene en cada maqueta (con eventos propios y coincidencia avanzada): se marca con
id="meg-meta-pixel" para que pixel-release.py no lo duplique. Clarity/OG los pone cabecera.py.
Idempotente. Uso: python3 scripts/clase-2027-release.py && python3 scripts/cabecera.py
"""
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "maquetas/clase-2027"
OUT = ROOT / "dist"
# Los archivos (ty_guia.mp4, portadas, logos) viven versionados en dist/clase_2027/.
assert (OUT / "clase_2027/ty_guia.mp4").exists(), "falta dist/clase_2027/"
WEBHOOK = "https://services.leadconnectorhq.com/hooks/WU2z8kl23Dr3IyBW1hv5/webhook-trigger/Pwf8qMDVGt3CVGbgKIbk"
MARCA = '<!-- id="meg-meta-pixel": el píxel lo inicia el script de la página -->'
for src, dst in [("Clase_2027_registro.html", "clase-2027.html"), ("Clase_2027_gracias.html", "clase-2027-gracias.html")]:
    s = (SRC / src).read_text()
    s = s.replace('"clase_2027/', '"/clase_2027/')
    s = s.replace('THANKS_URL: "Clase_2027_gracias.html"', 'THANKS_URL: "/clases/planificacion2027/gracias"')
    # Webhook entrante del flujo de GHL «Clase 2027 | Registro, reparto a setters y Discord» (a4e8340a, MODO REAL).
    s = s.replace('WEBHOOK_URL: ""', 'WEBHOOK_URL: "' + WEBHOOK + '"')
    s = s.replace('WEBHOOK_COMUNIDAD_URL: ""', 'WEBHOOK_COMUNIDAD_URL: "' + WEBHOOK + '"')
    # v0_mati.mp4 es sólo para ver la maqueta en la compu: en el sitio va VTurb y el archivo no se sube.
    s = s.replace(' src="/clase_2027/v0_mati.mp4"', '')
    if MARCA not in s:
        s = s.replace("<head>", "<head>" + MARCA, 1)
    (OUT / dst).write_text(s)
    print(dst, "ok")
