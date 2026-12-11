import { Wallet, ArrowDownRight, ArrowUpRight, PiggyBank } from "lucide-react";
import { Link } from "react-router-dom";
import CurrencyAmount from "./CurrencyAmount";

export default function KPICards({
  totalIncome = 0,
  totalExpenses = 0,
  changes = {},
  upiCapturedCount = 0,
  upiNeedsReviewCount = 0,
}) {
  const netBalance = totalIncome - totalExpenses;
  const savings = Math.max(netBalance, 0);

  const cards = [
    {
      title: "Total Balance",
      value: netBalance,
      change: changes.balance,
      isPositive: netBalance >= 0,
      icon: Wallet,
      color: "from-indigo-500/20 to-indigo-600/10 text-indigo-400 border-indigo-500/30",
    },
    {
      title: "Total Income",
      value: totalIncome,
      change: changes.income,
      isPositive: true,
      icon: ArrowDownRight,
      color: "from-emerald-500/20 to-emerald-600/10 text-emerald-400 border-emerald-500/30",
    },
    {
      title: "Total Expenses",
      value: totalExpenses,
      change: changes.expenses,
      isPositive: false,
      icon: ArrowUpRight,
      color: "from-rose-500/20 to-rose-600/10 text-rose-400 border-rose-500/30",
    },
    {
      title: "Savings",
      value: savings,
      change: changes.savings,
      isPositive: true,
      icon: PiggyBank,
      color: "from-sky-500/20 to-sky-600/10 text-sky-400 border-sky-500/30",
    },
    {
      title: "Auto-Detected UPI",
      value: upiCapturedCount,
      icon: ArrowDownRight,
      color: "from-indigo-500/20 to-indigo-600/10 text-indigo-300 border-indigo-500/30",
      isUpi: true,
    },
  ];

  return (
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon;
        const changeLabel = card.change === null || card.change === undefined
          ? "No prior data"
          : <><span className="tabular-nums">{card.change > 0 ? "+" : ""}{card.change}%</span> vs last month</>;

        return (
          <div key={card.title} className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-[#12151e] p-4">
            <div>
              <p className="text-xs text-slate-400 font-medium mb-1">{card.title}</p>
              <h3 className="mb-1 text-xl font-bold text-white">
                {card.isUpi ? <span className="tabular-nums">{card.value}</span> : <CurrencyAmount amount={card.value} />}
              </h3>
              {card.isUpi ? (
                <Link
                  to="/transactions?needsReview=true"
                  className="text-[11px] font-medium text-amber-400 hover:text-amber-300"
                >
                  <span className="tabular-nums">{upiNeedsReviewCount}</span> needs review · View
                </Link>
              ) : (
                <p className={`tabular-nums text-[11px] font-medium ${card.isPositive ? "text-emerald-400" : "text-rose-400"}`}>
                  {changeLabel}
                </p>
              )}
            </div>
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.color} border flex items-center justify-center`}>
              <Icon size={20} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
