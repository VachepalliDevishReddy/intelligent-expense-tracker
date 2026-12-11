import { Wallet, ArrowDownRight, ArrowUpRight, PiggyBank } from "lucide-react";

export default function KPICards({ totalIncome = 0, totalExpenses = 0, changes = {} }) {
  const netBalance = totalIncome - totalExpenses;
  const savings = Math.max(netBalance, 0);

  const cards = [
    {
      title: "Total Balance",
      value: `₹${netBalance.toLocaleString("en-IN")}`,
      change: changes.balance,
      isPositive: netBalance >= 0,
      icon: Wallet,
      color: "from-indigo-500/20 to-indigo-600/10 text-indigo-400 border-indigo-500/30",
    },
    {
      title: "Total Income",
      value: `₹${totalIncome.toLocaleString("en-IN")}`,
      change: changes.income,
      isPositive: true,
      icon: ArrowDownRight,
      color: "from-emerald-500/20 to-emerald-600/10 text-emerald-400 border-emerald-500/30",
    },
    {
      title: "Total Expenses",
      value: `₹${totalExpenses.toLocaleString("en-IN")}`,
      change: changes.expenses,
      isPositive: false,
      icon: ArrowUpRight,
      color: "from-rose-500/20 to-rose-600/10 text-rose-400 border-rose-500/30",
    },
    {
      title: "Savings",
      value: `₹${savings.toLocaleString("en-IN")}`,
      change: changes.savings,
      isPositive: true,
      icon: PiggyBank,
      color: "from-sky-500/20 to-sky-600/10 text-sky-400 border-sky-500/30",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {cards.map((card) => {
        const Icon = card.icon;
        const changeLabel = card.change === null || card.change === undefined
          ? "No prior data"
          : `${card.change > 0 ? "+" : ""}${card.change}% vs last month`;

        return (
          <div key={card.title} className="bg-[#12151e] p-4 rounded-xl border border-slate-800 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 font-medium mb-1">{card.title}</p>
              <h3 className="text-xl font-bold text-white mb-1">{card.value}</h3>
              <p className={`text-[11px] font-medium ${card.isPositive ? "text-emerald-400" : "text-rose-400"}`}>
                {changeLabel}
              </p>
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
