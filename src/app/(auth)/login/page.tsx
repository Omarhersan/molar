import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { DEFAULT_REDIRECT } from "@/config/permissions";
import { LoginForm } from "./LoginForm";

interface Props {
  searchParams: Promise<{ expired?: string }>;
}

export default async function LoginPage({ searchParams }: Props) {
  const session = await getSession();
  if (session) redirect(DEFAULT_REDIRECT[session.role] || "/");

  const params = await searchParams;
  const isExpired = params.expired === "true";

  return (
    <>
      {isExpired && (
        <div className="mb-4 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="rounded-lg bg-warn-soft border border-warn-border p-4">
            <div className="flex items-start gap-3">
              <svg
                className="h-5 w-5 text-warn shrink-0 mt-0.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <div>
                <p className="text-sm text-warn-text font-medium">
                  Sesión expirada por inactividad
                </p>
                <p className="text-xs text-warn-text mt-1">
                  Por seguridad, las sesiones expiran después de 10 horas.
                  Inicia sesión nuevamente.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
      <LoginForm />
    </>
  );
}
