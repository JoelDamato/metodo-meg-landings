# MEG · Landings de Walter

Sitio público de Matías Randazzo. Repositorio de trabajo para Joel, Walter y Marucho17 / Scalito.

## Rutas
- `/` y `/finanzas`: corta, video destacado y métricas después del video.
- `/metodo`: larga con imágenes de casos.
- `/metodomeg`: larga V2 con casos en video y filtros por rubro.
- `/reservas`: formulario de la corta (maqueta de Walter, SOL-261125-16). Registra en GHL; el que no aplica no ve calendario y recibe WhatsApp (etiqueta `reservas-no-aplica-*` → workflow «Reservas · No aplica → WhatsApp»). El que aplica reserva por `/api/reserva`: aplica + (con capital) en `0urfSkacU8NLC2yIKjID`, el resto en `fpIAkMG5NoN61oFOHche` (env `MEG_RESERVAS_CALENDAR_PLUS`/`_RESTO` opcionales). Al confirmar redirige al instante (sin cartel de espera) a `/gracias-por-agendar/<rubro>` (SOL-261203-60); si la reserva va embebida en un iframe (`/metodo`, `/metodomeg`) se abre a pantalla completa (ventana superior). Las citas de esos dos calendarios entran a «Apertura V3» por disparadores de estado de cita = confirmada (las citas por API no emiten «cita reservada por el cliente»). Publicado 02-12-2026 con ok de Walter.
- `/reservas-bonificacion?contact_id={{contact.id}}` (Walter 22/12): clon de `/reservas` para la campaña «Bonificación Diciembre 2026», con script (`web/reservas-bonificacion.js`) y API (`/api/reserva-bonificacion`) propios; `/reservas` no cambia. Si el contacto ya está en GHL con todo cargado va directo al calendario; si le falta algo se le pide sólo eso; con una llamada futura se le avisa. Abrir el link no escribe en GHL. Al completar el formulario o agendar: etiqueta `bonificacion_diciembre_2026`, «Origen actual» = `Postulacion Meg - Bonificacion Diciembre 2026` y una nota en el contacto. Sin `contact_id` válido queda el formulario completo (con la misma etiqueta y origen).
- `/postulacion-clase/<clase>` (Walter 28/12, SOL-261228-22): link reutilizable para las clases; sirve la misma `/reservas` (formulario, calendario, gracias y circuito iguales). Sólo cambia lo que se guarda: «Origen actual» = `Postulacion Meg - Clase <clase>`, URL de atribución `/postulacion-clase/<clase>` y etiqueta `postulacion clase - <clase con espacios>`. Para otra clase se cambia sólo la última parte (minúsculas, números y guiones). Ej.: `/postulacion-clase/planificacion-2027`.
- `/reservas/<nombre>` (Walter 29/12, SOL-261229-36): cualquier nombre después de `/reservas/` (minúsculas, números y guiones; p. ej. `/reservas/pepito-juarez`) sirve la misma `/reservas` con todas las preguntas; «Origen actual» = `<nombre>` y URL de atribución `/reservas/<nombre>`. Sin nombre, `/reservas` queda igual.
- `/reservas/formulario-meta` (Walter 29/12, SOL-261229-36): versión corta para quien viene del formulario de Meta (enlace con `utm_source=meta&utm_medium=formulario&utm_campaign=postulacion_meg_formulario_meta&utm_content=prioridad`). La página (`reservas.js` de Walter, `DESDE_FORM`) pide modelo de negocio, inversión y WhatsApp, y manda `origen_form=meta`. El servidor busca el contacto por WhatsApp (con y sin el 9 de Argentina) con la etiqueta `formulario-meta`, reintenta unos segundos y, si no aparece, contesta `falta_contacto` y la página pide nombre y correo. Máximo 5 búsquedas cada 15 min por visitante (después contesta «no está»). Nunca devuelve los datos del contacto. No escribe sistema, Excel, facturación, urgencia ni decisor (entran por el formulario); para el calendario toma que tiene sistema y factura más de 10.000 USD, y el capital se evalúa como hoy. «Origen actual» = `Postulación MEG - Formulario META`.
- `/gracias-por-agendar/fabricante`, `/gracias-por-agendar/reventa`, `/gracias-por-agendar/gastronomia`, `/gracias-por-agendar/servicios`, `/gracias-por-agendar/general` (SOL-261203-06: antes `/gracias/<rubro>`, que ahora redirige): contenido por rubro según las maquetas de Walter del 03-12-2026. Publicado 03-12-2026 con ok de Walter. Aún no conectado al evento de reserva real.

