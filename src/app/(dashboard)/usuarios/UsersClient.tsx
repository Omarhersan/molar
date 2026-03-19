"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type FormEvent,
} from "react";
import { toast } from "@/lib/toast";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface User {
  id: string;
  nombre: string;
  apellidos: string;
  email: string;
  telefono?: string;
  rol: string;
  estado: "activo" | "inactivo";
  last_sign_in_at?: string;
  created_at: string;
}

interface Props {
  initialUsers: User[];
  initialCount: number;
  currentUserRole: string;
  organizationId: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ROLE_LABELS: Record<string, string> = {
  owner: "Propietario",
  admin: "Administrador",
  doctor: "Doctor",
  recepcion: "Recepcionista",
  contador: "Contador",
};

const ROLE_BADGE: Record<string, string> = {
  owner: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  admin: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  doctor: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  contador: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  recepcion: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300",
};

const STATUS_BADGE: Record<string, string> = {
  activo: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  inactivo: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

const ROLE_PERMISSIONS: Record<string, string> = {
  owner: "Acceso total al sistema. Puede gestionar usuarios, configuraciones, facturación y todos los módulos clínicos y administrativos.",
  admin: "Acceso completo a módulos administrativos y clínicos. Puede gestionar usuarios, agenda, pacientes, caja, catálogo, presupuestos y reportes.",
  doctor: "Acceso a agenda de doctor, pacientes (vista clínica), tratamientos y evoluciones. Puede firmar con NIP.",
  recepcion: "Acceso a agenda, pacientes, caja, catálogo, presupuestos y reportes. No puede gestionar usuarios ni configuraciones del sistema.",
  contador: "Acceso al dashboard contable y reportes financieros. Vista de solo lectura sobre datos fiscales de pacientes.",
};

const PAGE_SIZE = 20;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(iso?: string | null): string {
  if (!iso) return "\u2014";
  return new Date(iso).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "Nunca";
  return new Date(iso).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function RoleBadge({ rol }: { rol: string }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${ROLE_BADGE[rol] || "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300"}`}
    >
      {ROLE_LABELS[rol] || rol}
    </span>
  );
}

function StatusBadge({ estado }: { estado: string }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_BADGE[estado] || "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300"}`}
    >
      {estado === "activo" ? "Activo" : "Inactivo"}
    </span>
  );
}

// ---------------------------------------------------------------------------
// UsersTable
// ---------------------------------------------------------------------------

function UsersTable({
  users,
  loading,
  onSelect,
}: {
  users: User[];
  loading: boolean;
  onSelect: (u: User) => void;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <svg
          className="animate-spin h-8 w-8 text-blue-500"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="text-center py-16 text-gray-500 dark:text-gray-400">
        <svg
          className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-600"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
        <p className="mt-2 text-sm">No se encontraron usuarios</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
        <thead className="bg-gray-50 dark:bg-gray-800">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Usuario
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Email
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Rol
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Estado
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Último acceso
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Creado
            </th>
          </tr>
        </thead>
        <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
          {users.map((user) => (
            <tr
              key={user.id}
              onClick={() => onSelect(user)}
              className="hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors"
            >
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="flex items-center">
                  <div className="h-8 w-8 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-blue-700 dark:text-blue-300 font-medium text-sm">
                    {user.nombre?.charAt(0) || ""}
                    {user.apellidos?.charAt(0) || ""}
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      {user.nombre} {user.apellidos}
                    </p>
                    {user.telefono && (
                      <p className="text-xs text-gray-500 dark:text-gray-400">{user.telefono}</p>
                    )}
                  </div>
                </div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                {user.email}
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <RoleBadge rol={user.rol} />
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <StatusBadge estado={user.estado} />
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                {formatDateTime(user.last_sign_in_at)}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                {formatDate(user.created_at)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

function Pagination({
  currentPage,
  totalPages,
  total,
  onPage,
}: {
  currentPage: number;
  totalPages: number;
  total: number;
  onPage: (p: number) => void;
}) {
  if (totalPages <= 1) return null;

  const start = (currentPage - 1) * PAGE_SIZE + 1;
  const end = Math.min(currentPage * PAGE_SIZE, total);

  return (
    <div className="flex items-center justify-between px-6 py-3 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700">
      <p className="text-sm text-gray-700 dark:text-gray-300">
        Mostrando <span className="font-medium">{start}</span> a{" "}
        <span className="font-medium">{end}</span> de{" "}
        <span className="font-medium">{total}</span> usuarios
      </p>
      <div className="flex gap-2">
        <button
          onClick={() => onPage(currentPage - 1)}
          disabled={currentPage <= 1}
          className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:hover:bg-gray-800 dark:text-gray-300"
        >
          Anterior
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1)
          .filter(
            (p) =>
              p === 1 ||
              p === totalPages ||
              Math.abs(p - currentPage) <= 1
          )
          .reduce<(number | string)[]>((acc, p, i, arr) => {
            if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push("...");
            acc.push(p);
            return acc;
          }, [])
          .map((item, i) =>
            typeof item === "string" ? (
              <span key={`ellipsis-${i}`} className="px-2 py-1 text-gray-400 dark:text-gray-500">
                ...
              </span>
            ) : (
              <button
                key={item}
                onClick={() => onPage(item)}
                className={`px-3 py-1 text-sm border rounded-md ${
                  item === currentPage
                    ? "bg-blue-600 text-white border-blue-600"
                    : "border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800 dark:text-gray-300"
                }`}
              >
                {item}
              </button>
            )
          )}
        <button
          onClick={() => onPage(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:hover:bg-gray-800 dark:text-gray-300"
        >
          Siguiente
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// CreateUserModal
// ---------------------------------------------------------------------------

function CreateUserModal({
  open,
  onClose,
  currentUserRole,
  onCreated,
}: {
  open: boolean;
  currentUserRole: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState({
    nombre: "",
    apellidos: "",
    email: "",
    telefono: "",
    password: "",
    rol: "recepcion",
  });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Reset form when opening
  useEffect(() => {
    if (open) {
      setForm({
        nombre: "",
        apellidos: "",
        email: "",
        telefono: "",
        password: "",
        rol: "recepcion",
      });
      setErrors({});
      setSaving(false);
    }
  }, [open]);

  const availableRoles = (() => {
    const roles: { value: string; label: string }[] = [
      { value: "recepcion", label: "Recepcionista" },
      { value: "doctor", label: "Doctor" },
      { value: "contador", label: "Contador" },
    ];
    if (currentUserRole === "owner") {
      roles.push({ value: "admin", label: "Administrador" });
    }
    return roles;
  })();

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!form.nombre.trim()) e.nombre = "Nombre requerido";
    if (!form.apellidos.trim()) e.apellidos = "Apellidos requeridos";
    if (!form.email.trim()) e.email = "Email requerido";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = "Email inválido";
    if (!form.password) e.password = "Contraseña requerida";
    else if (form.password.length < 6)
      e.password = "Mínimo 6 caracteres";
    if (!form.rol) e.rol = "Rol requerido";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: form.nombre.trim(),
          apellidos: form.apellidos.trim(),
          email: form.email.trim().toLowerCase(),
          telefono: form.telefono.trim() || undefined,
          password: form.password,
          rol: form.rol,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Error al crear usuario");
        setSaving(false);
        return;
      }
      toast.success("Usuario creado exitosamente");
      onCreated();
      onClose();
    } catch {
      toast.error("Error de conexión");
      setSaving(false);
    }
  }

  function handleDialogClose() {
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={handleDialogClose}
      className="rounded-lg shadow-xl p-0 w-full max-w-lg backdrop:bg-black/50 bg-white dark:bg-gray-800"
    >
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Crear Usuario
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Nombre */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Nombre *
            </label>
            <input
              type="text"
              value={form.nombre}
              onChange={(e) =>
                setForm((f) => ({ ...f, nombre: e.target.value }))
              }
              className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white ${errors.nombre ? "border-red-500" : "border-gray-300 dark:border-gray-600"}`}
              placeholder="Nombre"
            />
            {errors.nombre && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.nombre}</p>
            )}
          </div>

          {/* Apellidos */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Apellidos *
            </label>
            <input
              type="text"
              value={form.apellidos}
              onChange={(e) =>
                setForm((f) => ({ ...f, apellidos: e.target.value }))
              }
              className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white ${errors.apellidos ? "border-red-500" : "border-gray-300 dark:border-gray-600"}`}
              placeholder="Apellidos"
            />
            {errors.apellidos && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.apellidos}</p>
            )}
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Email *
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) =>
                setForm((f) => ({ ...f, email: e.target.value }))
              }
              className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white ${errors.email ? "border-red-500" : "border-gray-300 dark:border-gray-600"}`}
              placeholder="usuario@clinica.com"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.email}</p>
            )}
          </div>

          {/* Teléfono */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Teléfono
            </label>
            <input
              type="tel"
              value={form.telefono}
              onChange={(e) =>
                setForm((f) => ({ ...f, telefono: e.target.value }))
              }
              className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white"
              placeholder="(opcional)"
            />
          </div>

          {/* Contraseña */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Contraseña *
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) =>
                setForm((f) => ({ ...f, password: e.target.value }))
              }
              className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white ${errors.password ? "border-red-500" : "border-gray-300 dark:border-gray-600"}`}
              placeholder="Mínimo 6 caracteres"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.password}</p>
            )}
          </div>

          {/* Rol */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Rol *
            </label>
            <select
              value={form.rol}
              onChange={(e) =>
                setForm((f) => ({ ...f, rol: e.target.value }))
              }
              className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white ${errors.rol ? "border-red-500" : "border-gray-300 dark:border-gray-600"}`}
            >
              {availableRoles.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            {errors.rol && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.rol}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? "Creando..." : "Crear Usuario"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

// ---------------------------------------------------------------------------
// ChangePasswordModal
// ---------------------------------------------------------------------------

function ChangePasswordModal({
  open,
  userId,
  userName,
  onClose,
}: {
  open: boolean;
  userId: string;
  userName: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      setPassword("");
      setConfirm("");
      setError("");
      setSaving(false);
    }
  }, [open]);

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError("");

    if (!password) {
      setError("La contraseña es requerida");
      return;
    }
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres");
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Error al cambiar contraseña");
        setSaving(false);
        return;
      }
      toast.success("Contraseña actualizada exitosamente");
      onClose();
    } catch {
      toast.error("Error de conexión");
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="rounded-lg shadow-xl p-0 w-full max-w-md backdrop:bg-black/50 bg-white dark:bg-gray-800"
    >
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Cambiar Contraseña
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          Nueva contraseña para <span className="font-medium text-gray-900 dark:text-white">{userName}</span>
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Nueva Contraseña
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white"
              placeholder="Mínimo 6 caracteres"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Confirmar Contraseña
            </label>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white"
              placeholder="Repite la contraseña"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? "Guardando..." : "Cambiar Contraseña"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

// ---------------------------------------------------------------------------
// UserDetailPanel
// ---------------------------------------------------------------------------

function UserDetailPanel({
  user,
  currentUserRole,
  onClose,
  onUpdated,
  onChangePassword,
}: {
  user: User;
  currentUserRole: string;
  onClose: () => void;
  onUpdated: () => void;
  onChangePassword: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    nombre: user.nombre,
    apellidos: user.apellidos,
    email: user.email,
    telefono: user.telefono || "",
    rol: user.rol,
  });
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);

  const canManage = currentUserRole !== "recepcion";

  // Sync form when user changes
  useEffect(() => {
    setForm({
      nombre: user.nombre,
      apellidos: user.apellidos,
      email: user.email,
      telefono: user.telefono || "",
      rol: user.rol,
    });
    setEditing(false);
  }, [user.id, user.nombre, user.apellidos, user.email, user.telefono, user.rol]);

  const editableRoles = (() => {
    const roles: { value: string; label: string }[] = [
      { value: "recepcion", label: "Recepcionista" },
      { value: "doctor", label: "Doctor" },
      { value: "contador", label: "Contador" },
    ];
    if (currentUserRole === "owner") {
      roles.push({ value: "admin", label: "Administrador" });
    }
    return roles;
  })();

  async function handleSave() {
    setSaving(true);
    try {
      const payload: Record<string, string> = {};
      if (form.nombre.trim() !== user.nombre)
        payload.nombre = form.nombre.trim();
      if (form.apellidos.trim() !== user.apellidos)
        payload.apellidos = form.apellidos.trim();
      if (form.email.trim().toLowerCase() !== user.email)
        payload.email = form.email.trim().toLowerCase();
      if ((form.telefono || "") !== (user.telefono || ""))
        payload.telefono = form.telefono.trim();
      if (form.rol !== user.rol) payload.rol = form.rol;

      if (Object.keys(payload).length === 0) {
        setEditing(false);
        setSaving(false);
        return;
      }

      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Error al actualizar");
        setSaving(false);
        return;
      }
      toast.success("Usuario actualizado");
      setEditing(false);
      onUpdated();
    } catch {
      toast.error("Error de conexión");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus() {
    const newEstado = user.estado === "activo" ? "inactivo" : "activo";
    const action =
      newEstado === "inactivo" ? "desactivar" : "activar";
    if (
      !window.confirm(
        `¿Estás seguro de ${action} a ${user.nombre} ${user.apellidos}?`
      )
    )
      return;

    setToggling(true);
    try {
      if (newEstado === "inactivo") {
        // Use DELETE for deactivation (bans user in auth)
        const res = await fetch(`/api/users/${user.id}`, {
          method: "DELETE",
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || "Error al desactivar");
          setToggling(false);
          return;
        }
        if (data.warning) toast.warning(data.warning);
        toast.success("Usuario desactivado");
      } else {
        // Reactivate via PATCH
        const res = await fetch(`/api/users/${user.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ estado: "activo" }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || "Error al activar");
          setToggling(false);
          return;
        }
        toast.success("Usuario activado");
      }
      onUpdated();
    } catch {
      toast.error("Error de conexión");
    } finally {
      setToggling(false);
    }
  }

  // Don't allow editing owner role if current user is not owner
  const canEditRole =
    currentUserRole === "owner" || user.rol !== "owner";

  return (
    <div className="fixed inset-y-0 right-0 w-full max-w-md bg-white dark:bg-gray-800 shadow-2xl z-50 flex flex-col transform transition-transform duration-300 ease-in-out">
      {/* Header */}
      <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          Detalle de Usuario
        </h2>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
        >
          <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {/* Avatar & Name */}
        <div className="flex items-center mb-6">
          <div className="h-16 w-16 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-blue-700 dark:text-blue-300 font-bold text-xl">
            {user.nombre?.charAt(0) || ""}
            {user.apellidos?.charAt(0) || ""}
          </div>
          <div className="ml-4">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">
              {user.nombre} {user.apellidos}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <RoleBadge rol={user.rol} />
              <StatusBadge estado={user.estado} />
            </div>
          </div>
        </div>

        {/* Info / Edit Form */}
        {editing ? (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Nombre
              </label>
              <input
                type="text"
                value={form.nombre}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nombre: e.target.value }))
                }
                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Apellidos
              </label>
              <input
                type="text"
                value={form.apellidos}
                onChange={(e) =>
                  setForm((f) => ({ ...f, apellidos: e.target.value }))
                }
                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((f) => ({ ...f, email: e.target.value }))
                }
                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Teléfono
              </label>
              <input
                type="tel"
                value={form.telefono}
                onChange={(e) =>
                  setForm((f) => ({ ...f, telefono: e.target.value }))
                }
                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white"
              />
            </div>
            {canEditRole && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Rol
                </label>
                <select
                  value={form.rol}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, rol: e.target.value }))
                  }
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white"
                >
                  {editableRoles.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "Guardando..." : "Guardar"}
              </button>
              <button
                onClick={() => {
                  setEditing(false);
                  setForm({
                    nombre: user.nombre,
                    apellidos: user.apellidos,
                    email: user.email,
                    telefono: user.telefono || "",
                    rol: user.rol,
                  });
                }}
                className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Email</dt>
              <dd className="mt-1 text-sm text-gray-900 dark:text-white">{user.email}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Teléfono</dt>
              <dd className="mt-1 text-sm text-gray-900 dark:text-white">
                {user.telefono || "\u2014"}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Rol</dt>
              <dd className="mt-1">
                <RoleBadge rol={user.rol} />
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Permisos</dt>
              <dd className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                {ROLE_PERMISSIONS[user.rol] || "Sin descripción de permisos disponible."}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Estado</dt>
              <dd className="mt-1">
                <StatusBadge estado={user.estado} />
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Último acceso
              </dt>
              <dd className="mt-1 text-sm text-gray-900 dark:text-white">
                {formatDateTime(user.last_sign_in_at)}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Creado</dt>
              <dd className="mt-1 text-sm text-gray-900 dark:text-white">
                {formatDate(user.created_at)}
              </dd>
            </div>
          </div>
        )}
      </div>

      {/* Actions Footer — hidden for recepcion role */}
      {!editing && canManage && (
        <div className="border-t border-gray-200 dark:border-gray-700 p-6 space-y-3">
          <button
            onClick={() => setEditing(true)}
            className="w-full px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
          >
            Editar Usuario
          </button>
          <button
            onClick={onChangePassword}
            className="w-full px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600"
          >
            Cambiar Contraseña
          </button>
          <button
            onClick={handleToggleStatus}
            disabled={toggling}
            className={`w-full px-4 py-2 text-sm font-medium rounded-md border disabled:opacity-50 ${
              user.estado === "activo"
                ? "text-red-700 dark:text-red-400 border-red-300 dark:border-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                : "text-green-700 dark:text-green-400 border-green-300 dark:border-green-700 hover:bg-green-50 dark:hover:bg-green-900/20"
            }`}
          >
            {toggling
              ? "Procesando..."
              : user.estado === "activo"
                ? "Desactivar Usuario"
                : "Activar Usuario"}
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// UsersClient (main)
// ---------------------------------------------------------------------------

export function UsersClient({
  initialUsers,
  initialCount,
  currentUserRole,
}: Props) {
  const [users, setUsers] = useState<User[]>(initialUsers);
  const [total, setTotal] = useState(initialCount);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordUserId, setPasswordUserId] = useState("");
  const [passwordUserName, setPasswordUserName] = useState("");

  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const canManage = currentUserRole !== "recepcion";

  // Fetch users from API
  const fetchUsers = useCallback(
    async (page: number, search: string, role: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        if (search) params.set("search", search);
        if (role) params.set("role", role);

        const res = await fetch(`/api/users?${params}`);
        const data = await res.json();
        if (res.ok) {
          setUsers(data.users || []);
          setTotal(data.total || 0);
        } else {
          toast.error(data.error || "Error al cargar usuarios");
        }
      } catch {
        toast.error("Error de conexión");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Re-fetch when page or role changes
  useEffect(() => {
    // Skip initial load (we already have server-side data)
    if (currentPage === 1 && !searchTerm && !roleFilter) return;
    fetchUsers(currentPage, searchTerm, roleFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, roleFilter]);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setCurrentPage(1);
      fetchUsers(1, searchTerm, roleFilter);
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm]);

  function handleRefresh() {
    fetchUsers(currentPage, searchTerm, roleFilter);
  }

  function handleUserSelect(user: User) {
    setSelectedUser(user);
  }

  function handleClosePanel() {
    setSelectedUser(null);
  }

  function handleUserUpdated() {
    handleRefresh();
    // Refresh selected user data
    if (selectedUser) {
      fetch(`/api/users/${selectedUser.id}`)
        .then((res) => res.json())
        .then((data) => {
          if (data && !data.error) setSelectedUser(data);
          else setSelectedUser(null);
        })
        .catch(() => setSelectedUser(null));
    }
  }

  function handleUserCreated() {
    setCurrentPage(1);
    setSearchTerm("");
    setRoleFilter("");
    fetchUsers(1, "", "");
  }

  function handleOpenPasswordModal() {
    if (!selectedUser) return;
    setPasswordUserId(selectedUser.id);
    setPasswordUserName(`${selectedUser.nombre} ${selectedUser.apellidos}`);
    setShowPasswordModal(true);
  }

  // Close panel on Escape
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (showPasswordModal) return;
        if (showCreateModal) return;
        setSelectedUser(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showPasswordModal, showCreateModal]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Usuarios</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {total} usuario{total !== 1 ? "s" : ""} registrado
            {total !== 1 ? "s" : ""}
          </p>
        </div>
        {canManage && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 shadow-sm"
          >
            <svg
              className="h-4 w-4 mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            Nuevo Usuario
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-4 flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre, apellidos o email..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white dark:placeholder-gray-400"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            )}
          </div>

          {/* Role Filter */}
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 dark:text-white"
          >
            <option value="">Todos los roles</option>
            <option value="owner">Propietario</option>
            <option value="admin">Administrador</option>
            <option value="doctor">Doctor</option>
            <option value="recepcion">Recepcionista</option>
            <option value="contador">Contador</option>
          </select>
        </div>

        {/* Table */}
        <UsersTable
          users={users}
          loading={loading}
          onSelect={handleUserSelect}
        />

        {/* Pagination */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          total={total}
          onPage={setCurrentPage}
        />
      </div>

      {/* Detail Panel (Overlay) */}
      {selectedUser && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/30 z-40"
            onClick={handleClosePanel}
          />
          <UserDetailPanel
            user={selectedUser}
            currentUserRole={currentUserRole}
            onClose={handleClosePanel}
            onUpdated={handleUserUpdated}
            onChangePassword={handleOpenPasswordModal}
          />
        </>
      )}

      {/* Create Modal */}
      {canManage && (
        <CreateUserModal
          open={showCreateModal}
          currentUserRole={currentUserRole}
          onClose={() => setShowCreateModal(false)}
          onCreated={handleUserCreated}
        />
      )}

      {/* Change Password Modal */}
      {canManage && (
        <ChangePasswordModal
          open={showPasswordModal}
          userId={passwordUserId}
          userName={passwordUserName}
          onClose={() => setShowPasswordModal(false)}
        />
      )}
    </div>
  );
}
