# Enlaces públicos multiempresa (Beta)

## Un solo repositorio y una sola aplicación
Todos los negocios comparten este repositorio, el motor del catálogo y el despliegue. No se crean carpetas ni repositorios por negocio.

El negocio se resuelve con el slug de `public.businesses`; cada tienda se resuelve con su propio slug y su `business_id`. La aplicación nunca debe consultar tiendas de otros negocios para construir la portada o el selector de catálogos.

## Formato de enlaces
En el dominio público compartido:

- Portada de un negocio: `https://<dominio-publico>/?negocio=<business-slug>`
- Catálogo de una tienda: `https://<dominio-publico>/catalogo/index.html?negocio=<business-slug>&tienda=<store-slug>`
- Producto dentro de una tienda: el mismo enlace de catálogo, añadiendo `&producto=<product-id>`.

Ejemplo:
`https://<dominio-publico>/?negocio=omnira-demo`
`https://<dominio-publico>/catalogo/index.html?negocio=omnira-demo&tienda=tienda-demo`

## Resolución
`js/public-business.js` llama a `resolve_public_business`, que devuelve solo el identificador y datos públicos mínimos del negocio activo. El RPC resuelve por slug o por dominio configurado.

- `businesses.slug` identifica el negocio.
- `stores.business_id` limita las tiendas de ese negocio.
- `stores.slug` identifica la tienda dentro del negocio.
- `homepage_settings.business_id` selecciona la portada de ese negocio.
- Los enlaces internos conservan `negocio`; el selector de tiendas y la ruta de WhatsApp también generan enlaces dentro del negocio.
- El carrito local se separa por `business_id`, evitando mezclar artículos entre negocios en el mismo navegador.

## Dominios propios
Para que un negocio tenga un dominio propio, se configura el hostname en `businesses.settings.public_domain` y se añade ese dominio al mismo proyecto de Cloudflare Pages. El RPC puede resolver el negocio por hostname y el generador de enlaces usa ese dominio.

El registro DNS y la asociación del dominio en Cloudflare Pages son pasos de infraestructura que deben completarse por cada dominio. No requieren un repositorio ni una aplicación nueva.

## Compatibilidad
Las URL antiguas sin `negocio` continúan resolviendo Concept By Lily. Los nuevos enlaces generados deben incluir siempre `negocio`, aunque se use un dominio propio.
