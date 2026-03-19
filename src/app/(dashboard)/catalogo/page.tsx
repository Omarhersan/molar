import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { CatalogoClient } from "./CatalogoClient";

export default async function CatalogoPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <CatalogoClient />;
}
