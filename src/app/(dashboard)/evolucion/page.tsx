import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { EvolucionClient } from "./EvolucionClient";

export default async function EvolucionPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <EvolucionClient userRole={session.role} userId={session.user.id} />;
}
