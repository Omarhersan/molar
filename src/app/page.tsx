import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { DEFAULT_REDIRECT } from "@/config/permissions";

export default async function Home() {
  const session = await getSession();
  if (!session) redirect("/login");
  redirect(DEFAULT_REDIRECT[session.role] || "/agenda");
}
