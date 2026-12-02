# Tarjeta digital — Nadim Reséndiz · Consultoría Gimex

Tarjeta de presentación digital (página estática, sin backend) con botón de guardar contacto (.vcf), pase tipo Wallet con código QR, modo claro/oscuro e instalación en pantalla de inicio.

## Publicar en GitHub Pages

1. Crea un repositorio y sube **todo el contenido de esta carpeta** (incluido `styles.css`, que ya viene compilado).
2. En el repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)`**.
3. Tu URL quedará como `https://TU-USUARIO.github.io/NOMBRE-REPO/`.
4. **Reemplaza el marcador de la URL** (la usan la vista previa de WhatsApp/LinkedIn y el QR de enlace):

   ```bash
   sed -i 's#https://USUARIO.github.io/REPO/#https://TU-USUARIO.github.io/NOMBRE-REPO/#g' index.html
   git commit -am "URL final" && git push
   ```

   (En macOS usa `sed -i ''`.) Si usas dominio propio, pon esa URL en su lugar.

> Tras compartir por primera vez, WhatsApp/LinkedIn guardan la vista previa en caché. Si cambias la imagen, fuerza la actualización con el [depurador de Facebook](https://developers.facebook.com/tools/debug/) o el [Post Inspector de LinkedIn](https://www.linkedin.com/post-inspector/).

## Cómo editar

| Qué cambiar | Dónde |
|---|---|
| Teléfono, correo, sitio web, redes, WhatsApp | Los `href` de `index.html` (el vCard y el QR los leen de ahí) |
| Nombre, cargo, empresa en el vCard | Objeto `PROFILE` al inicio de `app.js` |
| Textos visibles, bio, etiquetas | `index.html` |
| Foto | Reemplaza `assets/nadim.png` (cuadrada, ≥ 400 px) |
| Logo | `assets/logo-light.svg` y `assets/logo-dark.svg` (misma silueta, distinto color de texto) |
| Colores | `tailwind.config.js` |

Si cambias clases de Tailwind o estilos, recompila el CSS:

```bash
npm install
npm run build      # genera styles.css
npm test           # pruebas del generador QR
```

## Estructura

```
index.html              Página
styles.css              CSS compilado (Tailwind) — se sube al repo
app.js                  Lógica: vCard, QR, modal, tema, compartir
qr.js                   Generador QR (ISO 18004, nivel L, versiones 1–15)
theme-init.js           Aplica el tema antes del primer pintado
manifest.webmanifest    Instalación en pantalla de inicio
assets/                 Logo, foto, íconos, imagen para compartir
src/input.css           Fuente del CSS personalizado
tests/qr.test.js        Pruebas
```

## Notas de diseño

- **QR de contacto compacto**: lleva solo nombre, empresa, teléfono y correo, en ASCII (sin acentos), para que tenga pocos módulos y se escanee rápido desde la pantalla. El archivo `.vcf` descargado sí incluye acentos, cargo y redes.
- **Seguridad**: sin dependencias externas en ejecución salvo Google Fonts; incluye `Content-Security-Policy` por `<meta>`. Si agregas scripts o servicios nuevos, ajusta esa política en `index.html`.
- **Accesibilidad**: modal con foco atrapado y cierre con Escape, contraste AA en textos, respeto de `prefers-reduced-motion` y de `prefers-color-scheme`.

## Pendiente de confirmar por el cliente

- LinkedIn apunta a la página de **empresa**; si prefieres el perfil personal, cambia `link-linkedin`.
- Los usuarios de redes (`GrupoGimex`, `grupo_gimex`) y la leyenda "Distribuidor Autorizado Aspel" deben verificarse.
- "Agendar Diagnóstico de IA" abre WhatsApp; cambia `link-diagnostico` si agregas un calendario.
