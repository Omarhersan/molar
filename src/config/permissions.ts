export type Role = 'owner' | 'admin' | 'doctor' | 'recepcion' | 'contador';

export interface MenuItem {
  name: string;
  icon: string;
  href: string;
  requiredRole?: Role[];
}

export const MENU_ITEMS: MenuItem[] = [
  { name: "Agenda", icon: "AGENDA", href: "/agenda", requiredRole: ['owner', 'admin', 'recepcion'] },
  { name: "Agenda", icon: "AGENDA", href: "/agenda/doctor", requiredRole: ['doctor'] },
  { name: "Agenda Doctores", icon: "AGENDA", href: "/agenda/doctor", requiredRole: ['recepcion', 'owner', 'admin'] },
  { name: "Paciente (Cl\u00ednico)", icon: "PACIENTES", href: "/doctor/patient", requiredRole: ['doctor', 'owner', 'admin'] },
  { name: "Pacientes", icon: "PACIENTES", href: "/pacientes", requiredRole: ['owner', 'admin', 'recepcion'] },
  { name: "Caja", icon: "CAJA", href: "/caja", requiredRole: ['owner', 'admin', 'recepcion'] },
  { name: "Tratamientos", icon: "TRATAMIENTOS", href: "/tratamientos", requiredRole: ['owner', 'admin', 'doctor', 'recepcion'] },
  { name: "Cat\u00e1logo", icon: "CATALOGO", href: "/catalogo", requiredRole: ['owner', 'admin', 'recepcion'] },
  { name: "Presupuestos", icon: "PRESUPUESTOS", href: "/presupuestos", requiredRole: ['owner', 'admin', 'recepcion'] },
  { name: "Dashboard", icon: "REPORTES", href: "/contador", requiredRole: ['owner', 'admin', 'contador'] },
  { name: "Reportes", icon: "REPORTES", href: "/reportes", requiredRole: ['owner', 'admin', 'recepcion', 'contador'] },
  { name: "Usuarios", icon: "USUARIOS", href: "/usuarios", requiredRole: ['owner', 'admin'] },
  { name: "Evoluci\u00f3n", icon: "EVOLUCION", href: "/evolucion", requiredRole: ['owner', 'admin', 'doctor'] },
];

export const ROUTE_PERMISSIONS: Record<string, Role[]> = {
  '/agenda/doctor': ['doctor', 'recepcion', 'owner', 'admin'],
  '/agenda': ['owner', 'admin', 'recepcion'],
  '/contador': ['owner', 'admin', 'contador'],
  '/doctor/patient': ['doctor', 'owner', 'admin'],
  '/pacientes': ['owner', 'admin', 'recepcion'],
  '/caja': ['owner', 'admin', 'recepcion'],
  '/tratamientos': ['owner', 'admin', 'doctor', 'recepcion'],
  '/catalogo': ['owner', 'admin', 'recepcion'],
  '/presupuestos': ['owner', 'admin', 'recepcion'],
  '/reportes': ['owner', 'admin', 'recepcion', 'contador'],
  '/usuarios': ['owner', 'admin'],
  '/evolucion': ['owner', 'admin', 'doctor'],
};

export const API_ROUTE_PERMISSIONS: Record<string, Role[]> = {
  '/api/users/nip': ['owner', 'admin', 'doctor'],
  '/api/users': ['owner', 'admin'],
  '/api/pacientes/fiscales': ['owner', 'admin', 'recepcion', 'contador'],
  '/api/pacientes/saldo': ['owner', 'admin', 'recepcion', 'contador'],
  '/api/pacientes': ['owner', 'admin', 'recepcion'],
  '/api/alertas/citas-huerfanas': ['owner', 'admin', 'recepcion'],
  '/api/citas': ['owner', 'admin', 'recepcion', 'doctor'],
  '/api/catalogo': ['owner', 'admin', 'recepcion'],
  '/api/tratamientos': ['owner', 'admin', 'doctor', 'recepcion'],
  '/api/etapas': ['owner', 'admin', 'doctor', 'recepcion'],
  '/api/evoluciones': ['owner', 'admin', 'doctor'],
  '/api/antecedentes': ['owner', 'admin', 'doctor', 'recepcion'],
  '/api/presupuestos': ['owner', 'admin', 'recepcion'],
  '/api/pagos': ['owner', 'admin', 'recepcion'],
  '/api/cargos': ['owner', 'admin', 'recepcion'],
  '/api/reports': ['owner', 'admin', 'recepcion', 'contador'],
  '/api/doctor/patient': ['doctor', 'owner', 'admin'],
};

export const DEFAULT_REDIRECT: Record<Role, string> = {
  'owner': '/agenda',
  'admin': '/agenda',
  'doctor': '/agenda/doctor',
  'recepcion': '/agenda',
  'contador': '/contador',
};

export const MAX_SESSION_DURATION = 10 * 60 * 60 * 1000; // 10 hours
