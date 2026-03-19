import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { PresupuestosClient } from "./PresupuestosClient";

export default async function PresupuestosPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <PresupuestosClient />;
}
