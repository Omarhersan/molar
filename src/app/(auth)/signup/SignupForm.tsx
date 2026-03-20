"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export function SignupForm() {
  const router = useRouter();
  const [clinicName, setClinicName] = useState("");
  const [nombre, setNombre] = useState("");
  const [apellidos, setApellidos] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!clinicName.trim()) {
      setFormError("El nombre de la clínica es requerido");
      return;
    }
    if (!nombre.trim()) {
      setFormError("Tu nombre es requerido");
      return;
    }
    if (!apellidos.trim()) {
      setFormError("Tus apellidos son requeridos");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError("Ingresa un correo electrónico válido");
      return;
    }
    if (password.length < 6) {
      setFormError("La contraseña debe tener al menos 6 caracteres");
      return;
    }
    if (password !== confirmPassword) {
      setFormError("Las contraseñas no coinciden");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clinicName: clinicName.trim(),
          nombre: nombre.trim(),
          apellidos: apellidos.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (data.success) {
        router.push(data.redirectTo || "/");
      } else {
        setFormError(data.error || "Error al registrar");
        setLoading(false);
      }
    } catch {
      setFormError("Error de conexión. Intenta de nuevo.");
      setLoading(false);
    }
  }

  const inputClass =
    "mt-1 block w-full px-3 py-2.5 border border-bdr rounded-lg bg-surface text-txt placeholder-txt-3 focus:outline-none focus:ring-2 focus:ring-focus focus:border-brand text-sm transition-colors";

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
          Registra tu clínica
        </h1>
        <p className="mt-2 text-sm text-txt-2">
          Crea tu cuenta y empieza a gestionar en minutos
        </p>
      </div>

      <div className="bg-surface py-8 px-4 shadow-theme-md sm:rounded-2xl sm:px-10 border border-bdr">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="clinicName"
              className="block text-sm font-medium text-txt"
            >
              Nombre de la clínica
            </label>
            <input
              id="clinicName"
              type="text"
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
              className={inputClass}
              placeholder="Mi Clínica Dental"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="nombre"
                className="block text-sm font-medium text-txt"
              >
                Nombre
              </label>
              <input
                id="nombre"
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className={inputClass}
                placeholder="Juan"
              />
            </div>
            <div>
              <label
                htmlFor="apellidos"
                className="block text-sm font-medium text-txt"
              >
                Apellidos
              </label>
              <input
                id="apellidos"
                type="text"
                value={apellidos}
                onChange={(e) => setApellidos(e.target.value)}
                className={inputClass}
                placeholder="Pérez López"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="block text-sm font-medium text-txt"
            >
              Correo electrónico
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              placeholder="tu@email.com"
            />
          </div>

          <div>
            <label
              htmlFor="signup-password"
              className="block text-sm font-medium text-txt"
            >
              Contraseña
            </label>
            <input
              id="signup-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              placeholder="Mínimo 6 caracteres"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="block text-sm font-medium text-txt"
            >
              Confirmar contraseña
            </label>
            <input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={inputClass}
              placeholder="Repite tu contraseña"
            />
          </div>

          {formError && (
            <div className="rounded-lg bg-err-soft border border-err-border p-4">
              <p className="text-sm text-err-text">{formError}</p>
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
              "Crear cuenta"
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-txt-2">
          ¿Ya tienes cuenta?{" "}
          <Link
            href="/login"
            className="text-brand-soft-text hover:text-brand font-medium transition-colors"
          >
            Inicia sesión
          </Link>
        </p>
      </div>
    </div>
  );
}
