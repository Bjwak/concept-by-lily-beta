# Configuración visual y funcional de catálogos

Los ajustes se almacenan por tienda en `public.store_settings.settings`. La personalización visual utiliza tokens CSS semánticos para que los elementos del catálogo público compartan la paleta de cada tienda.

## Tema visual

- `theme_preset`: combinación predefinida seleccionada (`rose`, `sage`, `ocean`, `cocoa`, `midnight` o `custom`).
- `font_family`: tipografía (`modern`, `elegant` o `classic`).
- `accent_color`, `accent_dark_color`, `accent_soft_color`: color principal, contraste y selección.
- `page_color`: fondo general.
- `text_color`, `muted_color`: texto principal y secundario.
- `surface_color`, `border_color`: tarjetas, paneles, campos y separadores.
- `header_color`, `header_text_color`: encabezado y navegación.
- `button_text_color`: texto de botones principales.

Las propiedades antiguas `accent_color` y `page_color` se mantienen compatibles. Si una tienda no tiene los nuevos campos, el catálogo utiliza valores derivados de su color principal y conserva el resto de sus ajustes. Los temas no requieren columnas ni migraciones SQL: se guardan dentro del JSON `settings`.

## Otros ajustes consumidos

- `brand_name`: nombre comercial de la tienda.
- `whatsapp_number`, `instagram_url`, `facebook_url`: datos de contacto.
- `show_prices`, `show_stock`, `show_out_of_stock`, `show_descriptions`: presentación de productos.
- `show_store_switcher`, `show_product_search`, `show_category_filters`, `show_product_count`, `show_products`, `show_cart`, `show_order_tracking`, `show_footer`, `show_whatsapp_contact`: visibilidad de secciones.
- `currency_code`: moneda de presentación y proforma.
- `banner_path`, `banner_enabled`: imagen superior del catálogo.
- `background_path`, `background_enabled`, `background_overlay`: fondo e intensidad de capa para legibilidad.
- `category_order_mode`, `category_order`: orden de categorías.

Los catálogos consultan `public.store_settings` por el `store_id` resuelto dentro del negocio activo. Los ajustes de una tienda no deben aplicarse a otra tienda ni a otro negocio.


## Experiencia independiente de menú

La experiencia pública de cada tienda se selecciona en `store_settings.settings.presentation_mode`:

- `catalog`: conserva el catálogo tradicional y sus ajustes históricos en las propiedades raíz de `settings`.
- `menu`: publica la experiencia de menú independiente en `menu/index.html`.

La configuración de menú se guarda en `store_settings.settings.menu`. Sus propiedades no reemplazan ni modifican las propiedades raíz del catálogo. Cambiar `presentation_mode` solo selecciona cuál experiencia se publica; no copia ajustes de una a otra.

Opciones iniciales de `menu`:

- `title`, `subtitle`, `eyebrow`, `note`: textos de presentación.
- `show_prices`, `show_descriptions`, `show_photos`, `show_unavailable`: información visible de los platillos.
- `show_search`, `show_categories`, `show_contact`, `show_footer`: componentes propios del menú.
- `theme`: paleta y tipografía independientes.

La experiencia de menú no muestra navegación entre tiendas, carrito, checkout, proformas ni consulta de pedidos. Cada platillo abre una galería de sus fotografías activas, cuando existen.

La plantilla de página de inicio del negocio (`homepage_settings.settings.page_template`) no determina el modo del catálogo. La decisión se toma por tienda mediante `presentation_mode`.
