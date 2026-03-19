import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { CrearPresupuestoClient } from "./CrearPresupuestoClient";

export default async function CrearPresupuestoPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <CrearPresupuestoClient />;
}
