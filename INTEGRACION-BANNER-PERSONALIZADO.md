# Banners de catálogo en staging

El catálogo beta lee la configuración de portada desde Supabase. La tienda guarda sus opciones en `store_settings.settings`.

- Cuando `banner_enabled` es verdadero y `banner_path` apunta a una imagen del bucket `product-images`, el catálogo la muestra en el encabezado.
- Si no hay una imagen activa, el encabezado usa los colores configurados para la tienda.
- Las opciones de fondo de página se configuran por separado mediante `background_enabled`, `background_path` y `background_overlay`.
- El catálogo no usa imágenes PNG locales como fallback. Los antiguos banners locales se retiraron porque no tenían referencias en las páginas ni en la configuración de staging.
- No se requiere una migración SQL para cambiar una imagen ya guardada en el bucket.

Para probar, guarda el banner desde Omnira Admin beta y vuelve a cargar la página pública de esa tienda. Prueba también el estado sin banner para confirmar el encabezado con colores de marca.
