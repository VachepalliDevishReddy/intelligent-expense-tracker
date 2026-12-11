import { useEffect, useState, useMemo } from "react";
import { AlertCircle, CheckCircle2, Plus, Trash2, TrendingUp } from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import CurrencyAmount from "../components/CurrencyAmount";
import API from "../api";

// Default budget limits per category
const DEFAULT_BUDGETS = [
  { category: "Food & Dining", limit: 5000 },
  { category: "Shopping", limit: 3000 },
  { category: "Transport", limit: 2000 },
  { category: "Bills & Utilities", limit: 4000 },
  { category: "Entertainment", limit: 2500 },
  { category: "General", limit: 3000 },
];

export default function BudgetsPage() {
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [newCategory, setNewCategory] = useState("");
  const [newLimit, setNewLimit] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [budgetResponse, transactionResponse] = await Promise.all([
          API.get("/budgets"),
          API.get("/transactions"),
        ]);
        let savedBudgets = budgetResponse.data;
        if (savedBudgets.length === 0) {
          const createdBudgets = await Promise.all(
            DEFAULT_BUDGETS.map((budget) => API.post("/budgets", budget))
          );
          savedBudgets = createdBudgets.map((response) => response.data);
        }
        setBudgets(savedBudgets);
        setTransactions(transactionResponse.data);
      } catch (err) {
        setError(err.response?.data?.message || err.message);
      }
    };

    fetchData();
  }, []);

  // Compute spending per category from logged transactions
  const categorySpending = useMemo(() => {
    return transactions
      .filter((t) => t.type === "expense")
      .reduce((acc, curr) => {
        const cat = curr.category || "General";
        acc[cat] = (acc[cat] || 0) + Number(curr.amount);
        return acc;
      }, {});
  }, [transactions]);

  const handleLimitChange = (id, newLimit) => {
    setBudgets((prev) => prev.map((budget) => (
      budget._id === id ? { ...budget, limit: newLimit } : budget
    )));
  };

  const handleLimitSave = async (budget) => {
    try {
      const { data } = await API.put(`/budgets/${budget._id}`, { limit: Number(budget.limit) });
      setBudgets((prev) => prev.map((item) => item._id === data._id ? data : item));
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    }
  };

  const handleAddBudget = async (event) => {
    event.preventDefault();
    try {
      const { data } = await API.post("/budgets", {
        category: newCategory.trim(),
        limit: Number(newLimit),
      });
      setBudgets((prev) => [...prev, data]);
      setNewCategory("");
      setNewLimit("");
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    }
  };

  const handleDeleteBudget = async (id) => {
    try {
      await API.delete(`/budgets/${id}`);
      setBudgets((prev) => prev.filter((budget) => budget._id !== id));
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0d14] font-sans text-slate-200 md:flex-row">
      <Sidebar />

      <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <Header />

        <div className="mb-6">
          <h1 className="text-xl font-bold text-white">Category Budgets</h1>
          <p className="text-xs text-slate-400">Set monthly spending limits and monitor your real-time progress.</p>
        </div>

        {error && <p role="alert" className="mb-4 text-xs text-rose-400">{error}</p>}

        <form onSubmit={handleAddBudget} className="bg-[#12151e] p-4 rounded-xl border border-slate-800 mb-6 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value)}
            placeholder="Category"
            aria-label="Budget category"
            required
            className="flex-1 bg-[#181c27] border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            value={newLimit}
            onChange={(event) => setNewLimit(event.target.value)}
            placeholder="Monthly limit (₹)"
            aria-label="Monthly limit"
            required
            className="sm:w-48 bg-[#181c27] border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg px-4 py-2 text-xs flex items-center justify-center gap-1">
            <Plus size={14} /> Add Budget
          </button>
        </form>

        {/* Grid of Budget Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {budgets.map((item) => {
            const spent = categorySpending[item.category] || 0;
            const percentage = item.limit > 0 ? Math.min(Math.round((spent / item.limit) * 100), 100) : (spent > 0 ? 100 : 0);
            const isOver = spent > item.limit;
            const isWarning = percentage >= 80 && !isOver;

            return (
              <div
                key={item._id}
                className="bg-[#12151e] border border-slate-800 rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-white">{item.category}</h3>
                    {isOver ? (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                        <AlertCircle size={12} /> Over Budget
                      </span>
                    ) : isWarning ? (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                        <TrendingUp size={12} /> Near Limit
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        <CheckCircle2 size={12} /> On Track
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline justify-between mt-3 mb-1">
                    <span className="text-xs text-slate-400">Spent: <CurrencyAmount amount={spent} /></span>
                    <span className="tabular-nums text-xs font-semibold text-slate-300">{percentage}%</span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-2 bg-[#181c27] rounded-full overflow-hidden border border-slate-800 mb-4">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isOver ? "bg-rose-500" : isWarning ? "bg-amber-500" : "bg-emerald-500"
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>

                {/* Edit Budget Input */}
                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-slate-500 text-[11px]">Monthly Limit:</span>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <span className="text-[0.8em] text-slate-400">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.limit}
                        onChange={(event) => handleLimitChange(item._id, event.target.value)}
                        onBlur={() => handleLimitSave(item)}
                        className="w-20 bg-[#181c27] border border-slate-700/80 rounded px-2 py-1 text-xs tabular-nums text-white text-right focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteBudget(item._id)}
                      title="Delete budget"
                      aria-label={`Delete ${item.category} budget`}
                      className="text-slate-500 hover:text-rose-400 p-1 rounded"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}