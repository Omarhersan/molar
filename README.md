# Molar

Sistema de gestion clinica dental. SaaS multi-tenant.

**Stack:** Next.js 15 (App Router) + Supabase + Tailwind CSS 4 + TypeScript

---

## Inicio rapido

```bash
# Instalar dependencias
npm install

# Configurar variables de entorno
cp .env.example .env.local
# Editar .env.local con tus keys de Supabase

# Desarrollo (Turbopack)
npm run dev
```

La app corre en `http://localhost:3000`.

---

## Variables de entorno

| Variable | Descripcion | Ejemplo |
|----------|-------------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Key publica (anon/publishable) | `sb_publishable_...` |
| `SUPABASE_SECRET_KEY` | Key privada (service_role) | `sb_secret_...` |

Crear `.env.local` en la raiz del proyecto:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxx
SUPABASE_SECRET_KEY=sb_secret_xxx
```

> `.env.local` esta en `.gitignore`. Nunca commitear keys.

---

## Scripts

| Comando | Descripcion |
|---------|-------------|
| `npm run dev` | Servidor de desarrollo con Turbopack |
| `npm run build` | Build de produccion |
| `npm start` | Servidor de produccion |
| `npm run lint` | ESLint |
| `npm test` | 208 unit tests (Vitest) |
| `npm run test:watch` | Unit tests en modo watch |
| `npm run test:coverage` | Coverage con v8 |
| `npm run test:integration` | 58 integration tests (requiere Supabase local) |
| `npm run test:integration:watch` | Integration tests en modo watch |
| `npm run db:push` | Push migraciones a Supabase remoto |

---

## Base de datos (Supabase)

### Setup local

Requiere Docker. En WSL2 sin Docker Desktop:

```bash
# Instalar Docker Engine (una sola vez)
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER
# Cerrar y abrir terminal para aplicar grupo

# Iniciar Docker
sudo service docker start

# Iniciar Supabase local
npx supabase start

# Aplicar migraciones + seed
npx supabase db reset
```

Servicios locales:

| Servicio | URL |
|----------|-----|
| API (PostgREST) | `http://127.0.0.1:54321` |
| Studio (GUI) | `http://127.0.0.1:54323` |
| Mailpit (emails) | `http://127.0.0.1:54324` |
| PostgreSQL | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |

### Migraciones

42 migraciones en `supabase/migrations/`. Orden cronologico, aplicadas automaticamente con `supabase start` o `supabase db reset`.

```bash
# Aplicar a DB remota (produccion/staging)
npm run db:push

# Reset local (migraciones + seed)
npx supabase db reset

# Crear nueva migracion
npx supabase migration new nombre_descriptivo
```

### Seed data

`supabase/seed.sql` contiene datos de prueba para desarrollo local:

- 2 organizaciones (Clinica Norte, Clinica Sur)
- 3 usuarios (admin por org + doctor)
- 4 pacientes (2 por org)
- Tratamientos, pagos, cargos, presupuestos, evoluciones, etapas
- Password de todos los usuarios seed: `password123`

El seed se ejecuta automaticamente con `supabase db reset`.

### RPCs

| Funcion | Descripcion |
|---------|-------------|
| `search_pacientes(search_term, lim, off_set, org_id)` | Busqueda de pacientes. Accent-insensitive via `unaccent`. Multi-palabra. |
| `recalculate_treatment_balance(p_tratamiento_id)` | Recalcula pagado/saldo de un tratamiento. Retorna `{total_paid, costo_total, saldo_pendiente}`. |
| `current_user_org_id()` | Retorna el `organization_id` del usuario autenticado. Usado internamente por RLS. |

### Vistas

| Vista | Descripcion |
|-------|-------------|
| `v_saldo_paciente` | Balance por paciente: total_cargos, total_pagos, saldo_pendiente |

### RLS (Row Level Security)

28 tablas con RLS habilitado. Todas las tablas tenant usan la policy `tenant_isolation`:

- Tablas con `organization_id` directo: `organization_id = current_user_org_id()`
- Tablas hijas (sin `organization_id`): verifican via FK al padre (ej: `pago_items` verifica via `pagos`)

---

## Arquitectura

### Multi-tenant

Cada organizacion es un tenant aislado. La tabla `organizations` es la raiz. Todas las tablas de negocio tienen `organization_id` como FK.

