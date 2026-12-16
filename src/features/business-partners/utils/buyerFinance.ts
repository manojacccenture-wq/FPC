export function todayIsoDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function formatBuyerDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'B'
  );
}

export function buyerDuesTone(duesStatus: string): 'danger' | 'warning' | 'success' {
  if (duesStatus === 'Overdue') return 'danger';
  if (duesStatus === 'Due soon') return 'warning';
  return 'success';
}

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  const apiErr = err as { data?: { message?: string; detail?: string; title?: string } };
  return apiErr?.data?.message || apiErr?.data?.detail || apiErr?.data?.title || fallback;
}
