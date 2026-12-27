# Talento Local

Plataforma de empleo hiperlocal con Auditor ATS integrado. Esta es la versión web (Angular 20), con Supabase para cuentas, datos, archivos y tiempo real.

## Qué incluye

- **Candidato:** registro en 2 fases, búsqueda por ciudad, área y modalidad, postulación con preguntas filtro, seguimiento por etapas (Enviado → CV visto → En revisión → Entrevista → Finalizado), chat y alertas.
- **Auditor ATS:** lee PDF o DOCX en el navegador y puntúa con reglas fijas (8 criterios, 90 puntos). Con menos de 60 ofrece optimizar el CV por WhatsApp con Curriculum Digitales Ve.
- **Empresa:** publica vacantes, ordena a los postulantes por puntaje ATS, cambia su estado con un clic, chat, feedback y búsqueda activa (Plan Corporativo).
- **Planes y pagos:** gratis / Pro y Emprendedor / Pyme / Corporativo, Pago Móvil en Bs a tasa BCV y un panel de admin para aprobar pagos.

## Supabase

1. Crear un proyecto en Supabase y correr `supabase/schema.sql` completo en el SQL Editor. El archivo se puede volver a correr sin romper nada. Crea las tablas, las reglas de acceso (RLS), los triggers con las reglas de negocio, el bucket privado `cvs` y 12 vacantes de ejemplo.
2. En Authentication → Sign In / Providers, apagar "Confirm email" si se quiere entrar sin confirmar el correo.
3. Poner la URL del proyecto y la clave publicable en `supabaseUrl` y `supabaseKey` de `src/app/core/config.ts`. La clave publicable es pública por diseño. Nunca poner la clave secreta en el frontend.

Quien se registre con el correo de admin definido en el trigger `handle_new_user` queda como administrador y puede aprobar pagos.

## Configuración

Los datos de Pago Móvil y el WhatsApp los edita el admin en su panel ("Datos de cobro", tabla `settings`). La tasa BCV se actualiza sola: un cron de la base la lee cada hora de [dolarapi.com](https://ve.dolarapi.com) (`refresh_tasa_bcv` en `schema.sql`). Si la API falla, queda la última tasa guardada y el admin puede corregirla a mano. Los de `src/app/core/config.ts` son solo los iniciales.

### Recuperar contraseña

En Supabase → Authentication → URL Configuration, agregar `https://empleatedigital.com/restablecer` (y `http://localhost:4200/restablecer` para desarrollo) a Redirect URLs. El correo trae un enlace que abre esa página para elegir una contraseña nueva.

### Verificación de humano (Cloudflare Turnstile)

1. Crear un widget en Cloudflare → Turnstile para `empleatedigital.com` (y `localhost`).
2. Poner la site key en `turnstileSiteKey` de `config.ts`.
3. En Supabase → Authentication → Attack Protection, activar CAPTCHA con Turnstile y pegar la secret key.

Sin site key, la app no muestra la verificación. Hacer los pasos 2 y 3 juntos: con solo uno, el login falla.

### App instalable (PWA)

`public/sw.js` guarda los archivos de la app (no los datos) para que abra sin conexión con la última versión vista. El botón "Descargar app" (`shared/install.ts`) está en la portada, el menú del celular y el pie de página; en iPhone muestra los pasos.

### Avisos push (app instalable)

La web se instala como app (manifest + `public/sw.js`). Cada aviso de la tabla `notifications` (vacantes de la zona y el perfil, cambios de estado, mensajes) sale como push a los dispositivos que lo activaron en su panel.

1. Correr `supabase/schema.sql`. Crea `push_subscriptions`, el secreto `push_secret` en Vault, el trigger y el cron que cada 10 min manda las alertas con demora.
2. Crear la Edge Function `send-push` con el código de `supabase/functions/send-push/index.ts`, con **Verify JWT apagado**.

No hay claves que copiar: la función genera sus claves VAPID la primera vez (tabla `push_keys`) y la app le pide la pública.

## Desarrollo

```bash
npm install
npm start          # http://localhost:4200
npm run build
```

## Pruebas

- **Unitarias** (auditor ATS, helpers, límites de planes): `npm run test:ci`. Corre en Chrome headless; si Chrome no está instalado, apuntar `CHROME_BIN` a un Chromium.
- **Base de datos** (reglas de acceso, triggers, límites de plan, pagos, moderación): pegar `supabase/tests/flows.sql` en el SQL Editor. Crea usuarios de prueba sin contraseña, simula a cada uno con su JWT y al final los borra. Devuelve una fila con el resultado de cada paso.

## Precios y límites

Están en la tabla `plans` de Supabase. Desde ahí los leen tanto la base como la app. Para cambiar un precio o un límite, se edita esa tabla. Los valores de `config.ts` son solo los iniciales.

## Publicar en empleatedigital.com (cPanel)

```bash
CPANEL_HOST=pi.dnsov.com CPANEL_USER=empleate CPANEL_PASS='...' npm run deploy:cpanel
```

Compila y sube `dist` a `public_html`, pisando los archivos. Agrega `deploy/cpanel/.htaccess`, que fuerza https y sirve los `.mjs` como JavaScript (el lector de PDF los necesita). La contraseña nunca va al repo.

## Publicar en GitHub Pages

```bash
npm run deploy     # compila con base /talento-local/ y sube dist a la rama gh-pages
```
