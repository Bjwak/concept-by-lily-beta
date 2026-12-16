# Sincronización de plantillas de portada

El módulo `js/homepage-static-templates.js` debe permanecer en ambos repositorios:

- En `concept-by-lily-admin-beta`, genera la vista previa que usan los administradores.
- En `concept-by-lily-beta`, renderiza la portada pública.

Los archivos deben conservar exactamente el mismo contenido. No importes el archivo privado de Admin desde el sitio público: eso requeriría credenciales o acoplaría la compilación y el despliegue públicos al repositorio privado.

## Procedimiento para cambiarlo

1. Edita la plantilla una sola vez y copia el contenido exacto al otro repositorio.
2. Actualiza los dos archivos en `main` dentro de la misma ventana de cambio.
3. Compara el SHA de blob que GitHub muestra para ambos archivos. Deben coincidir.
4. Ejecuta los chequeos de sintaxis de ambos repositorios y verifica una vista previa en Admin y una portada pública de Staging con cada plantilla aprobada.
5. Registra en el commit de cada repositorio que la pareja quedó sincronizada.

El SHA idéntico verificado al documentar esta pauta es `5bd631d4cb16280ec3f34d89ee07b88580cf47ed`. Cuando cambie el contenido, ese SHA debe cambiar de forma idéntica en ambos repositorios.

## Reglas de compatibilidad

- Mantén nombres de plantilla y funciones exportadas compatibles con `inicio.js` y el previsualizador Admin.
- Si una plantilla requiere nuevos datos, modifica primero los dos consumidores y sus valores de respaldo; no asumas que el editor público y la vista previa cargan el mismo conjunto de datos.
- No introduzcas dependencias entre repositorios ni secretos en el código del navegador.
