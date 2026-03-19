import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { Sidebar } from "@/components/ui/Sidebar";
import { Header } from "@/components/header/Header";
import { ToastProvider } from "@/components/ui/ToastProvider";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  // Fetch user display info
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { data: userData } = await supabase
    .from("usuarios")
    .select("nombre, apellidos, rol")
    .eq("id", session.user.id)
    .single();

  const userName = userData
    ? `${userData.nombre} ${userData.apellidos?.split(" ")[0] || ""}`
    : "Usuario";
  const userRole = userData?.rol
    ? userData.rol.charAt(0).toUpperCase() + userData.rol.slice(1)
    : "Invitado";
  const userInitials = userData
    ? `${userData.nombre?.charAt(0) || ""}${userData.apellidos?.charAt(0) || ""}`.toUpperCase()
    : "U";

  return (
    <div className="h-full flex overflow-hidden bg-gray-50 dark:bg-gray-900 dark:text-white">
      <Sidebar role={session.role} />
      <div className="flex-1 flex flex-col w-full md:ml-20 transition-all duration-300">
        <Header userName={userName} userRole={userRole} userInitials={userInitials} />
        <main className="p-8 flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto h-full">
            {children}
          </div>
        </main>
      </div>
      <ToastProvider />
    </div>
  );
}
