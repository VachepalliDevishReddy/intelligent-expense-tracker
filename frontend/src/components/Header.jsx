import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, ChevronDown, LogOut, Moon, Receipt } from "lucide-react";
import API from "../api";

const formatCurrency = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const latestTransactionFrom = (transactions) => transactions.reduce((latest, transaction) => {
  if (!latest) return transaction;
  return new Date(transaction.date) > new Date(latest.date) ? transaction : latest;
}, null);

export default function Header({ latestTransaction, period, onPeriodChange }) {
  const navigate = useNavigate();
  const [fetchedLatestTransaction, setFetchedLatestTransaction] = useState(null);
  const [latestError, setLatestError] = useState("");
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user")) || {};
    } catch {
      return {};
    }
  })();

  useEffect(() => {
    if (latestTransaction !== undefined) return undefined;

    let active = true;
    API.get("/transactions")
      .then(({ data }) => {
        if (active) {
          setFetchedLatestTransaction(latestTransactionFrom(data));
          setLatestError("");
        }
      })
      .catch((error) => {
        if (active) setLatestError(error.response?.data?.message || error.message);
      });

    return () => {
      active = false;
    };
  }, [latestTransaction]);

  const transactionToShow = latestTransaction === undefined
    ? fetchedLatestTransaction
    : latestTransaction;
  const initials = user.name
    ? user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()
    : "U";

  const handleLogout = () => {
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  return (
    <header className="mb-6 flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-full max-w-2xl items-center gap-3 rounded-xl border border-slate-800 bg-[#131b26] p-3 text-xs text-slate-300 sm:flex-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
            <Receipt size={16} />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-white">Latest transaction</p>
            {latestError ? (
              <p role="status" className="mt-0.5 truncate text-[11px] text-rose-400">
                Could not load transaction: {latestError}
              </p>
            ) : transactionToShow ? (
              <p className="mt-0.5 truncate text-[11px] text-slate-400">
                {transactionToShow.title} · {formatCurrency(transactionToShow.amount)} · {transactionToShow.category || "General"}
              </p>
            ) : (
              <p className="mt-0.5 text-[11px] text-slate-400">No transactions recorded yet.</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:ml-4 sm:justify-end">
          {onPeriodChange && (
            <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#181c27] px-3 py-2 text-xs font-medium text-slate-300">
              <Calendar size={14} />
              <select
                aria-label="Dashboard date range"
                value={period}
                onChange={(event) => onPeriodChange(event.target.value)}
                className="min-w-0 appearance-none bg-transparent text-xs text-slate-300 focus:outline-none"
              >
                <option value="thisMonth">This Month</option>
                <option value="lastMonth">Last Month</option>
                <option value="allTime">All Time</option>
              </select>
              <ChevronDown size={14} />
            </label>
          )}
          <button type="button" aria-label="Toggle theme" className="rounded-lg border border-slate-800 bg-[#181c27] p-2 text-slate-400 hover:text-white">
            <Moon size={18} />
          </button>
          <div className="flex min-w-0 items-center gap-2">
            <div
              aria-label={user.name || "User"}
              title={user.name || "User"}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-indigo-400 bg-indigo-600 text-xs font-bold text-white"
            >
              {initials}
            </div>
            <span className="max-w-32 truncate text-xs text-slate-300">{user.name || user.email || "Account"}</span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#181c27] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <LogOut size={14} />
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
