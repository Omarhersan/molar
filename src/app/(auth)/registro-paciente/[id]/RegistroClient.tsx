"use client";

import { useState } from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Props {
  patientId: string;
  patientName: string;
  orgId: string;
}

interface FormData {
  telefono_principal: string;
  telefono_secundario: string;
  email: string;
  fecha_nacimiento: string;
  sexo: string;
  genero: string;
  edo_civil: string;
  calle: string;
  numero_ext: string;
  numero_int: string;
  colonia: string;
  ciudad: string;
  codigo_postal: string;
}

interface AntecedentesData {
  diabetes: boolean;
  hipertension: boolean;
  cardiopatia: boolean;
  hepatitis: boolean;
  vih: boolean;
  embarazo: boolean;
  tabaquismo: boolean;
  alcoholismo: boolean;
  alergias: string;
  enfermedades_cronicas: string;
  medicamentos_actuales: string;
  notas: string;
}

const INITIAL_FORM: FormData = {
  telefono_principal: "",
  telefono_secundario: "",
  email: "",
  fecha_nacimiento: "",
  sexo: "",
  genero: "",
  edo_civil: "",
  calle: "",
  numero_ext: "",
  numero_int: "",
  colonia: "",
  ciudad: "",
  codigo_postal: "",
};

const INITIAL_ANTECEDENTES: AntecedentesData = {
  diabetes: false,
  hipertension: false,
  cardiopatia: false,
  hepatitis: false,
  vih: false,
  embarazo: false,
  tabaquismo: false,
  alcoholismo: false,
  alergias: "",
  enfermedades_cronicas: "",
  medicamentos_actuales: "",
  notas: "",
};

