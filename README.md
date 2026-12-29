# MiFit

PWA personal para registrar peso, estatura y entrenamientos. Los datos se guardan solo en el teléfono (IndexedDB).

## Publicar en GitHub Pages
1. Crea un repositorio (con cuenta gratuita debe ser público) y sube estos archivos a la raíz.
2. Settings → Pages → Source: "Deploy from a branch" → rama `main`, carpeta `/ (root)`.
3. La dirección queda como `https://TU_USUARIO.github.io/NOMBRE_REPO/`.

El repositorio solo contiene el código, no tus datos.

## Instalar en iPhone
1. Abre la dirección en Safari.
2. Compartir → "Agregar a inicio".
3. Usa siempre el ícono. Registra tus datos ahí y no en la pestaña de Safari, porque el almacenamiento es separado.

## Respaldo
Perfil → "Exportar respaldo (JSON)" y guárdalo en Archivos o iCloud Drive. Hazlo cada cierto tiempo: si borras la app o los datos del sitio, se pierde todo.

## Actualizar
Después de cambiar un archivo, sube la versión en `sw.js` (`mifit-v1` → `mifit-v2`), publica, y cierra y vuelve a abrir la app (a veces dos veces).

## Probar en la Mac
    python3 -m http.server 8000
Abre http://localhost:8000
