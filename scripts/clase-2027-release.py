"""Clase en vivo 2027 (SOL-261223-19, pedido de Walter del 23-12-2026).

Toma las maquetas aprobadas de maquetas/clase-2027/ y las publica en dist/:
  /clase    <- Clase_2027_registro.html
  /gracias  <- Clase_2027_gracias.html
  /clase_2027/  video guía, portadas y logos (rutas absolutas, así /clase y /clase/ andan igual).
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
MARCA = '<!-- id="meg-meta-pixel": el píxel lo inicia el script de la página -->'
for src, dst in [("Clase_2027_registro.html", "clase.html"), ("Clase_2027_gracias.html", "gracias.html")]:
    s = (SRC / src).read_text()
    s = s.replace('"clase_2027/', '"/clase_2027/')
    s = s.replace('THANKS_URL: "Clase_2027_gracias.html"', 'THANKS_URL: "/gracias"')
    # v0_mati.mp4 es sólo para ver la maqueta en la compu: en el sitio va VTurb y el archivo no se sube.
    s = s.replace(' src="/clase_2027/v0_mati.mp4"', '')
    if MARCA not in s:
        s = s.replace("<head>", "<head>" + MARCA, 1)
    (OUT / dst).write_text(s)
    print(dst, "ok")
