"use client";

import { useState } from "react";
import { toast } from "@/lib/toast";
import { formatTime } from "@/lib/agenda-helpers";
import { ModalOverlay } from "./ModalOverlay";
import type { Cita } from "../types";

interface CancelModalProps {
  cita: Cita;
  onClose: () => void;
  onCancelled: () => void;
}

export function CancelModal({ cita, onClose, onCancelled }: CancelModalProps) {
  const [motivo, setMotivo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleCancel = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/citas", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: cita.id,
          motivo_cancelacion: motivo || "cancelada",
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al cancelar");
      }
      toast.success("Cita cancelada");
      onCancelled();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al cancelar cita");
    } finally {
      setSubmitting(false);
    }
  };

  const patientName = cita.paciente ? `${cita.paciente.nombre} ${cita.paciente.apellidos}` : "Cita";

  return (
    <ModalOverlay onClose={onClose}>
      <div className="modal-content bg-surface rounded-xl shadow-2xl max-w-md w-full mx-4">
        <div className="px-6 py-4 border-b border-bdr">
          <h2 className="text-lg font-semibold font-heading text-txt">Cancelar Cita</h2>
          <p className="text-sm text-txt-2 mt-1">
            {patientName} - {formatTime(cita.hora_inicio)}
          </p>
        </div>
        <div className="px-6 py-4">
          <label className="block text-sm font-medium text-txt mb-1">Motivo de cancelacion</label>
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            rows={3}
            placeholder="Motivo de cancelacion (opcional)..."
            className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt resize-none"
          />
        </div>
        <div className="px-6 py-4 border-t border-bdr flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-txt hover:bg-hover rounded-lg transition">
            Volver
          </button>
          <button
            onClick={handleCancel}
            disabled={submitting}
            className="px-4 py-2 text-sm bg-err hover:bg-err text-txt-inv rounded-lg transition disabled:opacity-50"
          >
            {submitting ? "Cancelando..." : "Cancelar Cita"}
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}