const MEDICAL_CONDITIONS: { key: keyof AntecedentesData; label: string }[] = [
  { key: "diabetes", label: "Diabetes" },
  { key: "hipertension", label: "Hipertension arterial" },
  { key: "cardiopatia", label: "Enfermedad cardiaca" },
  { key: "hepatitis", label: "Hepatitis" },
  { key: "vih", label: "VIH/SIDA" },
  { key: "embarazo", label: "Embarazo" },
  { key: "tabaquismo", label: "Tabaquismo" },
  { key: "alcoholismo", label: "Alcoholismo" },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function RegistroClient({ patientId, patientName, orgId }: Props) {
  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [antecedentes, setAntecedentes] = useState<AntecedentesData>(INITIAL_ANTECEDENTES);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  function updateForm(field: keyof FormData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function toggleCondition(key: keyof AntecedentesData) {
    setAntecedentes((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function updateAntecedentes(field: keyof AntecedentesData, value: string) {
    setAntecedentes((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      const res = await fetch("/api/public/pacientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paciente_id: patientId,
          ...form,
          antecedentes,
        }),
      });

      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || "Error al guardar datos");
      }

      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar datos");
    } finally {
      setSaving(false);
    }
  }

  // Success screen
  if (success) {
    return (
      <div className="sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-white rounded-xl shadow-lg p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Registro completado</h2>
          <p className="text-gray-600">
            Gracias, {patientName}. Tu informacion ha sido registrada exitosamente.
            Puedes cerrar esta pagina.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="sm:mx-auto sm:w-full sm:max-w-2xl">
      <div className="bg-white rounded-xl shadow-lg overflow-hidden">
        {/* Header */}
        <div className="bg-blue-600 px-6 py-4">
          <h2 className="text-lg font-semibold text-white">Registro de paciente</h2>
          <p className="text-sm text-blue-100 mt-1">
            Completa tu informacion personal y medica
          </p>
        </div>

        {/* Patient name (read-only) */}
        <div className="px-6 py-4 bg-blue-50 border-b border-blue-100">
          <label className="block text-xs font-medium text-gray-500 mb-1">
            Nombre del paciente
          </label>
          <p className="text-lg font-semibold text-gray-900">{patientName}</p>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-6 space-y-6">
          {/* Error message */}
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Contact Info */}
          <section>
            <h3 className="text-sm font-semibold text-gray-900 mb-3 pb-2 border-b border-gray-200">
              Informacion de contacto
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Telefono principal"
                type="tel"
                value={form.telefono_principal}
                onChange={(v) => updateForm("telefono_principal", v)}
                required
              />
              <FormField
                label="Telefono secundario"
                type="tel"
                value={form.telefono_secundario}
                onChange={(v) => updateForm("telefono_secundario", v)}
              />
              <FormField
                label="Email"
                type="email"
                value={form.email}
                onChange={(v) => updateForm("email", v)}
                className="sm:col-span-2"
              />
            </div>
          </section>

          {/* Personal info */}
          <section>
            <h3 className="text-sm font-semibold text-gray-900 mb-3 pb-2 border-b border-gray-200">
              Datos personales
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Fecha de nacimiento"
                type="date"
                value={form.fecha_nacimiento}
                onChange={(v) => updateForm("fecha_nacimiento", v)}
                required
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Sexo
                </label>
                <select
                  value={form.sexo}
                  onChange={(e) => updateForm("sexo", e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Seleccionar...</option>
                  <option value="masculino">Masculino</option>
                  <option value="femenino">Femenino</option>
                </select>
              </div>
              <FormField
                label="Genero"
                value={form.genero}
                onChange={(v) => updateForm("genero", v)}
                placeholder="Opcional"
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Estado civil
                </label>
                <select
                  value={form.edo_civil}
                  onChange={(e) => updateForm("edo_civil", e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Seleccionar...</option>
                  <option value="soltero">Soltero/a</option>
                  <option value="casado">Casado/a</option>
                  <option value="divorciado">Divorciado/a</option>
                  <option value="viudo">Viudo/a</option>
                  <option value="union_libre">Union libre</option>
                  <option value="separado">Separado/a</option>
                </select>
              </div>
            </div>
          </section>

          {/* Address */}
          <section>
            <h3 className="text-sm font-semibold text-gray-900 mb-3 pb-2 border-b border-gray-200">
              Direccion
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Calle"
                value={form.calle}
                onChange={(v) => updateForm("calle", v)}
                className="sm:col-span-2"
              />
              <FormField
                label="Numero exterior"
                value={form.numero_ext}
                onChange={(v) => updateForm("numero_ext", v)}
              />
              <FormField
                label="Numero interior"
                value={form.numero_int}
                onChange={(v) => updateForm("numero_int", v)}
              />
              <FormField
                label="Colonia"
                value={form.colonia}
                onChange={(v) => updateForm("colonia", v)}
              />
              <FormField
                label="Ciudad"
                value={form.ciudad}
                onChange={(v) => updateForm("ciudad", v)}
              />
              <FormField
                label="Codigo postal"
                value={form.codigo_postal}
                onChange={(v) => updateForm("codigo_postal", v)}
              />
            </div>
          </section>

          {/* Medical History */}
          <section>
            <h3 className="text-sm font-semibold text-gray-900 mb-3 pb-2 border-b border-gray-200">
              Antecedentes medicos
            </h3>

            <p className="text-xs text-gray-500 mb-3">
              Selecciona las condiciones que apliquen
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              {MEDICAL_CONDITIONS.map((cond) => (
                <label
                  key={cond.key}
                  className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                    antecedentes[cond.key]
                      ? "border-red-300 bg-red-50"
                      : "border-gray-200 bg-gray-50 hover:bg-gray-100"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={antecedentes[cond.key] as boolean}
                    onChange={() => toggleCondition(cond.key)}
                    className="w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
                  />
                  <span className="text-sm text-gray-700">{cond.label}</span>
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Alergias
                </label>
                <textarea
                  value={antecedentes.alergias}
                  onChange={(e) => updateAntecedentes("alergias", e.target.value)}
                  placeholder="Medicamentos, alimentos, materiales..."
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Enfermedades cronicas
                </label>
                <textarea
                  value={antecedentes.enfermedades_cronicas}
                  onChange={(e) =>
                    updateAntecedentes("enfermedades_cronicas", e.target.value)
                  }
                  placeholder="Describe enfermedades diagnosticadas..."
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Medicamentos actuales
                </label>
                <textarea
                  value={antecedentes.medicamentos_actuales}
                  onChange={(e) =>
                    updateAntecedentes("medicamentos_actuales", e.target.value)
                  }
                  placeholder="Medicamentos que tomas actualmente..."
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notas adicionales
                </label>
                <textarea
                  value={antecedentes.notas}
                  onChange={(e) => updateAntecedentes("notas", e.target.value)}
                  placeholder="Cualquier informacion adicional relevante..."
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
          </section>

          {/* Submit */}
          <div className="flex justify-end pt-4 border-t border-gray-200">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 inline-flex items-center gap-2"
            >
              {saving && (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              Enviar registro
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function FormField({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder,
  className = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:ring-blue-500 focus:border-blue-500"
      />
    </div>
  );
}
