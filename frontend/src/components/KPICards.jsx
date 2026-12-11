import { Wallet, ArrowDownRight, ArrowUpRight, PiggyBank } from "lucide-react";

export default function KPICards({ totalIncome = 0, totalExpenses = 0 }) {
  const netBalance = totalIncome - totalExpenses;
  const savings = totalIncome > totalExpenses ? totalIncome - totalExpenses : 0;

  const cards = [
    {
      title: "Total Balance",
      value: `₹${netBalance.toLocaleString('en-IN')}`,
      change: "+12.5% vs last month",
      isPositive: netBalance >= 0,
      icon: Wallet,
      color: "from-indigo-500/20 to-indigo-600/10 text-indigo-400 border-indigo-500/30",
    },
    {
      title: "Total Income",
      value: `₹${totalIncome.toLocaleString('en-IN')}`,
      change: "+8.3% vs last month",
      isPositive: true,
      icon: ArrowDownRight,
      color: "from-emerald-500/20 to-emerald-600/10 text-emerald-400 border-emerald-500/30",
    },
    {
      title: "Total Expenses",
      value: `₹${totalExpenses.toLocaleString('en-IN')}`,
      change: "+15.7% vs last month",
      isPositive: false,
      icon: ArrowUpRight,
      color: "from-rose-500/20 to-rose-600/10 text-rose-400 border-rose-500/30",
    },
    {
      title: "Savings",
      value: `₹${savings.toLocaleString('en-IN')}`,
      change: "+6.2% vs last month",
      isPositive: true,
      icon: PiggyBank,
      color: "from-sky-500/20 to-sky-600/10 text-sky-400 border-sky-500/30",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {cards.map((card, i) => {
        const Icon = card.icon;
        return (
          <div key={i} className="bg-[#12151e] p-4 rounded-xl border border-slate-800 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 font-medium mb-1">{card.title}</p>
              <h3 className="text-xl font-bold text-white mb-1">{card.value}</h3>
              <p className={`text-[11px] font-medium ${card.isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                {card.change}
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