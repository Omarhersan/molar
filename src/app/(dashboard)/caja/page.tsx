import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { CajaClient } from "./CajaClient";

export default async function CajaPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <CajaClient userRole={session.role} userId={session.user.id} />;
}
