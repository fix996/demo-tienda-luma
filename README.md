# Luma · Tienda y punto de venta

Demo ficticia de indumentaria de Mi Negocio Web. La tienda se abre en la raíz y el sistema de gestión en el mismo documento. Los dos usan el mismo catálogo de 19 prendas y accesorios de ejemplo. Probá el recorrido en una sola computadora y un mismo perfil de navegador en una pestaña.

## Presentación

Abrí [Luma](https://fix996.github.io/demo-tienda-luma/) y cambiá de vista en la cabecera. Tienda web apunta a `#tienda` y Panel POS a `#pos`. Las rutas directas `#inventario`, `#ventas`, `#caja`, `#deudas` y `#analisis` se pueden compartir. Los enlaces antiguos de /pos/ redirigen a la nueva pantalla dentro del sitio.

1. En Tienda web, sumá una Remera Oversize lila, talle L, al carrito. En el catálogo inicial queda una.
2. Entrá a Panel POS, elegí la misma variante y cobrá en efectivo. Volvé a Tienda web. El talle ahora aparece agotado y se ajusta el carrito. En Ventas podés anular el comprobante de hoy con la caja abierta para recuperar la unidad.
3. En Ofertas, cambiá de prenda con las miniaturas y abrí la ficha. El precio final incluye la oferta definida en Inventario. El descuento adicional de caja se aplica al precio final. Las ventas guardan el importe cobrado en su momento.
4. Modificá el precio, la foto o el stock desde Inventario y comprobá el resultado en Tienda web. Eliminar producto conserva el historial y permite recuperar la prenda en Eliminados.
4. En Análisis compará el costo y la ganancia de la semana. En Caja registrá el efectivo contado. En Deudas simulá ventas a cuenta y abonos con alias ficticios.

## Probar la demo

También se puede abrir `dist/index.html` directamente. Para servirla por HTTP, ejecutá `python -m http.server 8768 --bind 127.0.0.1` en dist y abrí `http://127.0.0.1:8768/`. Corré `node scripts/check.mjs` desde la raíz del repositorio para revisar el catálogo y las rutas.

## Límites de la demo

Cada visitante tiene una copia local de los datos de muestra. Las fotos y operaciones se guardan en localStorage, dentro del navegador. El carrito solo simula una selección en su pestaña. Todos los importes, opiniones, prendas y cuentas son ilustrativos. Los cobros son simulados y los comprobantes carecen de validez fiscal. Para operar con clientes se requieren acceso privado, persistencia centralizada y controles en servidor.

## Archivos

- dist/index.html, styles.css y app.js conservan la presentación del comercio, las fichas con fotos en uso y por color, los filtros y el carrito. products.js arma el catálogo visible.
- dist/pos/catalog.js define los productos de ejemplo y sus fotos. Las imágenes WebP en dist/pos/assets son ejemplos generados para esta demo. El logo y las ilustraciones son ficticios. Las licencias de Lucide y Geist se incluyen junto a los recursos del POS.
- GitHub Pages publica la carpeta dist en la raíz de la rama gh-pages.
