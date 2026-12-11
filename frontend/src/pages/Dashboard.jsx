import { useEffect, useState, useMemo } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts";
import { AlertCircle, Bot, Plus, Trash2 } from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import KPICards from "../components/KPICards";
import CurrencyAmount from "../components/CurrencyAmount";
import API from "../api";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];
const getMonthRange = (offset, now = new Date()) => ({
  start: new Date(now.getFullYear(), now.getMonth() + offset, 1),
  end: new Date(now.getFullYear(), now.getMonth() + offset + 1, 1),
});

const getTransactionTotals = (items) => items.reduce((totals, transaction) => {
  const amount = Number(transaction.amount || 0);
  if (transaction.type === "income") totals.income += amount;
  if (transaction.type === "expense") totals.expenses += amount;
  return totals;
}, { income: 0, expenses: 0 });

const getPercentChange = (current, previous) => (
  previous === 0 ? null : Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10
);

export default function Dashboard() {
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState("");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("expense");
  const [category, setCategory] = useState("General");
  const [period, setPeriod] = useState("thisMonth");
  const [aiInsights, setAiInsights] = useState(null);
  const [aiError, setAiError] = useState("");
  const [loadingAi, setLoadingAi] = useState(true);
  const [aiRefresh, setAiRefresh] = useState(0);

  const fetchTransactions = async () => {
    try {
      const { data } = await API.get("/transactions");
      setTransactions(data);
    } catch (error) {
      console.error("Failed to fetch transactions", error);
    }
  };

  useEffect(() => {
    let active = true;
    API.get("/transactions")
      .then(({ data }) => {
        if (active) setTransactions(data);
      })
      .catch((error) => {
        if (active) console.error("Failed to fetch transactions", error);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    API.get("/categories")
      .then(({ data }) => {
        if (active) {
          setCategories(data);
          setCategoryError("");
        }
      })
      .catch((error) => {
        if (active) setCategoryError(error.response?.data?.message || error.message);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!title || !amount) return;
    try {
      await API.post("/transactions", { title, amount: Number(amount), type, category });
      setTitle("");
      setAmount("");
      setCategory("General");
      setAiInsights(null);
      setLoadingAi(true);
      fetchTransactions();
    } catch {
      alert("Failed to add transaction");
    }
  };

  const handleDelete = async (id) => {
    try {
      await API.delete(`/transactions/${id}`);
      setAiInsights(null);
      setLoadingAi(true);
      fetchTransactions();
    } catch {
      alert("Failed to delete transaction");
    }
  };

  const fetchAiInsights = () => {
    setLoadingAi(true);
    setAiError("");
    setAiInsights(null);
    setAiRefresh((refresh) => refresh + 1);
  };

  useEffect(() => {
    let active = true;
    API.post("/ai/analyze")
      .then(({ data }) => {
        if (active) setAiInsights(data);
      })
      .catch((err) => {
        if (active) setAiError(err.response?.data?.message || err.message);
      })
      .finally(() => {
        if (active) setLoadingAi(false);
      });

    return () => {
      active = false;
    };
  }, [transactions, aiRefresh]);

  const dashboardTransactions = useMemo(() => {
    if (period === "allTime") return transactions;
    const now = new Date();
    const range = getMonthRange(period === "lastMonth" ? -1 : 0, now);
    return transactions.filter((transaction) => {
      const date = new Date(transaction.date);
      return !Number.isNaN(date.getTime()) && date >= range.start && date < range.end;
    });
  }, [transactions, period]);

  const { income: totalIncome, expenses: totalExpenses } = useMemo(
    () => getTransactionTotals(dashboardTransactions),
    [dashboardTransactions]
  );

  const monthOverMonthChanges = useMemo(() => {
    const now = new Date();
    const currentRange = getMonthRange(0, now);
    const previousRange = getMonthRange(-1, now);
    const currentTotals = getTransactionTotals(transactions.filter((transaction) => {
      const date = new Date(transaction.date);
      return !Number.isNaN(date.getTime()) && date >= currentRange.start && date < currentRange.end;
    }));
    const previousTotals = getTransactionTotals(transactions.filter((transaction) => {
      const date = new Date(transaction.date);
      return !Number.isNaN(date.getTime()) && date >= previousRange.start && date < previousRange.end;
    }));
    const currentSavings = Math.max(currentTotals.income - currentTotals.expenses, 0);
    const previousSavings = Math.max(previousTotals.income - previousTotals.expenses, 0);

    return {
      balance: getPercentChange(currentTotals.income - currentTotals.expenses, previousTotals.income - previousTotals.expenses),
      income: getPercentChange(currentTotals.income, previousTotals.income),
      expenses: getPercentChange(currentTotals.expenses, previousTotals.expenses),
      savings: getPercentChange(currentSavings, previousSavings),
    };
  }, [transactions]);

  const categoryNames = useMemo(
    () => [...new Set(["General", ...categories.map((item) => item.name), category])],
    [categories, category]
  );

  const categoryData = useMemo(() => {
    return dashboardTransactions
      .filter((t) => t.type === "expense")
      .reduce((acc, curr) => {
        const existing = acc.find((item) => item.name === (curr.category || "General"));
        if (existing) {
          existing.value += Number(curr.amount);
        } else {
          acc.push({ name: curr.category || "General", value: Number(curr.amount) });
        }
        return acc;
      }, []);
  }, [dashboardTransactions]);

  const trendData = useMemo(() => {
    const now = new Date();
    let end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (period === "lastMonth") {
      end = new Date(now.getFullYear(), now.getMonth(), 0);
    }

    let start = new Date(end);
    start.setDate(start.getDate() - 13);
    if (period === "thisMonth") {
      start = new Date(Math.max(start.getTime(), new Date(now.getFullYear(), now.getMonth(), 1).getTime()));
    } else if (period === "lastMonth") {
      start = new Date(Math.max(start.getTime(), new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime()));
    }

    const dailyTotals = new Map();
    for (let day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
      const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
      dailyTotals.set(key, 0);
    }

    dashboardTransactions.forEach((transaction) => {
      if (transaction.type !== "expense") return;
      const date = new Date(transaction.date);
      if (Number.isNaN(date.getTime())) return;
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      if (dailyTotals.has(key)) {
        dailyTotals.set(key, dailyTotals.get(key) + Number(transaction.amount || 0));
      }
    });

    return Array.from(dailyTotals, ([key, dailyAmount]) => {
      const [year, month, day] = key.split("-").map(Number);
      return {
        day: new Date(year, month, day).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        amount: dailyAmount,
      };
    });
  }, [dashboardTransactions, period]);

  const latestTransaction = useMemo(() => transactions.reduce((latest, transaction) => {
    if (!latest) return transaction;
    return new Date(transaction.date) > new Date(latest.date) ? transaction : latest;
  }, null), [transactions]);
  const budgetWarnings = aiInsights?.budgetWarnings || [];
  const anomalies = aiInsights?.anomalies || [];
  const needsReviewCount = budgetWarnings.length + anomalies.length;
  const upiTransactions = transactions.filter((transaction) => transaction.source === "upi_sms");
  const upiNeedsReviewCount = upiTransactions.filter((transaction) => transaction.needsReview).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0d14] font-sans text-slate-200 md:flex-row">
      <Sidebar />

      <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <Header
          latestTransaction={latestTransaction}
          period={period}
          onPeriodChange={setPeriod}
        />
        
        <KPICards
          totalIncome={totalIncome}
          totalExpenses={totalExpenses}
          changes={monthOverMonthChanges}
          upiCapturedCount={upiTransactions.length}
          upiNeedsReviewCount={upiNeedsReviewCount}
        />

        {/* Form Container */}
        <div className="bg-[#12151e] p-4 rounded-xl border border-slate-800 mb-6">
          <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <Plus size={16} className="text-indigo-400" /> Log New Transaction
          </h3>
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <input
              type="text"
              placeholder="Title (e.g. Swiggy)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="bg-[#181c27] border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <input
              type="number"
              placeholder="Amount (₹)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="bg-[#181c27] border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="bg-[#181c27] border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="bg-[#181c27] border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              {categoryNames.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <button
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-lg px-4 py-2 text-xs transition flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus size={14} /> Add Item
            </button>
          </form>
          {categoryError && <p role="alert" className="mt-2 text-xs text-rose-400">Could not load categories: {categoryError}</p>}
        </div>

        {/* Charts & AI Insights Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="bg-[#12151e] p-4 rounded-xl border border-slate-700/70 flex flex-col justify-between">
            <h3 className="text-sm font-semibold text-white mb-2">Spending by Category</h3>
            {categoryData.length > 0 ? (
              <div className="h-52 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={75}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {categoryData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [<CurrencyAmount key="spend" amount={value} />, "Spend"]}
                      contentStyle={{ background: "#111827", border: "1px solid #334155", borderRadius: "10px", fontSize: "12px", boxShadow: "0 12px 30px rgb(0 0 0 / 0.3)" }}
                      labelStyle={{ color: "#cbd5e1", marginBottom: "4px" }}
                      itemStyle={{ color: "#e2e8f0" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xs text-slate-400">Total</span>
                  <CurrencyAmount amount={totalExpenses} className="text-sm font-bold text-white" />
                </div>
              </div>
            ) : (
              <div className="h-52 flex items-center justify-center text-xs text-slate-500">
                No expense data recorded yet.
              </div>
            )}
          </div>

          <div className="bg-[#12151e] p-4 rounded-xl border border-slate-700/70 flex flex-col justify-between">
            <h3 className="text-sm font-semibold text-white mb-2">Spending Trend</h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="day" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip
                    formatter={(value) => [<CurrencyAmount key="spend" amount={value} />, "Spend"]}
                    contentStyle={{ background: "#111827", border: "1px solid #334155", borderRadius: "10px", fontSize: "12px", boxShadow: "0 12px 30px rgb(0 0 0 / 0.3)" }}
                    labelStyle={{ color: "#cbd5e1", marginBottom: "4px" }}
                    itemStyle={{ color: "#e2e8f0" }}
                  />
                  <Line type="monotone" dataKey="amount" stroke="#6366f1" strokeWidth={2.5} dot={false} activeDot={{ fill: "#a5b4fc", stroke: "#111827", strokeWidth: 2, r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[#111827] p-4 rounded-xl border border-slate-700/70 shadow-lg shadow-black/10 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Bot size={18} className="text-indigo-400" /> AI Insights
                </h3>
                <button
                  onClick={fetchAiInsights}
                  disabled={loadingAi}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-600/30 transition disabled:opacity-50 cursor-pointer"
                >
                  {loadingAi ? "Analyzing..." : "Analyze"}
                </button>
              </div>

              {aiInsights ? (
                <div className="space-y-3">
                  <p className="rounded-lg border border-indigo-400/20 bg-indigo-500/[0.08] p-3 text-xs leading-relaxed text-indigo-100">
                    {aiInsights.insight}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="rounded-lg bg-[#181c27] p-2">
                      <p className="text-slate-400">This month</p>
                      <p className="mt-1 font-semibold text-white"><CurrencyAmount amount={aiInsights.monthOverMonth.currentMonthSpend} /></p>
                    </div>
                    <div className="rounded-lg bg-[#181c27] p-2">
                      <p className="text-slate-400">Last month</p>
                      <p className="mt-1 font-semibold text-white"><CurrencyAmount amount={aiInsights.monthOverMonth.previousMonthSpend} /></p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    {aiInsights.monthOverMonth.percentChange === null
                      ? "New spending this month"
                      : <><span className="tabular-nums">{Math.abs(aiInsights.monthOverMonth.percentChange)}%</span> {aiInsights.monthOverMonth.direction} month over month</>}
                    {aiInsights.topSpendingCategory && (
                      <> · Top: {aiInsights.topSpendingCategory.category} (<CurrencyAmount amount={aiInsights.topSpendingCategory.amount} />)</>
                    )}
                  </p>
                </div>
              ) : aiError ? (
                <p role="alert" className="text-xs text-rose-400">{aiError}</p>
              ) : (
                <p className="text-xs leading-relaxed text-slate-400">
                  {loadingAi ? "Loading your latest spending insights..." : "No insights are available yet."}
                </p>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-amber-400 flex items-center gap-1">
                  <AlertCircle size={14} /> Needs Review ({needsReviewCount})
                </span>
                <span className="text-slate-500 text-[10px]">From your data</span>
              </div>
              {needsReviewCount === 0 ? (
                <p className="text-[10px] text-slate-500">No budget overruns or unusually large transactions flagged.</p>
              ) : (
                <div className="space-y-2">
                  {budgetWarnings.map((warning) => (
                    <p key={`budget-${warning.category}`} className="rounded-lg border border-amber-500/20 bg-[#181c27] p-2 text-[10px] text-amber-200">
                      {warning.category} is over budget by <CurrencyAmount amount={warning.overBy} />.
                    </p>
                  ))}
                  {anomalies.map((anomaly) => (
                    <p key={anomaly.transactionId} className="rounded-lg border border-amber-500/20 bg-[#181c27] p-2 text-[10px] text-amber-200">
                      Unusually large: {anomaly.title} · <CurrencyAmount amount={anomaly.amount} /> ({anomaly.category}).
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recent Transactions List */}
        <div className="bg-[#12151e] p-4 rounded-xl border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Recent Transactions</h3>
            <span className="text-xs text-slate-400">{transactions.length} items logged</span>
          </div>

          {transactions.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No transactions available. Add one above!</p>
          ) : (
            <div className="space-y-2">
              {transactions.map((t) => (
                <div
                  key={t._id}
                  className="flex items-center justify-between p-3 rounded-lg bg-[#181c27] hover:bg-[#1e2330] border border-slate-800/80 transition text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                      t.type === 'income' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                    }`}>
                      {t.title ? t.title.charAt(0).toUpperCase() : "T"}
                    </div>
                    <div>
                      <p className="font-semibold text-white">{t.title}</p>
                      <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700/50">
                        {t.category || "General"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className={`tabular-nums font-bold text-xs ${t.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {t.type === 'income' ? '+' : '-'}<CurrencyAmount amount={t.amount} />
                    </span>
                    <button
                      onClick={() => handleDelete(t._id)}
                      className="text-slate-500 hover:text-rose-400 p-1 rounded hover:bg-slate-800 transition cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}