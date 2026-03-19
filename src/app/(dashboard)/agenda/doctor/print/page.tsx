import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getStatusAbbr } from "@/lib/status-helpers";
import { abbreviateTreatment } from "@/lib/treatment-helpers";
import { PrintTrigger } from "../../print/PrintTrigger";
import "../../print/print.css";

interface SearchParams {
  date?: string;
}

export default async function DoctorPrintPage({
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

  // If doctor role, filter to their own appointments
  const isDoctorRole = session.role === "doctor";

  let query = supabase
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
    .order("hora_inicio");

  if (isDoctorRole) {
    query = query.eq("doctor_id", session.user.id);
  }

  const { data } = await query;
  const rawApps = (data || []) as Record<string, unknown>[];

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
      };
    })
    .filter((a) => a.estado !== "cancelada");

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

  return (
    <div className="print-page">
      <div className="print-header">
        <div>
          <h1>Agenda del Doctor</h1>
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
            <th>Paciente</th>
            <th>Tratamiento</th>
            <th>Estado</th>
            <th>Notas</th>
          </tr>
        </thead>
        <tbody>
          {appointments.length === 0 ? (
            <tr>
              <td colSpan={6} style={{ textAlign: "center", padding: "32px 8px", color: "#666", fontStyle: "italic" }}>
                No hay citas programadas para este dia.
              </td>
            </tr>
          ) : (
            appointments.map((app, i) => (
              <tr key={i}>
                <td>{(app.hora_inicio || "").substring(0, 5)}</td>
                <td>{app.paciente?.expediente || "-"}</td>
                <td>
                  <strong>
                    {app.paciente?.nombre} {app.paciente?.apellidos}
                  </strong>
                </td>
                <td>{abbreviateTreatment(app.catalogo?.nombre || app.tratamiento?.nombre)}</td>
                <td>{getStatusAbbr(app.estado)}</td>
                <td>{app.notas || "-"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="no-print">
        <PrintTrigger />
      </div>
    </div>
  );
}
