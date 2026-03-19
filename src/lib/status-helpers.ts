export function getStatusBadgeClass(status: string): string {
  const map: Record<string, string> = {
    programada: 'bg-info-soft text-info-text',
    confirmada: 'bg-ok-soft text-ok-text',
    completada: 'bg-surface-inset text-txt',
    cancelada: 'bg-err-soft text-err-text',
    no_asistio: 'bg-err-soft text-err-text',
  };
  return map[status] || map.programada;
}

const STATUS_ABBR: Record<string, string> = {
  programada: "Pend",
  confirmada: "Conf",
  completada: "Comp",
  cancelada: "Canc",
  no_asistio: "N/A",
};

export function getStatusAbbr(status: string): string {
  return STATUS_ABBR[status] || status;
}

export function getStatusDot(status: string): string {
  const map: Record<string, string> = {
    programada: 'bg-info',
    confirmada: 'bg-ok',
    completada: 'bg-txt-2',
    cancelada: 'bg-err',
    no_asistio: 'bg-err',
  };
  return map[status] || map.programada;
}
