import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { DoctorPatientClient } from "./DoctorPatientClient";

export default async function DoctorPatientPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return <DoctorPatientClient doctorId={session.user.id} />;
}
