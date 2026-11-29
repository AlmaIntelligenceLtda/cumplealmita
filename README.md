# 🎪 Cumple de Alma Amelia — Circo de Colores

React + Vite + Three.js en el frontend, funciones serverless de Vercel (`/api`) y PostgreSQL en Neon.

## Variables de entorno
Copia `.env.example` a `.env` (local) y configura las mismas en **Vercel → Settings → Environment Variables**:

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Conexión a Neon (PostgreSQL) |
| `ADMIN_PIN` | PIN del "Modo organizador" (editar datos, portada, borrar) |

## Correr en local
```bash
npm install
npm run migrate   # crea/actualiza las tablas
npm run dev       # http://localhost:5173 (las rutas /api funcionan igual que en Vercel)
```

## Migraciones
Archivos SQL en `migrations/` (se aplican en orden y quedan registrados en `schema_migrations`).
Para un cambio nuevo crea `migrations/002_lo-que-sea.sql` y ejecuta `npm run migrate`.

## API
| Ruta | Público | Solo organizador (header `x-admin-pin`) |
|---|---|---|
| `/api/event` | GET datos + portada | PUT datos, POST portada |
| `/api/photos` | GET lista, POST subir | PATCH texto, DELETE |
| `/api/photo?id=` | GET imagen | — |
| `/api/messages` | GET, POST | DELETE |
| `/api/rsvp` | GET, POST | DELETE |
| `/api/auth` | — | POST verificar PIN |

## Publicar en Vercel
1. Sube el repo a GitHub e impórtalo en vercel.com (o `npx vercel --prod`).
2. Agrega `DATABASE_URL` y `ADMIN_PIN` en las variables de entorno del proyecto.
3. Redeploy. ¡Listo!
