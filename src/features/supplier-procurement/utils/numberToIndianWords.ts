const ONES: ReadonlyArray<string> = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS: ReadonlyArray<string> = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

const SCALE_GROUPS: ReadonlyArray<{ divisor: number; label: string }> = [
  { divisor: 10_000_000, label: 'Crore' },
  { divisor: 100_000, label: 'Lakh' },
  { divisor: 1_000, label: 'Thousand' },
  { divisor: 100, label: 'Hundred' },
];

function twoDigitsToWords(value: number): string {
  if (value < 20) return ONES[value] ?? '';
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return `${TENS[tens] ?? ''}${ones ? ` ${ONES[ones]}` : ''}`.trim();
}

function integerToWords(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return 'Zero';
  let remaining = Math.floor(value);
  const parts: string[] = [];

  for (const group of SCALE_GROUPS) {
    if (remaining >= group.divisor) {
      const count = Math.floor(remaining / group.divisor);
      remaining %= group.divisor;
      if (group.divisor === 100) {
        parts.push(`${ONES[count] ?? ''} Hundred`.trim());
      } else {
        parts.push(`${integerToWords(count)} ${group.label}`.trim());
      }
    }
  }

  if (remaining > 0) {
    parts.push(twoDigitsToWords(remaining));
  }

  return parts.join(' ').trim();
}

/**
 * Display-only Indian numbering words. The backend recomputes authoritative
 * amount-in-words on PO creation; this helper keeps the checkout preview aligned.
 */
export function amountToIndianWords(amount: number): string {
  const safe = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);
  const rupeeWords = `Rupees ${integerToWords(rupees)}`;
  if (paise <= 0) return `${rupeeWords} Only`;
  return `${rupeeWords} and ${twoDigitsToWords(paise)} Paise Only`;
}
