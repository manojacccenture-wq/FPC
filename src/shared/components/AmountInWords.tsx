export interface AmountInWordsProps {
  words: string;
  label?: string;
  className?: string;
}

export function AmountInWords({
  words,
  label = 'Amount in words:',
  className = '',
}: AmountInWordsProps) {
  if (!words) return null;
  return (
    <p className={`text-xs italic text-slate-600 ${className}`}>
      {label ? <span className="font-medium not-italic text-slate-700">{label} </span> : null}
      {words}
    </p>
  );
}
