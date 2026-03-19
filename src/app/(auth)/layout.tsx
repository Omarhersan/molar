export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-gray-100">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="mt-6 text-center text-3xl font-bold text-gray-900">Molar</h2>
        <p className="mt-2 text-center text-sm text-gray-600">Sistema de Gesti&oacute;n Dental</p>
      </div>
      <div className="mt-8">{children}</div>
    </div>
  );
}
