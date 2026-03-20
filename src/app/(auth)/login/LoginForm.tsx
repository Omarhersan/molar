"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  function validateEmail(val: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setEmailError("");
    setPasswordError("");

    const trimmedEmail = email.trim();
    let hasError = false;

    if (!trimmedEmail) {
      setEmailError("El correo electrónico es requerido");
      hasError = true;
    } else if (!validateEmail(trimmedEmail)) {
      setEmailError("Ingresa un correo electrónico válido");
      hasError = true;
    }

    if (!password) {
      setPasswordError("La contraseña es requerida");
      hasError = true;
    } else if (password.length < 6) {
      setPasswordError("La contraseña debe tener al menos 6 caracteres");
      hasError = true;
    }

    if (hasError) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      const data = await res.json();
      if (data.success) {
        router.push(data.redirectTo || "/");
      } else {
        setFormError(data.error || "Error al iniciar sesión");
        setLoading(false);
      }
    } catch {
      setFormError("Error de conexión. Intenta de nuevo.");
      setLoading(false);
    }
  }

  const inputBase =
    "mt-1 block w-full px-3 py-2.5 border rounded-lg bg-surface text-txt placeholder-txt-3 focus:outline-none focus:ring-2 focus:ring-focus focus:border-brand text-sm transition-colors";

  return (
    <div className="sm:mx-auto sm:w-full sm:max-w-md">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-txt-2 hover:text-txt transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Regresar
        </Link>
      </div>
      <div className="text-center mb-8">
        <h1 className="font-heading text-2xl font-bold text-txt">
          Iniciar sesión
        </h1>
        <p className="mt-2 text-sm text-txt-2">
          Accede al panel de tu clínica
        </p>
      </div>

      <div className="bg-surface py-8 px-4 shadow-theme-md sm:rounded-2xl sm:px-10 border border-bdr">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-txt"
            >
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailError("");
              }}
              onBlur={() => {
                if (email && !validateEmail(email))
                  setEmailError("Ingresa un correo válido");
              }}
              className={`${inputBase} ${
                emailError ? "border-err" : "border-bdr"
              }`}
              placeholder="tu@email.com"
            />
            {emailError && (
              <p className="mt-1 text-sm text-err">{emailError}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-txt"
            >
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setPasswordError("");
              }}
              onBlur={() => {
                if (password && password.length < 6)
                  setPasswordError("Mínimo 6 caracteres");
              }}
              className={`${inputBase} ${
                passwordError ? "border-err" : "border-bdr"
              }`}
              placeholder="••••••••"
            />
            {passwordError && (
              <p className="mt-1 text-sm text-err">{passwordError}</p>
            )}
          </div>

          {formError && (
            <div className="rounded-lg bg-err-soft border border-err-border p-4">
              <div className="flex items-start gap-3">
                <svg
                  className="h-5 w-5 text-err shrink-0 mt-0.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <p className="text-sm text-err-text">{formError}</p>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`w-full flex justify-center py-2.5 px-4 rounded-lg text-sm font-medium text-txt-inv bg-brand hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-focus transition-colors ${
              loading ? "opacity-75 cursor-not-allowed" : ""
            }`}
          >
            {loading ? (
              <div className="spinner !w-5 !h-5 !border-txt-inv/25 !border-t-txt-inv" />
            ) : (
              "Iniciar sesión"
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-txt-2">
          ¿No tienes cuenta?{" "}
          <Link
            href="/signup"
            className="text-brand-soft-text hover:text-brand font-medium transition-colors"
          >
            Registra tu clínica
          </Link>
        </p>
      </div>
    </div>
  );
}
