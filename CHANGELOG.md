# Historial de versiones

La versión actual se ve en el pie de la web y abajo del menú lateral del panel.
Se define en `js/data.js` (`APP_VERSION`) y en el `?v=` de los scripts y estilos de cada HTML.

## 2.6 · 29/11/2026
- Pantalla de entrada: «¿Olvidaste la contraseña?» envía un correo; el enlace vuelve al panel para elegir una contraseña nueva.

## 2.5 · 29/11/2026
- Crear contraseña: si el correo ya tiene cuenta, el panel lo avisa en lugar de decir que ha enviado un correo.

## 2.4 · 29/11/2026
- Pantalla de entrada: opción «¿Primera vez? Crear contraseña» para crear la cuenta desde el propio panel.

## 2.3 · 29/11/2026
- La web usa ahora el proyecto de Supabase «Nataliogc's Project» (el anterior ya no respondía).
- Tablas nuevas: `menus_config` (datos) y `menus_editors` (correos autorizados a guardar).
- El panel pide iniciar sesión. Solo los correos de `menus_editors` pueden guardar en la nube; la web pública solo lee.
- La versión se ve junto al nombre del panel.

## 2.2 · 29/11/2026
- Los navegadores cargan siempre los archivos de la versión actual (antes podían mezclar la página nueva con código antiguo guardado en caché).

## 2.1 · 29/11/2026
- Nuevo diseño del panel de administración, a juego con la carta impresa (verde y tipografía serif).
- Botones con iconos y acciones según la pestaña.
- "Generar carta" con vista previa de la portada y resumen de páginas.
- Si falla el guardado en la nube, se explica el motivo.
- Indicador de estado: todo guardado / cambios sin subir / sin conexión.
- Número de versión visible en la web y en el panel.

## 2.0 · 29/11/2026
- Corregido: el panel marcaba alérgenos que el plato no tenía (p. ej. el 14 activaba el 1 y el 4).
- Corregido: al editar un plato se perdían sus ingredientes.
- Corregido: el PDF del presupuesto salía vacío si no se pulsaba antes "Visualizar".
- Corregido: el cliente y la fecha no aparecían en el presupuesto.
- Corregido: la carta de presentación no cargaba los datos de la nube.
- Corregido: borrar menús, platos u hoteles no se guardaba.
- Corregido: el logo de un hotel nuevo se perdía.
- Corregido: en "Entrantes (Elige 4)" aparecían postres y segundos.
- Corregido: el reparto podía superar el número de comensales.
- Carta: los entrantes a elegir van en una página final con suplementos y alérgenos.
- Presupuesto: avisos de elecciones pendientes, precio por persona y leyenda de alérgenos.
- Panel: añadir, borrar y reordenar secciones; duplicar menús; tipo "Elegir uno".
- Panel: renombrar un plato lo actualiza en todos los menús.
- Panel: descargar y restaurar copia de seguridad.

## 1.x
- Versiones anteriores (hasta el commit del 20/05/2026).
