import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts";
import { AlertCircle, Bot, Plus, Trash2 } from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import KPICards from "../components/KPICards";
import API from "../api";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];
const formatCurrency = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export default function Dashboard() {
  const [transactions, setTransactions] = useState([]);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("expense");
  const [category, setCategory] = useState("General");
  const [aiInsights, setAiInsights] = useState(null);
  const [aiError, setAiError] = useState("");
  const [loadingAi, setLoadingAi] = useState(true);
  const [aiRefresh, setAiRefresh] = useState(0);
  const navigate = useNavigate();

  const fetchTransactions = async () => {
    try {
      const { data } = await API.get("/transactions");
      setTransactions(data);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem("user");
        navigate("/");
      }
    }
  };

  useEffect(() => {
    let active = true;
    API.get("/transactions")
      .then(({ data }) => {
        if (active) setTransactions(data);
      })
      .catch((err) => {
        if (active && err.response?.status === 401) {
          localStorage.removeItem("user");
          navigate("/");
        }
      });

    return () => {
      active = false;
    };
  }, [navigate]);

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

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalExpenses = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const categoryData = useMemo(() => {
    return transactions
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
  }, [transactions]);

  // Compute dynamic spending trend array from recorded transactions
  const trendData = useMemo(() => {
    if (transactions.length === 0) return [{ day: "Start", amount: 0 }];
    return transactions.slice(-7).map((t, idx) => ({
      day: t.title || `Item ${idx + 1}`,
      amount: Number(t.amount),
    }));
  }, [transactions]);
  const budgetWarnings = aiInsights?.budgetWarnings || [];
  const anomalies = aiInsights?.anomalies || [];
  const needsReviewCount = budgetWarnings.length + anomalies.length;

  return (
    <div className="flex min-h-screen bg-[#0b0d14] text-slate-200 font-sans">
      <Sidebar />

      <main className="flex-1 p-6 overflow-y-auto">
        <Header />
        
        <KPICards totalIncome={totalIncome} totalExpenses={totalExpenses} />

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
              <option value="General">General</option>
              <option value="Food & Dining">Food & Dining</option>
              <option value="Shopping">Shopping</option>
              <option value="Transport">Transport</option>
              <option value="Bills & Utilities">Bills & Utilities</option>
              <option value="Entertainment">Entertainment</option>
            </select>
            <button
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-lg px-4 py-2 text-xs transition flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus size={14} /> Add Item
            </button>
          </form>
        </div>

        {/* Charts & AI Insights Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="bg-[#12151e] p-4 rounded-xl border border-slate-800 flex flex-col justify-between">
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
                    <Tooltip formatter={(val) => `₹${val}`} contentStyle={{ background: '#181c27', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xs text-slate-400">Total</span>
                  <span className="text-sm font-bold text-white">₹{totalExpenses}</span>
                </div>
              </div>
            ) : (
              <div className="h-52 flex items-center justify-center text-xs text-slate-500">
                No expense data recorded yet.
              </div>
            )}
          </div>

          <div className="bg-[#12151e] p-4 rounded-xl border border-slate-800 flex flex-col justify-between">
            <h3 className="text-sm font-semibold text-white mb-2">Spending Trend</h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="day" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip contentStyle={{ background: '#181c27', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }} />
                  <Line type="monotone" dataKey="amount" stroke="#6366f1" strokeWidth={3} dot={{ fill: '#818cf8', r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[#12151e] p-4 rounded-xl border border-slate-800 flex flex-col justify-between">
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
                  <p className="rounded-lg border border-indigo-500/20 bg-[#181c27] p-3 text-xs leading-relaxed text-indigo-200">
                    {aiInsights.insight}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="rounded-lg bg-[#181c27] p-2">
                      <p className="text-slate-400">This month</p>
                      <p className="mt-1 font-semibold text-white">{formatCurrency(aiInsights.monthOverMonth.currentMonthSpend)}</p>
                    </div>
                    <div className="rounded-lg bg-[#181c27] p-2">
                      <p className="text-slate-400">Last month</p>
                      <p className="mt-1 font-semibold text-white">{formatCurrency(aiInsights.monthOverMonth.previousMonthSpend)}</p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    {aiInsights.monthOverMonth.percentChange === null
                      ? "New spending this month"
                      : `${Math.abs(aiInsights.monthOverMonth.percentChange)}% ${aiInsights.monthOverMonth.direction} month over month`}
                    {aiInsights.topSpendingCategory && (
                      <> · Top: {aiInsights.topSpendingCategory.category} ({formatCurrency(aiInsights.topSpendingCategory.amount)})</>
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
                      {warning.category} is over budget by {formatCurrency(warning.overBy)}.
                    </p>
                  ))}
                  {anomalies.map((anomaly) => (
                    <p key={anomaly.transactionId} className="rounded-lg border border-rose-500/20 bg-[#181c27] p-2 text-[10px] text-rose-200">
                      Unusually large: {anomaly.title} · {formatCurrency(anomaly.amount)} ({anomaly.category}).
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
                    <span className={`font-bold text-xs ${t.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {t.type === 'income' ? '+' : '-'}₹{t.amount}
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