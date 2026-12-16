# Talento Local

Plataforma de empleo hiperlocal con Auditor ATS integrado. Esta es la versión web (Angular 20) en modo demo: los datos viven en el `localStorage` del navegador.

## Qué incluye

- **Candidato:** registro en 2 fases, búsqueda por ciudad, área y modalidad, postulación con preguntas filtro, seguimiento por etapas (Enviado → CV visto → En revisión → Entrevista → Finalizado), chat y alertas.
- **Auditor ATS:** lee PDF o DOCX en el navegador y puntúa con reglas fijas (8 criterios, 90 puntos). Con menos de 60 ofrece optimizar el CV por WhatsApp con Curriculum Digitales Ve.
- **Empresa:** publica vacantes, ordena a los postulantes por puntaje ATS, cambia su estado con un clic, chat, feedback y búsqueda activa (Plan Corporativo).
- **Planes y pagos:** gratis / Pro y Emprendedor / Pyme / Corporativo, Pago Móvil en Bs a tasa BCV y un panel de admin para aprobar pagos.

## Cuentas de demo

| Rol | Correo | Clave |
|---|---|---|
| Candidata | demo@talento.local | demo123 |
| Empresa | empresa@talento.local | demo123 |
| Admin | admin@talento.local | admin123 |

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
