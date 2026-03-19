export function getStatusBadgeClass(status: string): string {
  const map: Record<string, string> = {
    programada: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
    confirmada: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    completada: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
    cancelada: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    no_asistio: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  };
  return map[status] || map.programada;
}

export function getStatusDot(status: string): string {
  const map: Record<string, string> = {
    programada: 'bg-blue-500',
    confirmada: 'bg-green-500',
    completada: 'bg-gray-500',
    cancelada: 'bg-red-500',
    no_asistio: 'bg-red-400',
  };
  return map[status] || map.programada;
}