## Desarrollo y publicación
Instalar `scripts/requirements.txt` en un entorno Python y ejecutar `python scripts/build-preview.py`. Los archivos estáticos se generan en `dist/`. Vercel está conectado a este repo: un push a `main` publica `dist/`. Para publicar manualmente, ejecutar Vercel desde la raíz del repo (Root Directory configurado en `dist`). Proyecto Vercel `meg-landings-wally` del equipo `joeldamatos-projects`.

Dominio previsto: `metodo.matirandazzook.com`. No modificar el dominio existente `meg.matirandazzook.com`.

## Configuración y pendientes
`config/site.json` centraliza los identificadores públicos. No guardar credenciales en este repo.

- Al conectar: reutilizar las preguntas/opciones reales de Mati, guardar la atribución por registro en GHL y comprobar reserva, asignación, avisos y redirección por rubro con un contacto de prueba autorizado.
- `attribution.js` conserva UTM y click IDs durante la navegación de la sesión (30 min). Una nueva campaña reemplaza el conjunto anterior completo. **No equivale aún a persistencia en GHL ni a histórico servidor.**
- VSL actual reproducible en la página desde el YouTube entregado. Falta identificar el player Vturb de ese VSL; los testimonios Vturb están configurados desde la maqueta V4. Verificar que Vturb permita el dominio nuevo cuando se conecte.
- Walter todavía debe pasar las imágenes definitivas de los casos; se usan las existentes.
- El elemento visual de Instagram queda pendiente de recibir la captura/diseño definido con Nahue. No agregar un enlace clickeable.
- Las páginas de gracias preparadas contienen testimonios por rubro. Falta contrastar con el contenido definitivo de la página actual y conectar después de reserva confirmada.
- ManyChat es un trabajo separado: origen disponible, alta temprana en GHL y recursos por intención. No modificar automatizaciones desde este repo.

## DNS solicitado por Vercel
CNAME `metodo` → `e74e3a60385436fb.vercel-dns-017.com.`
TXT `_vercel` → `vc-domain-verify=metodo.matirandazzook.com,14593c7a4ae4e6f02d2d`
Conservar los demás registros existentes. Verificar dominio y HTTPS después de propagación.

### Redirección por rubro preparada (20/11)
`web/thank-you-routing.js` mapea las opciones exactas del formulario. `form-routing.js` actualiza un campo oculto `thank_you_path` al elegir rubro. No redirige al completar datos ni al usar la agenda simulada. Al conectar la agenda real, el backend debe validar la cita y el rubro; recién entonces el adaptador podrá habilitar `MEG_BOOKING_ENABLED` y llamar `MEGRedirectAfterBooking` con confirmación e ID de cita. Esta marca del navegador no es una validación de seguridad: la confirmación debe venir del servidor. Los rubros desconocidos no se adjudican por defecto. Pruebas: `node --test test/thank-you-routing.test.cjs`.

Miniaturas de los 30 testimonios obtenidas de los players Vturb correspondientes y verificadas; URLs en `config/video-thumbnails.json`. No son imágenes genéricas.

### Pixel de Meta y regla de aplica (SOL-261124-24, 24/11)
- Regla de aplica (Walter, 24/11): **no aplica** si lleva las finanzas en cuaderno / nada sistematizado, si factura menos de 10.000 USD/mes, o si usa solamente Excel y responde que **no** tiene los datos cargados. Todo lo demás aplica y ve el calendario. El capital no filtra. `web/qualification.js` (copia en `server/qualification.cjs`).
- `scripts/pixel-release.py` (lo corre `connect-release.py` al final) pone el Pixel `871683891257529` en el `<head>` de todas las páginas de `dist/`. PageView sólo si la página no está dentro de un iframe.
- `/reservas` (nueva, SOL-261125-16): `reservas.js` dispara `LlamadaAgendada` y, si es «aplica +», `Schedule` cuando `/api/reserva` confirma la cita creada (mismo `eventID` `llamada_<id>` / `schedule_<id>`; si ya estaba reservada se repite el id y Meta no la cuenta dos veces).
- En `/metodo`, `/metodomeg`, `/costos` y `/rentabilidad`, `LlamadaAgendada` (custom) y `Schedule` (estándar) los dispara `native-form.js` recién cuando `/api/booking-status` confirma una cita real en el calendario `lPdipJGxlyfyyZFPH7wq`, con `eventID` `llamada_<id de cita>` / `schedule_<id de cita>`. `Schedule` sólo si el lead es «aplica +» (aplica y tiene capital para invertir), calculado en el servidor y firmado en el recibo.
- Pruebas: `node --test test/*.cjs`. Para probar el pixel en el navegador hay que usar Chrome con ventana (Meta descarta el tráfico de navegadores headless).
