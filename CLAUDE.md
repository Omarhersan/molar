# Molar — Sistema de Gestión Clínica Dental (SaaS Multi-tenant)

Fork SaaS de Ortosonrisas Recepción. Migrado de Astro SSR → Next.js App Router.

## Stack

- **Framework:** Next.js 15 (App Router, RSC + Client Components)
- **Estilos:** Tailwind CSS 4 (via @tailwindcss/postcss)
- **Backend/DB:** Supabase (Auth + PostgreSQL)
- **TypeScript** estricto
- **Package manager:** npm

## Comandos

```bash
npm run dev          # Dev server (Turbopack)
npm run build        # Build producción
npx tsc --noEmit     # Type check
npx supabase db push # Aplicar migraciones
```

## Estructura

```
src/
  app/
    (auth)/          # Login, signup, registro-paciente (layouts sin sidebar)
    (dashboard)/     # Todas las páginas con sidebar + header
      agenda/        # Calendario de citas (recepción + doctor)
      caja/          # Pagos y cobros
      catalogo/      # Catálogo de tratamientos
      contador/      # Dashboard contador
      doctor/patient/ # Vista clínica doctor
      evolucion/     # Notas de evolución
      pacientes/     # CRUD pacientes
      presupuestos/  # Presupuestos con items y plan de pagos
      reportes/      # Reportes financieros y de producción
      tratamientos/  # Planes de tratamiento con etapas
      usuarios/      # Gestión de usuarios por org
    api/             # Route Handlers (27 endpoints)
    auth/callback/   # Supabase Auth callback
  components/
    header/          # Header con user dropdown
    icons/           # ModuleIcon (SVG inline)
    ui/              # Sidebar, ToastProvider, PatientSearchInput
  config/
    permissions.ts   # Roles, menu items, route/API permissions
  lib/
    supabase/        # client.ts (browser), server.ts (SSR), admin.ts (service role)
    auth.ts          # getSession(), getAuthErrorMessage()
    api-response.ts  # jsonResponse(), errorResponse()
    sanitize.ts      # escapePostgrestSearch(), esc()
    toast.ts         # Event-based toast system
    rate-limit.ts    # In-memory rate limiter
    agenda-helpers.ts
    status-helpers.ts
    treatment-helpers.ts
    patient-search.ts  # usePatientSearch hook
    paymentService.ts  # Budget payment waterfall
  middleware.ts      # Auth guard + role permissions + rate limiting
migrations/          # SQL raw (00001-00039)
supabase/            # Supabase CLI config + migrations
```

## Multi-tenant

- Tabla `organizations` es la raíz
- Cada tabla tiene `organization_id` FK
- **Cada query DEBE incluir `.eq('organization_id', ...)`** — no hay RLS como safety net aún
- `getSession()` retorna `{ user, role, organizationId, nipConfigured }`

## Roles

`owner | admin | doctor | recepcion | contador`

- **owner:** Acceso total, creado al hacer signup
- **admin:** Casi igual a owner, no puede crear otros admins
- **doctor:** Agenda propia, evoluciones, tratamientos
- **recepcion:** Agenda, pacientes, caja, catálogo
- **contador:** Solo reportes y dashboard financiero

## Env vars (.env.local)

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=  # Service role key (admin operations)
```

## RPCs requeridas

- `search_pacientes(search_term, lim, off_set, org_id)` — búsqueda accent-insensitive
- `recalculate_treatment_balance(p_tratamiento_id)` — recalcula pagado/saldo

## Vistas

- `v_saldo_paciente` — saldo por paciente (total_cargos, total_pagos, saldo_pendiente)

## Convenciones

- Server Components para data fetching, Client Components (`"use client"`) para interactividad
- API routes en `src/app/api/` como Route Handlers
- Imports con `@/` alias (→ `./src/*`)
- Soft delete con `deleted_at` timestamp (nunca hard delete)
- Toast vía event system (`@/lib/toast`)
- PatientSearchInput reutilizable en agenda, caja, tratamientos, presupuestos
