"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "@/lib/toast";
import { getTreatmentClass } from "@/lib/treatment-helpers";

interface Treatment {
  id: string;
  codigo: string;
  nombre: string;
  duracion: number;
  precio: number;
  color: string | null;
  active: boolean;
}

interface FormData {
  codigo: string;
  nombre: string;
  duracion: number;
  precio: number;
  color: string | null;
}

const COLOR_PRESETS = [
  { color: "#bfdbfe", title: "Ortodoncia" },
  { color: "#99f6e4", title: "Limpieza" },
  { color: "#fde68a", title: "Resina" },
  { color: "#fecaca", title: "Extraccion" },
  { color: "#e9d5ff", title: "Endodoncia" },
  { color: "#c7d2fe", title: "Implante" },
  { color: "#bbf7d0", title: "Consulta" },
  { color: "#fed7aa", title: "Periodoncia" },
  { color: "", title: "Sin color" },
] as const;

const formatCurrency = (val: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(val);

const EMPTY_FORM: FormData = { codigo: "", nombre: "", duracion: 30, precio: 0, color: null };

export function CatalogoClient() {
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const nombreRef = useRef<HTMLInputElement>(null);

  // -- Data fetching --
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/catalogo");
      if (!res.ok) throw new Error("Error loading data");
      const data: Treatment[] = await res.json();
      setTreatments(data);
    } catch {
      toast.error("Error cargando tratamientos");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // -- Filtering --
  const filtered = search
    ? treatments.filter(
        (t) =>
          t.nombre.toLowerCase().includes(search.toLowerCase()) ||
          (t.codigo && t.codigo.toLowerCase().includes(search.toLowerCase()))
      )
    : treatments;

  // -- Modal --
  const openModal = (treatment?: Treatment) => {
    if (treatment) {
      setEditId(treatment.id);
      setForm({
        codigo: treatment.codigo,
        nombre: treatment.nombre,
        duracion: treatment.duracion,
        precio: treatment.precio,
        color: treatment.color,
      });
    } else {
      setEditId(null);
      setForm(EMPTY_FORM);
    }
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditId(null);
    setForm(EMPTY_FORM);
  };

  // Focus nombre field when modal opens
  useEffect(() => {
    if (modalOpen) {
      setTimeout(() => nombreRef.current?.focus(), 50);
    }
  }, [modalOpen]);

  // -- Save (create/update) --
  const handleSave = async () => {
    if (!form.nombre.trim()) {
      toast.error("El nombre es requerido");
      nombreRef.current?.focus();
      return;
    }

    setSaving(true);
    const payload = { ...form, id: editId };
    const method = editId ? "PUT" : "POST";

    // Optimistic update for edits
    if (editId) {
      setTreatments((prev) =>
        prev.map((t) => (t.id === editId ? { ...t, ...form } : t))
      );
    }
    closeModal();

    try {
      const res = await fetch("/api/catalogo", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Error saving");
      // For new items, reload to get server-generated ID
      if (!editId) {
        await loadData();
      }
      toast.success(editId ? "Tratamiento actualizado" : "Tratamiento creado");
    } catch {
      toast.error("Error al guardar");
      await loadData(); // rollback
    } finally {
      setSaving(false);
    }
  };

  // -- Delete --
  const handleDelete = async (id: string) => {
    if (!confirm("Estas seguro de eliminar este tratamiento?")) return;

    // Optimistic removal
    setTreatments((prev) => prev.filter((t) => t.id !== id));

    try {
      const res = await fetch("/api/catalogo", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error("Error deleting");
      toast.success("Eliminado exitosamente");
    } catch {
      toast.error("Error al eliminar");
      await loadData(); // rollback
    }
  };

  // -- Inline color change --
  const handleColorChange = async (id: string, color: string) => {
    // Optimistic
    setTreatments((prev) =>
      prev.map((t) => (t.id === id ? { ...t, color } : t))
    );

    try {
      const res = await fetch("/api/catalogo", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, color }),
      });
      if (!res.ok) throw new Error("Error saving color");
    } catch {
      toast.error("Error al guardar color");
      await loadData(); // rollback
    }
  };

  // -- Keyboard: close modal on Escape --
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && modalOpen) closeModal();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  });

  return (
    <div className="px-4 py-6 sm:px-0">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Catalogo de Tratamientos
        </h1>
        <button
          onClick={() => openModal()}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
        >
          <svg
            aria-hidden="true"
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
          Nuevo Tratamiento
        </button>
      </div>

      {/* Search */}
      <div className="mb-4">
        <div className="relative max-w-sm">
          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
            <svg
              aria-hidden="true"
              className="w-5 h-5 text-gray-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar tratamiento"
            className="block w-full p-2.5 pl-10 text-sm text-gray-900 border border-gray-300 rounded-lg bg-gray-50 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white dark:focus:ring-blue-500 dark:focus:border-blue-500"
            placeholder="Buscar por nombre o codigo..."
          />
        </div>
      </div>

      {/* Table */}
      <div className="relative overflow-x-auto shadow-md sm:rounded-lg">
        <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
          <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
            <tr>
              <th scope="col" className="px-6 py-3">Codigo</th>
              <th scope="col" className="px-6 py-3">Nombre</th>
              <th scope="col" className="px-6 py-3">Duracion</th>
              <th scope="col" className="px-6 py-3 text-right">Precio</th>
              <th scope="col" className="px-6 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-6 py-4 text-center">
                  <div className="flex justify-center">
                    <div className="spinner" />
                  </div>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-4 text-center text-gray-500">
                  {search ? "Sin resultados para la busqueda" : "No hay tratamientos registrados"}
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr
                  key={item.id}
                  className="bg-white border-b hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:hover:bg-gray-600"
                >
                  <td className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap dark:text-white">
                    <div className="flex items-center gap-3">
                      <ColorSwatch
                        treatment={item}
                        onColorChange={handleColorChange}
                      />
                      {item.codigo || "-"}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-700 dark:text-gray-300">
                    {item.nombre}
                  </td>
                  <td className="px-6 py-4 text-gray-700 dark:text-gray-300">
                    {item.duracion} min
                  </td>
                  <td className="px-6 py-4 text-gray-700 dark:text-gray-300 text-right">
                    {item.precio > 0 ? (
                      formatCurrency(item.precio)
                    ) : (
                      <span className="text-gray-400">Sin precio</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => openModal(item)}
                      className="font-medium text-blue-600 dark:text-blue-500 hover:underline mr-3"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="font-medium text-red-600 dark:text-red-500 hover:underline"
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm transition-opacity"
            aria-hidden="true"
            onClick={closeModal}
          />

          {/* Modal Panel */}
          <div className="relative w-full max-w-lg bg-white dark:bg-gray-800 rounded-lg shadow-xl overflow-hidden transform transition-all">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
              <h3
                id="modal-title"
                className="text-xl font-bold text-gray-900 dark:text-white"
              >
                {editId ? "Editar Tratamiento" : "Nuevo Tratamiento"}
              </h3>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 transition-colors"
              >
                <svg
                  aria-hidden="true"
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="p-6">
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="input-codigo"
                    className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2"
                  >
                    Codigo
                  </label>
                  <input
                    type="text"
                    id="input-codigo"
                    value={form.codigo}
                    onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="input-nombre"
                    className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2"
                  >
                    Nombre *
                  </label>
                  <input
                    ref={nombreRef}
                    type="text"
                    id="input-nombre"
                    value={form.nombre}
                    onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                    required
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="input-duracion"
                    className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2"
                  >
                    Duracion (minutos)
                  </label>
                  <input
                    type="number"
                    id="input-duracion"
                    value={form.duracion}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, duracion: parseInt(e.target.value, 10) || 0 }))
                    }
                    step={5}
                    min={0}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="input-precio"
                    className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2"
                  >
                    Precio
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                      <span className="text-gray-500 sm:text-sm">$</span>
                    </div>
                    <input
                      type="number"
                      id="input-precio"
                      value={form.precio}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, precio: parseFloat(e.target.value) || 0 }))
                      }
                      step={0.01}
                      min={0}
                      className="w-full px-4 py-3 pl-7 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Color en agenda
                  </label>
                  <div className="flex items-center gap-3">
                    <label
                      className="relative w-10 h-10 cursor-pointer shrink-0"
                      title="Elegir color personalizado"
                    >
                      <span
                        className="block w-10 h-10 rounded-lg border-2 border-gray-300 dark:border-gray-500 shadow-sm"
                        style={{ backgroundColor: form.color || "#e5e7eb" }}
                      />
                      <input
                        type="color"
                        value={form.color || "#e5e7eb"}
                        onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {COLOR_PRESETS.map((preset) => (
                        <button
                          key={preset.title}
                          type="button"
                          title={preset.title}
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              color: preset.color || null,
                            }))
                          }
                          className={`w-8 h-8 rounded-lg border-2 transition-all hover:scale-110 ${
                            (form.color || "") === preset.color
                              ? "border-blue-500"
                              : "border-transparent hover:border-gray-400"
                          } ${!preset.color ? "bg-gray-200 dark:bg-gray-600 flex items-center justify-center" : ""}`}
                          style={preset.color ? { backgroundColor: preset.color } : undefined}
                        >
                          {!preset.color && (
                            <svg
                              className="w-4 h-4 text-gray-500"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                              />
                            </svg>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                    Elige un preset o haz clic en el cuadro para un color personalizado
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeModal}
                className="px-6 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 font-semibold rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2.5 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// -- Inline color swatch with picker --
function ColorSwatch({
  treatment,
  onColorChange,
}: {
  treatment: Treatment;
  onColorChange: (id: string, color: string) => void;
}) {
  const treatmentClass = getTreatmentClass(treatment.nombre);

  return (
    <label className="group relative w-7 h-7 cursor-pointer" title="Cambiar color">
      <span
        className={`block w-7 h-7 rounded-lg border-2 border-gray-200 dark:border-gray-600 shadow-sm transition-transform group-hover:scale-110 ${treatmentClass}`}
        style={treatment.color ? { backgroundColor: `${treatment.color}` } : undefined}
      />
      <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
        <svg
          className="w-3.5 h-3.5 text-gray-700 dark:text-white drop-shadow-sm"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
          />
        </svg>
      </span>
      <input
        type="color"
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        value={treatment.color || "#e5e7eb"}
        onChange={(e) => {
          // Live preview handled by React state through onColorChange
          onColorChange(treatment.id, e.target.value);
        }}
      />
    </label>
  );
}
