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

Los datos de negocio (WhatsApp, tasa BCV, datos de Pago Móvil, precios y límites de cada plan) están en `src/app/core/config.ts`.

## Desarrollo

```bash
npm install
npm start          # http://localhost:4200
npm run build
```

## Publicar en GitHub Pages

```bash
npm run deploy     # compila con base /talento-local/ y sube dist a la rama gh-pages
```
