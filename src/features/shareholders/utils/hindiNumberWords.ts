const HINDI_UNITS: Record<number, string> = {
  0: 'शून्य',
  1: 'एक',
  2: 'दो',
  3: 'तीन',
  4: 'चार',
  5: 'पाँच',
  6: 'छह',
  7: 'सात',
  8: 'आठ',
  9: 'नौ',
  10: 'दस',
  11: 'ग्यारह',
  12: 'बारह',
  13: 'तेरह',
  14: 'चौदह',
  15: 'पंद्रह',
  16: 'सोलह',
  17: 'सत्रह',
  18: 'अठारह',
  19: 'उन्नीस',
  20: 'बीस',
  25: 'पच्चीस',
  30: 'तीस',
  40: 'चालीस',
  50: 'पचास',
  60: 'साठ',
  70: 'सत्तर',
  80: 'अस्सी',
  90: 'नब्बे',
  100: 'एक सौ',
  200: 'दो सौ',
  500: 'पाँच सौ',
  1000: 'एक हजार',
};

/**
 * Converts a rupee face value into Hindi words for the Share Certificate face-value pill.
 * Falls back cleanly to formatted numeric INR if an uncommon fractional value is configured.
 */
export function formatFaceValueInHindiWords(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) {
    return '';
  }

  const whole = Math.floor(amount);
  const hasPaise = Math.abs(amount - whole) > 0.001;
  if (!hasPaise && HINDI_UNITS[whole]) {
    return `${HINDI_UNITS[whole]} रूपये`;
  }

  return `${amount.toFixed(2)} रूपये`;
}
