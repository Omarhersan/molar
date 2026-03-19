import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ContadorClient } from "./ContadorClient";

export default async function ContadorPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return <ContadorClient />;
}