El aislamiento se aplica en dos capas:
1. **Codigo:** Todos los API routes filtran con `.eq('organization_id', session.organizationId)`
2. **DB:** RLS policies bloquean acceso cross-org a nivel PostgreSQL

### Roles y permisos

5 roles con permisos granulares por ruta:

| Rol | Acceso principal |
|-----|-----------------|
| `owner` | Todo. Propietario de la organizacion. |
| `admin` | Todo excepto transferir propiedad. |
| `doctor` | Agenda propia, evoluciones, tratamientos, pacientes (solo lectura clinica). |
| `recepcion` | Agenda, pacientes, caja, presupuestos, catalogo. |
| `contador` | Dashboard financiero, reportes. Solo lectura. |

Los permisos se definen en `src/config/permissions.ts` y se aplican en `src/middleware.ts`.

### Autenticacion

- Supabase Auth (GoTrue) maneja tokens JWT
- Session timeout: 10 horas de inactividad
- Middleware verifica auth + role en cada request
- Rate limiting por IP en rutas de auth y publicas

Rate limits:

| Ruta | Limite |
|------|--------|
| `/api/auth/login` | 5 req/min |
| `/api/auth/signup` | 3 req/min |
| `/api/public/pacientes` | 30 req/min |
| `/api/public/antecedentes` | 20 req/min |

### Signup flow

1. Crea organizacion (con slug unico generado del nombre)
2. Crea auth user via admin API (pre-confirmado)
3. Crea registro en `usuarios` con rol `owner`
4. Auto-login y redirect a `/agenda`
5. Rollback automatico si cualquier paso falla

### Clientes Supabase

| Cliente | Archivo | Uso |
|---------|---------|-----|
| Server | `src/lib/supabase/server.ts` | API routes, Server Components. Cookie-based auth. Respeta RLS. |
| Browser | `src/lib/supabase/client.ts` | Client Components. Token-based auth. Respeta RLS. |
| Admin | `src/lib/supabase/admin.ts` | Operaciones privilegiadas. Usa `SUPABASE_SECRET_KEY`. **Bypasea RLS.** |

---

## Estructura del proyecto

```
src/
  app/
    (auth)/              # Login, signup, callback
    (dashboard)/         # Rutas protegidas
      agenda/            # Calendario, grid multi-doctor, print
      pacientes/         # CRUD pacientes
      caja/              # Pagos, cargos, cierre diario
      tratamientos/      # Planes de tratamiento + etapas
      presupuestos/      # Presupuestos con items y plan de pagos
      evolucion/         # Notas clinicas con firma NIP
      catalogo/          # Catalogo de tratamientos
      reportes/          # Summary, transacciones, graficas
      usuarios/          # CRUD usuarios + NIP
      contador/          # Dashboard financiero
      doctor/            # Vista clinica por paciente
    api/                 # 29 route handlers
      auth/              # login, logout, signup
      citas/             # Appointments CRUD
      pacientes/         # Patients CRUD + saldo
      tratamientos/      # Treatments + create
      etapas/            # Treatment stages
      evoluciones/       # Clinical notes
      pagos/             # Payments
      cargos/            # Charges
      presupuestos/      # Budgets
      catalogo/          # Treatment catalog
      users/             # User management + NIP
      reports/           # summary, charts, transactions
      alertas/           # Orphan appointments
      public/            # Unauthenticated endpoints
  components/
    header/              # Header con user menu
    ui/                  # Sidebar, PatientSearchInput, ModuleIcon
    icons/               # Module icons
  config/
    permissions.ts       # RBAC matrix
  lib/
    auth.ts              # getSession(), session management
    supabase/            # server.ts, client.ts, admin.ts
    api-response.ts      # jsonResponse(), errorResponse()
    rate-limit.ts        # In-memory rate limiter
    paymentService.ts    # Payment waterfall logic
    sanitize.ts          # Input sanitization
    appointment-layout.ts # Overlap algorithm for calendar
    status-transitions.ts # Validated state transitions
  test/
    setup.ts             # Vitest mocks (next/headers, supabase, auth)
    helpers.ts           # Mock builders (createMockSupabase, etc.)
    integration-setup.ts # GlobalSetup: parsea supabase status
    integration-helpers.ts # getAdminClient(), SEED constants
    *.integration.test.ts # 7 archivos, 58 tests
supabase/
  config.toml            # Configuracion local (puertos, auth, storage)
  migrations/            # 42 migraciones SQL
  seed.sql               # Datos de prueba
```

