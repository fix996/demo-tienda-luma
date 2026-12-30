# Luma · Tienda y punto de venta

Demo ficticia de indumentaria de Mi Negocio Web. La tienda se abre en la raíz y el sistema de gestión en `pos/`. Los dos usan el mismo catálogo de 16 prendas y accesorios de ejemplo. Probá el recorrido en una sola computadora y un mismo perfil de navegador con dos pestañas.

## Probar

Desde la carpeta dist, ejecutá `python -m http.server 8768 --bind 127.0.0.1` y abrí `http://127.0.0.1:8768/`. Para validar la integración usá HTTP o el enlace de GitHub Pages. Los archivos abiertos directamente en el explorador pueden tener almacenamiento aislado.

1. Abrí el POS desde la franja superior. En Inventario elegí Nuevo producto, subí una foto de ejemplo y asigná precio, costo, color, talle y cantidad. Guardá y comprobá la ficha y su precio en la colección.
2. Agregá la última unidad de un talle al bolso simulado. Vendé esa unidad en el POS. El talle se agota y el bolso se ajusta. Al anular la venta, la unidad vuelve al stock.
3. Abrí la prenda en Inventario para cambiar o quitar la imagen. Eliminar producto lo retira del catálogo activo y de la tienda. Eliminados permite recuperarlo. El historial conserva el precio y el costo de cada venta.
4. En Análisis, compará ventas y ganancia de la semana. En Caja registrá el efectivo contado. En Deudas se simulan ventas a cuenta y abonos con alias ficticios.
5. Probá `node scripts/check.mjs` desde la raíz del repositorio.

## Límites de la demo

Cada visitante tiene una copia local de los datos de muestra. Las fotos y operaciones se guardan en localStorage, dentro del navegador. El bolso solo simula una selección en su pestaña. Todos los importes, opiniones, prendas y cuentas son ilustrativos. Los cobros son simulados y los comprobantes carecen de validez fiscal. Para operar con clientes se requieren acceso privado, persistencia centralizada y controles en servidor.

## Archivos

- dist/index.html, styles.css y app.js conservan la presentación del comercio, las fichas con ampliación, los filtros y el bolso. products.js arma el catálogo visible.
- dist/pos/catalog.js define los productos de ejemplo y sus fotos. Las imágenes WebP en dist/pos/assets son ejemplos generados para esta demo. El logo y las ilustraciones son ficticios. Las licencias de Lucide y Geist se incluyen junto a los recursos del POS.
- GitHub Pages publica la carpeta dist en la raíz de la rama gh-pages.
