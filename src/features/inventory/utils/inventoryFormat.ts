export function formatInventoryQuantity(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 3,
  }).format(safe);
}

export function formatInventoryDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function inventoryMovementTone(type: string): string {
  if (type === 'StockIn') return 'is-in';
  if (type === 'StockOut') return 'is-out';
  return 'is-transfer';
}
