-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enum types
CREATE TYPE public.rol_usuario AS ENUM ('superusuario', 'doctor', 'recepcion', 'contador');
CREATE TYPE public.estado_usuario AS ENUM ('activo', 'inactivo');
CREATE TYPE public.sexo_tipo AS ENUM ('masculino', 'femenino', 'otro');
CREATE TYPE public.edo_civil_tipo AS ENUM ('soltero', 'casado', 'divorciado', 'viudo', 'union_libre');
CREATE TYPE public.tipo_giro AS ENUM ('paciente', 'amigos', 'difunto', 'familia');
CREATE TYPE public.tipo_categoria AS ENUM ('1era_etapa', '2da_etapa', 'invisalign', 'operatoria', 'retencion', 'temporal');
CREATE TYPE public.tipo_referencia AS ENUM ('otro_paciente', 'anuncio', 'otro_doctor');
CREATE TYPE public.estado_consulta AS ENUM ('programada', 'confirmada', 'en_curso', 'completada', 'cancelada', 'no_asistio');
CREATE TYPE public.estado_tratamiento AS ENUM ('pendiente', 'en_progreso', 'completado', 'cancelado', 'pausado');
CREATE TYPE public.etapa_estado AS ENUM ('pendiente', 'en_progreso', 'completada');
CREATE TYPE public.estado_pago AS ENUM ('completado', 'pendiente', 'aplazado', 'cancelado');
CREATE TYPE public.metodo_pago AS ENUM ('efectivo', 'tarjeta_debito', 'tarjeta_credito', 'transferencia', 'cheque', 'otro');
CREATE TYPE public.estado_asistencia AS ENUM ('asistio', 'falta', 'cancelado', 'reagendado');
CREATE TYPE public.media_tipo AS ENUM ('fotografia', 'radiografia', 'estudio', 'evidencia');
CREATE TYPE public.media_subtipo AS ENUM (
  'intraoral', 'extraoral', 'perfil', 'panoramica', 'periapical',
  'lateral', 'cefalometrica', 'biometria_hematica', 'quimica_sanguinea',
  'otro', 'evidencia_general'
);

-- SaaS enums
CREATE TYPE public.plan_tipo AS ENUM ('free', 'pro', 'enterprise');
CREATE TYPE public.org_member_role AS ENUM ('owner', 'admin', 'member');
