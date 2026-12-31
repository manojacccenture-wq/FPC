/**
 * Escapes a single CSV field by wrapping in quotes and doubling embedded quotes.
 */
export function quoteCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function toCsvContent(headers: string[], rows: string[][]): string {
  return [headers, ...rows]
    .map((line) => line.map((cell) => quoteCsvCell(cell)).join(','))
    .join('\n');
}

export function downloadCsvFile(fileName: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
