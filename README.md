# MiFit

PWA personal para registrar peso, estatura y entrenamientos. Los datos se guardan solo en el teléfono (IndexedDB).

## Diseño
Estilo basado en el perfil "Fitness/Gym App" de [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill): fondo oscuro, naranja `#F97316`, verde `#22C55E` y tipografías Barlow / Barlow Condensed (licencia OFL), incluidas para que funcionen sin internet. Los colores están en `:root` dentro de `styles.css`.

## Funciones
- Peso diario con gráfico, IMC y peso meta.
- Entrenos con ejercicios; **Repetir** copia el último de cada tipo.
- Progreso y récord por ejercicio (carga máxima por día). Usa siempre el mismo nombre.
- Editar y borrar registros.
- **Modo entrenamiento:** marca serie por serie, con descanso configurable (90 s por defecto), sonido y pantalla encendida si el iPhone lo permite. La sesión se conserva si la app se cierra.
- **N.º de máquina:** al escribirlo se carga el ejercicio y lo que hiciste la última vez en ella. Récords y progreso se separan por máquina.
- "La última vez" sugiere subir 2.5 kg o 5 lb si completaste series y repeticiones (`SUBIDA` en `sesion.js`).
- **Kilos o libras:** por ejercicio; el peso corporal se elige en Perfil. Cambiar la unidad de un ejercicio no convierte los números.
- Aviso de récord y calendario mensual.
- Meta de días por semana.
- Aviso si pasan 14 días sin exportar el respaldo JSON (el CSV no cuenta).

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
