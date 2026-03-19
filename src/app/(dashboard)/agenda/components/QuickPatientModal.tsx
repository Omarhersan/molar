"use client";

import { useState } from "react";
import { toast } from "@/lib/toast";
import { ModalOverlay } from "./ModalOverlay";
import type { PatientResult } from "@/lib/patient-search";

interface QuickPatientModalProps {
  onClose: () => void;
  onCreated: (patient: PatientResult) => void;
}

export function QuickPatientModal({ onClose, onCreated }: QuickPatientModalProps) {
  const [nombre, setNombre] = useState("");
  const [apellidos, setApellidos] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!nombre.trim()) { toast.error("Nombre es requerido"); return; }
    if (!apellidos.trim()) { toast.error("Apellidos son requeridos"); return; }

    setSubmitting(true);
    try {
      const expediente = `TEMP-${String(Math.floor(Math.random() * 100000)).padStart(5, "0")}`;

      const res = await fetch("/api/pacientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombre.trim(),
          apellidos: apellidos.trim(),
          expediente,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al crear paciente");
      }

      const json = await res.json();
      const created = Array.isArray(json) ? json[0] : json;

      toast.success(`Paciente creado: ${nombre} ${apellidos} (${expediente})`);
      onCreated({
        id: created.id,
        nombre: nombre.trim(),
        apellidos: apellidos.trim(),
        expediente,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al crear paciente");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalOverlay onClose={onClose}>
      <div className="modal-content bg-surface rounded-xl shadow-2xl max-w-sm w-full mx-4">
        <div className="px-6 py-4 border-b border-bdr">
          <h2 className="text-lg font-semibold font-heading text-txt">Nuevo Paciente</h2>
          <p className="text-xs text-txt-2 mt-1">
            Se creara con expediente temporal (TEMP-XXXXX)
          </p>
        </div>

        <div className="px-6 py-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-txt mb-1">Nombre</label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Nombre(s)"
              autoFocus
              className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-txt mb-1">Apellidos</label>
            <input
              type="text"
              value={apellidos}
              onChange={(e) => setApellidos(e.target.value)}
              placeholder="Apellido paterno y materno"
              className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-bdr flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-txt hover:bg-hover rounded-lg transition"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || !nombre.trim() || !apellidos.trim()}
            className="px-4 py-2 text-sm bg-brand hover:bg-brand-hover text-txt-inv rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? "Creando..." : "Crear Paciente"}
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}
