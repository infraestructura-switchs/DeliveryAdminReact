const statusLabels: Record<string, string> = {
  pending: 'Pendiente', asignado: 'Asignado', processing: 'En proceso',
  completed: 'Completado', cancelled: 'Cancelado',
};

export function reportStatusLabel(status: string): string {
  return statusLabels[status.toLowerCase()] ?? status;
}

export const reportNumber = (value: number) => new Intl.NumberFormat('es-CO').format(value);
export const reportMoney = (value: string | number) => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(Number(value));