---

## Testing

### Unit tests (208)

Mocked. No requieren DB. Corren en ~800ms.

```bash
npm test              # Correr todos
npm run test:watch    # Modo watch
npm run test:coverage # Con coverage
```

**Setup:** `src/test/setup.ts` mockea `next/headers`, Supabase clients, y `getSession()`.

**Helpers:** `src/test/helpers.ts` provee:
- `createMockSupabase()` -- single query result
- `createMockSupabaseSequence()` -- multiple sequential queries
- `createMockSupabaseWithAuth()` -- with auth methods
- `createRequest()`, `createJsonRequest()` -- NextRequest builders
- `mockSession()` -- UserSession factory
- `mockParams()` -- Next.js 15 async params

### Integration tests (58)

Requieren Supabase local con Docker.

```bash
# Prerequisitos
sudo service docker start
cd ~/code/molar
npx supabase start
npx supabase db reset

# Correr tests
npm run test:integration
```

| Batch | Archivo | Tests | Verifica |
|-------|---------|-------|----------|
| 1 | `schema.integration.test.ts` | 10 | Tablas, columnas, RPCs, views, RLS habilitado |
| 2 | `fk-joins.integration.test.ts` | 8 | PostgREST join hints vs FK constraints reales |
| 3 | `rls-isolation.integration.test.ts` | 14 | Aislamiento tenant (org_a nunca ve org_b) |
| 4 | `public-routes-security.integration.test.ts` | 5 | Audit de seguridad en rutas publicas |
| 5 | `rpcs.integration.test.ts` | 6 | search_pacientes + recalculate_balance |
| 6 | `fk-constraints.integration.test.ts` | 5 | FK violations retornan error 23503 |
| 7 | `flows.integration.test.ts` | 10 | Flujos multi-paso (lifecycle, pagos, signup) |

**Configuracion:** `vitest.config.integration.mts` -- ejecuta secuencialmente, timeout 15s, globalSetup parsea `supabase status -o env` para obtener keys.

---

## Produccion

### Build

```bash
npm run build
npm start
```

Next.js genera un servidor Node.js standalone. Build output en `.next/`.

### Variables requeridas

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxx
SUPABASE_SECRET_KEY=sb_secret_xxx
```

### Deploy a Vercel

1. Conectar repo a Vercel
2. Configurar variables de entorno en Vercel dashboard
3. Framework preset: Next.js (auto-detectado)
4. Build command: `npm run build` (default)
5. Output directory: `.next` (default)

### Deploy self-hosted

```bash
npm run build
NODE_ENV=production npm start
```

El servidor corre en puerto 3000 por default. Usar `PORT` env var para cambiar.

### Migraciones en produccion

```bash
# Linkear proyecto remoto (una sola vez)
npx supabase link --project-ref <project-ref>

# Aplicar migraciones pendientes
npm run db:push
```

---

## Vulnerabilidades conocidas

Documentadas y verificadas por integration tests (Batch 4):

| # | Severidad | Descripcion | Estado |
|---|-----------|-------------|--------|
| 1 | ALTA | `v_saldo_paciente` view no respeta RLS. Usuarios autenticados pueden ver balance de pacientes de otras organizaciones. | Pendiente |
| 2 | CRITICA | `/api/public/antecedentes` acepta cualquier `paciente_id`. Expone historia clinica sin validacion de organizacion. | Pendiente |
| 3 | CRITICA | `/api/public/pacientes` actualiza datos de cualquier paciente con UUID valido. Sin autenticacion requerida. | Pendiente |

---

## Convenciones

- **Codigo en ingles.** UI strings en espanol.
- **Soft deletes** via `deleted_at` timestamp (pacientes, consultas, pagos, tratamientos).
- **Server Components** por default. `"use client"` solo cuando necesario.
- **API responses** via `jsonResponse()` y `errorResponse()` de `src/lib/api-response.ts`.
- **Multi-tenant:** Todo query DEBE incluir `.eq('organization_id', ...)`.
- **Design tokens:** Colores via CSS variables en `globals.css`. No usar clases de color de Tailwind directamente.
