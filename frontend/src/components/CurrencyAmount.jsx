export default function CurrencyAmount({ amount, className = "" }) {
  const formattedAmount = Number(amount || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

  return (
    <span className={`tabular-nums ${className}`.trim()}>
      <span className="mr-0.5 text-[0.8em] font-normal text-slate-400">₹</span>
      {formattedAmount}
    </span>
  );
}
