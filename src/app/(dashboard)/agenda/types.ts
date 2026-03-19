export interface Doctor {
  id: string;
  nombre: string;
  apellidos: string;
}

export interface CatalogItem {
  id: string;
  nombre: string;
  duracion: number;
  codigo: string;
  color: string | null;
}

export interface Cita {
  id: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  estado: string;
  notas: string | null;
  doctor_id: string;
  paciente_id: string;
  tratamiento_id: string | null;
  catalogo_tratamiento_id: string | null;
  deleted_at: string | null;
  motivo_cancelacion: string | null;
  created_at: string;
  doctor: { id: string; nombre: string; apellidos: string } | null;
  paciente: { id: string; nombre: string; apellidos: string; expediente?: string } | null;
  tratamiento: { id: string; nombre: string } | null;
  catalogo_tratamiento: {
    id: string;
    nombre: string;
    duracion: number;
    codigo: string;
    color: string | null;
  } | null;
}
