import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getStatusAbbr } from "@/lib/status-helpers";
import { abbreviateTreatment } from "@/lib/treatment-helpers";
import { PrintTrigger } from "./PrintTrigger";
import "./print.css";

interface SearchParams {
  date?: string;
}

export default async function AgendaPrintPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const params = await searchParams;
  const supabase = await createClient();
  const orgId = session.organizationId;
  const selectedDate =
    params.date ||
    new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

  // Fetch appointments + expected revenue in parallel
  const [citasResult, planesResult] = await Promise.all([
    supabase
      .from("consultas")
      .select(
        `id, hora_inicio, hora_fin, estado, notas, doctor_id,
         paciente:pacientes!paciente_id(id, nombre, apellidos, expediente),
         doctor:usuarios!doctor_id(nombre, apellidos),
         tratamiento:tratamientos(nombre),
         catalogo_tratamiento:catalogo_tratamientos(nombre)`
      )
      .eq("organization_id", orgId)
      .eq("fecha", selectedDate)
      .is("deleted_at", null)
      .order("hora_inicio"),
    supabase
      .from("presupuesto_pagos")
      .select(`monto, presupuestos!inner(paciente_id)`)
      .eq("presupuestos.organization_id", orgId)
      .lte("fecha_vencimiento", selectedDate)
      .neq("estado", "pagado"),
  ]);

  const rawApps = (citasResult.data || []) as Record<string, unknown>[];

  // Build expected revenue map per patient
  const expectedMap = new Map<string, number>();
  if (planesResult.data) {
    for (const plan of planesResult.data as Record<string, unknown>[]) {
      const presupuesto = plan.presupuestos as { paciente_id: string } | null;
      if (!presupuesto) continue;
      const pId = presupuesto.paciente_id;
      expectedMap.set(pId, (expectedMap.get(pId) || 0) + (plan.monto as number));
    }
  }

  // Flatten + enrich
  type Paciente = { id?: string; nombre?: string; apellidos?: string; expediente?: string } | null;
  type Doctor = { nombre?: string; apellidos?: string } | null;
  type Tratamiento = { nombre?: string } | null;

  const appointments = rawApps
    .map((app) => {
      const paciente = (Array.isArray(app.paciente) ? app.paciente[0] : app.paciente) as Paciente;
      const doctor = (Array.isArray(app.doctor) ? app.doctor[0] : app.doctor) as Doctor;
      const tratamiento = (Array.isArray(app.tratamiento) ? app.tratamiento[0] : app.tratamiento) as Tratamiento;
      const catalogo = (Array.isArray(app.catalogo_tratamiento) ? app.catalogo_tratamiento[0] : app.catalogo_tratamiento) as Tratamiento;

      return {
        hora_inicio: app.hora_inicio as string,
        estado: app.estado as string,
        notas: app.notas as string | null,
        paciente,
        doctor,
        tratamiento,
        catalogo,
        ingreso_esperado: paciente?.id ? expectedMap.get(paciente.id) || 0 : 0,
      };
    })
    .filter((a) => a.estado !== "cancelada");

  // Doctor counts
  const doctorCounts = new Map<string, number>();
  for (const app of appointments) {
    const name = app.doctor?.nombre?.replace(/\d+$/, "").trim() || "-";
    doctorCounts.set(name, (doctorCounts.get(name) || 0) + 1);
  }
  const doctorCountsSorted = [...doctorCounts.entries()].sort((a, b) => b[1] - a[1]);

  const totalIngreso = appointments.reduce((sum, a) => sum + a.ingreso_esperado, 0);

  const fmt = (n: number) =>
    new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);

  const formatDate = (dateStr: string) => {
    const [year, month, day] = dateStr.split("-").map(Number);
    const d = new Date(Date.UTC(year, month - 1, day));
    return d.toLocaleDateString("es-MX", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    });
  };

  const getDoctorShort = (doctor: Doctor) => {
    if (!doctor?.nombre) return "-";
    return doctor.nombre.replace(/\d+$/, "").trim().substring(0, 3) || "-";
  };

  return (
    <div className="print-page">
      <div className="print-header">
        <div>
          <h1>Agenda del Dia</h1>
          <div style={{ marginTop: 4, fontSize: 18 }}>{formatDate(selectedDate)}</div>
        </div>
        <div className="print-meta">
          <div>Total Citas: {appointments.length}</div>
        </div>
      </div>

      <table className="print-table">
        <thead>
          <tr>
            <th>Hora</th>
            <th>Exp</th>
            <th>Dr</th>
            <th>Paciente</th>
            <th>Tratamiento</th>
            <th>Estado</th>
            <th>Notas</th>
            <th>Ingreso esperado</th>
          </tr>
        </thead>
        <tbody>
          {appointments.length === 0 ? (
            <tr>
              <td colSpan={8} style={{ textAlign: "center", padding: "32px 8px", color: "#666", fontStyle: "italic" }}>
                No hay citas programadas para este dia.
              </td>
            </tr>
          ) : (
            appointments.map((app, i) => (
              <tr key={i}>
                <td>{(app.hora_inicio || "").substring(0, 5)}</td>
                <td>{app.paciente?.expediente || "-"}</td>
                <td>{getDoctorShort(app.doctor)}</td>
                <td>
                  <strong>
                    {app.paciente?.nombre} {app.paciente?.apellidos}
                  </strong>
                </td>
                <td>{abbreviateTreatment(app.catalogo?.nombre || app.tratamiento?.nombre)}</td>
                <td>{getStatusAbbr(app.estado)}</td>
                <td>{app.notas || "-"}</td>
                <td>{app.ingreso_esperado ? fmt(app.ingreso_esperado) : "-"}</td>
              </tr>
            ))
          )}

          <tr style={{ backgroundColor: "#eef2ff", borderTop: "2px solid #333" }}>
            <td colSpan={8} style={{ padding: "6px 4px", fontSize: 10 }}>
              <strong>Citas por doctor:</strong>{" "}
              {doctorCountsSorted.map(([nombre, count], i) => (
                <span key={nombre}>
                  {i > 0 && <span style={{ margin: "0 6px", color: "#aaa" }}>|</span>}
                  <strong>{nombre}</strong>: {count}
                </span>
              ))}
            </td>
          </tr>

          <tr style={{ fontWeight: "bold", backgroundColor: "#f5f5f5", borderTop: "1px solid #ccc" }}>
            <td colSpan={7}>TOTAL INGRESOS ESPERADOS</td>
            <td style={{ textAlign: "right" }}>{fmt(totalIngreso)}</td>
          </tr>
        </tbody>
      </table>

      <div className="no-print">
        <PrintTrigger />
      </div>
    </div>
  );
}
