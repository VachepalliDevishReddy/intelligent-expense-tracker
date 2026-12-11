import { useEffect, useState, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowDownLeft, ArrowUpRight, Download, FileUp, Pencil, Plus, Radio, Save, Search, Sparkles, Trash2, X } from "lucide-react";
import Papa from "papaparse";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import CurrencyAmount from "../components/CurrencyAmount";
import API from "../api";

const SMS_TEST_PRESETS = [
  {
    id: "sbi-debit",
    label: "Valid GPay / SBI debit",
    sender: "SBIUPI",
    body: "SBI: Your A/c XX1234 is debited for Rs.450.00 on 11-Dec-2026 for UPI payment to Swiggy. UTR: 623456789012.",
  },
  {
    id: "upi-credit",
    label: "Valid UPI credit",
    sender: "HDFCBK",
    body: "INR 2,500.00 credited to your A/c XX1234 via UPI from rahul.sharma@okhdfcbank. UPI Ref No: 723456789012.",
  },
  {
    id: "otp",
    label: "OTP SMS",
    sender: "BANKXX",
    body: "Your OTP 481209 for UPI is valid for 5 minutes. Do not share it. Rs.450 transaction.",
  },
  {
    id: "failed",
    label: "Failed payment",
    sender: "SBIUPI",
    body: "Your UPI payment of Rs.450.00 to Swiggy has failed due to insufficient balance. UTR: 823456789012.",
  },
  {
    id: "collect-request",
    label: "UPI collect request spam",
    sender: "UPIAPP",
    body: "Rahul has requested Rs.1,200.00 from you via UPI collect request. Approve to pay. UTR: 923456789012.",
  },
  {
    id: "promotional-sender",
    label: "Promotional sender ID",
    sender: "BANK-P",
    body: "Your account has a pre-approved loan offer. Rs.50,000 available. Apply now.",
  },
];

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedType, setSelectedType] = useState("All");
  const [searchParams, setSearchParams] = useSearchParams();
  const needsReviewOnly = searchParams.get("needsReview") === "true";
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [updatingCategory, setUpdatingCategory] = useState(false);
  const [drawerError, setDrawerError] = useState("");
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);
  const [newTransaction, setNewTransaction] = useState({
    title: "",
    amount: "",
    type: "expense",
    category: "General",
  });
  const [categorySuggestion, setCategorySuggestion] = useState(null);
  const [categorizing, setCategorizing] = useState(false);
  const [suggestionError, setSuggestionError] = useState("");
  const [addError, setAddError] = useState("");
  const [adding, setAdding] = useState(false);
  const [importPreview, setImportPreview] = useState(null);
  const [csvError, setCsvError] = useState("");
  const [csvSuccess, setCsvSuccess] = useState("");
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [simulatorResults, setSimulatorResults] = useState({});
  const [simulatorRunning, setSimulatorRunning] = useState("");
  const categorizationRequest = useRef(0);

  const fetchTransactions = async () => {
    try {
      const { data } = await API.get("/transactions");
      setTransactions(data);
    } catch (err) {
      console.error("Failed to fetch transactions", err);
    }
  };

  useEffect(() => {
    API.get("/transactions")
      .then(({ data }) => setTransactions(data))
      .catch((err) => console.error("Failed to fetch transactions", err));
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
      .catch((err) => {
        if (active) setCategoryError(err.response?.data?.message || err.message);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const description = newTransaction.title.trim();
    const requestId = ++categorizationRequest.current;
    if (description.length < 3) {
      return undefined;
    }

    const timeout = setTimeout(async () => {
      try {
        const { data } = await API.post("/ai/categorize", { description });
        if (categorizationRequest.current === requestId) {
          setCategorySuggestion(data);
          setNewTransaction((current) => ({ ...current, category: data.category }));
          setSuggestionError("");
          setCategorizing(false);
        }
      } catch (err) {
        if (categorizationRequest.current === requestId) {
          setSuggestionError(err.response?.data?.message || err.message);
          setCategorizing(false);
        }
      }
    }, 500);

    return () => {
      clearTimeout(timeout);
      categorizationRequest.current += 1;
    };
  }, [newTransaction.title]);

  const handleCsvFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setCsvError("");
    setCsvSuccess("");
    setImportPreview(null);
    setCsvSuccess("");
    Papa.parse(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (header) => header.trim().toLowerCase(),
      complete: (result) => {
        if (result.errors.length > 0) {
          setCsvError(`Could not parse CSV: ${result.errors[0].message}`);
          return;
        }

        const fields = result.meta.fields || [];
        const missingFields = ["title", "amount", "type"].filter((field) => !fields.includes(field));
        if (missingFields.length > 0) {
          setCsvError(`CSV is missing required columns: ${missingFields.join(", ")}`);
          return;
        }

        const rows = result.data.map((row) => {
          const transaction = {
            title: String(row.title ?? "").trim(),
            amount: String(row.amount ?? "").trim(),
            type: String(row.type ?? "").trim().toLowerCase(),
            category: String(row.category ?? "").trim(),
          };
          const date = String(row.date ?? "").trim();
          if (date) transaction.date = date;
          return transaction;
        });
        if (rows.length === 0) {
          setCsvError("The selected CSV contains no transaction rows.");
          return;
        }

        setImportPreview({ fileName: file.name, rows });
      },
      error: (error) => setCsvError(`Could not read CSV: ${error.message}`),
    });
  };

  const handleCsvImport = async () => {
    if (!importPreview) return;
    setImporting(true);
    setCsvError("");
    try {
      const { data } = await API.post("/transactions/import", { transactions: importPreview.rows });
      setTransactions((prev) => [...data.transactions, ...prev]);
      setCsvSuccess(`Imported ${data.imported} transaction${data.imported === 1 ? "" : "s"}.`);
      setImportPreview(null);
    } catch (err) {
      setCsvError(err.response?.data?.message || err.message);
    } finally {
      setImporting(false);
    }
  };

  const handleCsvExport = async () => {
    setExporting(true);
    setCsvError("");
    setCsvSuccess("");
    try {
      const { data } = await API.get("/transactions/export", { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([data], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "transactions.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setCsvError(err.response?.data?.message || err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await API.delete(`/transactions/${id}`);
      fetchTransactions();
    } catch {
      alert("Failed to delete transaction");
    }
  };

  const handleSimulatorRun = async (preset) => {
    setSimulatorRunning(preset.id);
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      const { data } = await API.post("/sms/incoming", {
        Body: preset.body,
        From: user.phone || "simulator",
        Sender: preset.sender,
      });
      setSimulatorResults((previous) => ({
        ...previous,
        [preset.id]: data.ignored
          ? { status: "blocked", reason: data.reason }
          : { status: "logged", reason: data.reason, transaction: data.transaction },
      }));
      if (!data.ignored && data.transaction) {
        setTransactions((previous) => [data.transaction, ...previous]);
      }
    } catch (error) {
      setSimulatorResults((previous) => ({
        ...previous,
        [preset.id]: {
          status: "error",
          reason: error.response?.data?.reason || error.response?.data?.message || error.message,
        },
      }));
    } finally {
      setSimulatorRunning("");
    }
  };

  const handleAddTransaction = async (event) => {
    event.preventDefault();
    setAdding(true);
    setAddError("");
    try {
      const { data } = await API.post("/transactions", {
        ...newTransaction,
        title: newTransaction.title.trim(),
        amount: Number(newTransaction.amount),
      });
      setTransactions((prev) => [data, ...prev]);
      setNewTransaction({ title: "", amount: "", type: "expense", category: "General" });
      setCategorySuggestion(null);
      setSuggestionError("");
    } catch (err) {
      setAddError(err.response?.data?.message || err.message);
    } finally {
      setAdding(false);
    }
  };

  const handleEdit = (transaction) => {
    setEditingTransaction({
      ...transaction,
      date: transaction.date
        ? new Date(transaction.date).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
    });
    setEditError("");
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setEditError("");
    try {
      const { data } = await API.put(`/transactions/${editingTransaction._id}`, {
        title: editingTransaction.title,
        amount: Number(editingTransaction.amount),
        type: editingTransaction.type,
        category: editingTransaction.category,
        date: editingTransaction.date,
      });
      setTransactions((prev) => prev.map((transaction) => (
        transaction._id === data._id ? data : transaction
      )));
      setEditingTransaction(null);
    } catch (err) {
      setEditError(err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCategoryUpdate = async (category) => {
    if (!selectedTransaction || (category === selectedTransaction.category && !selectedTransaction.needsReview)) return;
    setUpdatingCategory(true);
    setDrawerError("");
    try {
      const { data } = await API.put(`/transactions/${selectedTransaction._id}`, {
        category,
        needsReview: false,
      });
      setTransactions((prev) => prev.map((transaction) => (
        transaction._id === data._id ? data : transaction
      )));
      setSelectedTransaction(data);
    } catch (err) {
      setDrawerError(err.response?.data?.message || err.message);
    } finally {
      setUpdatingCategory(false);
    }
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      const matchesSearch = t.title.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = selectedCategory === "All" || (t.category || "General") === selectedCategory;
      const matchesType = selectedType === "All" || t.type === selectedType;
      const matchesReview = !needsReviewOnly || t.needsReview;
      return matchesSearch && matchesCategory && matchesType && matchesReview;
    });
  }, [transactions, search, selectedCategory, selectedType, needsReviewOnly]);

  const categoryNames = useMemo(
    () => [...new Set(["General", ...categories.map((category) => category.name), newTransaction.category, selectedTransaction?.category || "General"])],
    [categories, newTransaction.category, selectedTransaction?.category]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0d14] font-sans text-slate-200 md:flex-row">
      <Sidebar />

      <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <Header />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl font-bold text-white">Transactions</h1>
            <p className="text-xs text-slate-400">View, search, and manage all your logged expenses and income.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSimulatorOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-indigo-500/40 bg-indigo-600/15 px-3 py-2 text-xs text-indigo-200 hover:bg-indigo-600/25"
            >
              <Radio size={14} />
              Live UPI Auto-Detect Simulator
            </button>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-[#181c27] px-3 py-2 text-xs text-slate-200 hover:bg-slate-800">
              <FileUp size={14} />
              Import CSV
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFile}
                aria-label="Choose CSV to import"
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={handleCsvExport}
              disabled={exporting}
              className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Download size={14} />
              {exporting ? "Exporting..." : "Export CSV"}
            </button>
          </div>
        </div>

        {csvError && <p role="alert" className="mb-4 text-xs text-rose-400">{csvError}</p>}
        {csvSuccess && <p role="status" className="mb-4 text-xs text-emerald-400">{csvSuccess}</p>}

        <form onSubmit={handleAddTransaction} className="mb-6 rounded-xl border border-slate-800 bg-[#12151e] p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Plus size={16} className="text-indigo-400" /> Add Transaction
          </h2>
          {addError && <p role="alert" className="mb-3 text-xs text-rose-400">{addError}</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <textarea
                value={newTransaction.title}
                onChange={(event) => {
                  const title = event.target.value;
                  categorizationRequest.current += 1;
                  setNewTransaction((current) => ({ ...current, title }));
                  setCategorySuggestion(null);
                  setSuggestionError("");
                  setCategorizing(title.trim().length >= 3);
                }}
                placeholder="Merchant or UPI/SMS description"
                aria-label="Transaction description"
                rows={1}
                required
                className="w-full resize-y rounded-lg border border-slate-700/80 bg-[#181c27] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <p className="mt-1 flex min-h-4 items-center gap-1 text-[10px] text-slate-400" aria-live="polite">
                {categorizing && <><Sparkles size={12} /> Suggesting a category...</>}
                {!categorizing && categorySuggestion && (
                  <>
                    <Sparkles size={12} className="text-indigo-400" />
                    Suggested: {categorySuggestion.category}
                    {categorySuggestion.cleanTitle && categorySuggestion.cleanTitle !== newTransaction.title.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewTransaction((current) => ({ ...current, title: categorySuggestion.cleanTitle }));
                          setCategorySuggestion(null);
                        }}
                        className="ml-1 text-indigo-300 underline underline-offset-2"
                      >
                        Use “{categorySuggestion.cleanTitle}”
                      </button>
                    )}
                  </>
                )}
                {!categorizing && suggestionError && <span className="text-rose-400">{suggestionError}</span>}
              </p>
            </div>
            <input
              type="number"
              min="0"
              step="0.01"
              value={newTransaction.amount}
              onChange={(event) => setNewTransaction((current) => ({ ...current, amount: event.target.value }))}
              placeholder="Amount (₹)"
              aria-label="Amount"
              required
              className="rounded-lg border border-slate-700/80 bg-[#181c27] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <select
              value={newTransaction.type}
              onChange={(event) => setNewTransaction((current) => ({ ...current, type: event.target.value }))}
              aria-label="Transaction type"
              className="rounded-lg border border-slate-700/80 bg-[#181c27] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <select
              value={newTransaction.category}
              onChange={(event) => setNewTransaction((current) => ({ ...current, category: event.target.value }))}
              aria-label="Category"
              required
              className="rounded-lg border border-slate-700/80 bg-[#181c27] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              {categoryNames.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <button
              type="submit"
              disabled={adding}
              className="flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Plus size={14} /> {adding ? "Adding..." : "Add"}
            </button>
          </div>
        </form>

        {/* Filter and Search Toolbar */}
        {categoryError && <p role="alert" className="mb-3 text-xs text-rose-400">Could not load categories: {categoryError}</p>}
        <div className="bg-[#12151e] p-4 rounded-xl border border-slate-800 mb-6 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search transactions by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#181c27] border border-slate-700/80 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setSearchParams((current) => {
                const next = new URLSearchParams(current);
                if (needsReviewOnly) next.delete("needsReview");
                else next.set("needsReview", "true");
                return next;
              })}
              aria-pressed={needsReviewOnly}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                needsReviewOnly
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  : "border-slate-700 bg-[#181c27] text-slate-300 hover:border-amber-500/30 hover:text-amber-300"
              }`}
            >
              <AlertCircle size={13} />
              Needs Review
              <span className="tabular-nums">({transactions.filter((transaction) => transaction.needsReview).length})</span>
            </button>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-[#181c27] border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="All">All Categories</option>
              {categoryNames.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>

            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="bg-[#181c27] border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="All">All Types</option>
              <option value="expense">Expenses Only</option>
              <option value="income">Income Only</option>
            </select>
          </div>
        </div>

        {/* Table Container */}
        <div className="bg-[#12151e] rounded-xl border border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-white">
              Showing {filteredTransactions.length} of {transactions.length} items
            </span>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No matching transactions found.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/60">
              {filteredTransactions.map((t) => (
                <div
                  key={t._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setSelectedTransaction(t);
                    setDrawerError("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedTransaction(t);
                      setDrawerError("");
                    }
                  }}
                  className="flex cursor-pointer items-center justify-between p-4 text-xs transition hover:bg-[#181c27]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold ${
                        t.type === "income"
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                      }`}
                    >
                      {t.type === "income" ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                    </div>
                    <div>
                      <p className="font-semibold text-white">{t.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-slate-700/50 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                          {t.category || "General"}
                        </span>
                        <span className={`rounded border px-2 py-0.5 text-[10px] ${
                          t.source === "upi_sms"
                            ? "border-indigo-500/25 bg-indigo-500/10 text-indigo-300"
                            : t.source === "csv_import"
                              ? "border-slate-600/70 bg-slate-700/40 text-slate-300"
                              : "border-slate-700 bg-slate-800/60 text-slate-400"
                        }`}>
                          {t.source === "upi_sms" ? "UPI Auto" : t.source === "csv_import" ? "CSV" : "Manual"}
                        </span>
                        {t.needsReview && (
                          <span className="flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">
                            <AlertCircle size={10} /> Needs Review
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <span
                      className={`tabular-nums font-bold text-sm ${
                        t.type === "income" ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {t.type === "income" ? "+" : "-"}<CurrencyAmount amount={t.amount} />
                    </span>
                    <button
                      onClick={(event) => {
                        event.stopPropagation();
                        handleEdit(t);
                      }}
                      className="text-slate-500 hover:text-indigo-400 p-1.5 rounded-lg hover:bg-slate-800 transition cursor-pointer"
                      title="Edit transaction"
                      aria-label={`Edit ${t.title}`}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={(event) => {
                        event.stopPropagation();
                        handleDelete(t._id);
                      }}
                      className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-800 transition cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedTransaction && (
          <div
            className="fixed inset-0 z-40 bg-black/60"
            onClick={() => setSelectedTransaction(null)}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="transaction-detail-title"
              onClick={(event) => event.stopPropagation()}
              className="absolute inset-y-0 right-0 flex w-full max-w-lg flex-col border-l border-slate-700/80 bg-[#11151f] shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-slate-800 px-5 py-5 sm:px-6">
                <div className="min-w-0 pr-4">
                  <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">Transaction details</p>
                  <h2 id="transaction-detail-title" className="break-words text-lg font-semibold text-white">
                    {selectedTransaction.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTransaction(null)}
                  aria-label="Close transaction details"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
                <div className="rounded-xl border border-slate-700/70 bg-[#171c28] p-4">
                  <p className="text-xs text-slate-400">Amount</p>
                  <p className={`mt-1 text-2xl font-semibold ${
                    selectedTransaction.type === "income" ? "text-emerald-400" : "text-rose-400"
                  }`}>
                    <span className="tabular-nums">
                      {selectedTransaction.type === "income" ? "+" : "-"}
                      <CurrencyAmount amount={selectedTransaction.amount} />
                    </span>
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    {selectedTransaction.date
                      ? new Date(selectedTransaction.date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })
                      : "Date unavailable"}
                  </p>
                </div>

                {drawerError && <p role="alert" className="text-xs text-rose-400">{drawerError}</p>}

                <label className="grid gap-2 text-xs font-medium text-slate-300">
                  Category
                  <select
                    value={selectedTransaction.category || "General"}
                    onChange={(event) => handleCategoryUpdate(event.target.value)}
                    disabled={updatingCategory}
                    className="rounded-lg border border-slate-700 bg-[#181c27] px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                  >
                    {categoryNames.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                  {updatingCategory && <span className="text-[11px] text-slate-500">Saving category...</span>}
                </label>

                <div className="grid gap-2 text-xs">
                  <span className="font-medium text-slate-300">Source</span>
                  <span className="w-fit rounded border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-slate-300">
                    {selectedTransaction.source === "upi_sms"
                      ? "UPI Auto"
                      : selectedTransaction.source === "csv_import" ? "CSV" : "Manual"}
                  </span>
                  {selectedTransaction.needsReview && (
                    <span className="flex w-fit items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-300">
                      <AlertCircle size={12} /> Needs Review
                    </span>
                  )}
                </div>

                {selectedTransaction.utr && (
                  <div className="grid gap-2 text-xs">
                    <span className="font-medium text-slate-300">UPI reference (UTR)</span>
                    <span className="w-fit rounded-lg border border-slate-800 bg-[#171c28] px-3 py-2 font-mono tabular-nums tracking-wide text-slate-200">
                      {selectedTransaction.utr}
                    </span>
                  </div>
                )}

                {selectedTransaction.rawMessage && (
                  <div className="grid gap-2 text-xs">
                    <span className="font-medium text-slate-300">Original SMS</span>
                    <p className="whitespace-pre-wrap break-words rounded-lg border border-slate-800 bg-[#171c28] p-3 text-[11px] leading-relaxed text-slate-400">
                      {selectedTransaction.rawMessage}
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {editingTransaction && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-transaction-title"
              className="w-full max-w-lg rounded-xl border border-slate-800 bg-[#12151e] p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2 id="edit-transaction-title" className="text-lg font-semibold text-white">Edit Transaction</h2>
                <button
                  type="button"
                  onClick={() => setEditingTransaction(null)}
                  aria-label="Close edit form"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              {editError && <p role="alert" className="mb-4 text-xs text-rose-400">{editError}</p>}

              <form onSubmit={handleEditSubmit} className="grid gap-4">
                <label className="grid gap-1.5 text-xs text-slate-400">
                  Title
                  <input
                    type="text"
                    value={editingTransaction.title}
                    onChange={(event) => setEditingTransaction({ ...editingTransaction, title: event.target.value })}
                    required
                    className="rounded-lg border border-slate-700/80 bg-[#181c27] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </label>

                <label className="grid gap-1.5 text-xs text-slate-400">
                  Amount (₹)
                  <input
                    type="number"
                    step="0.01"
                    value={editingTransaction.amount}
                    onChange={(event) => setEditingTransaction({ ...editingTransaction, amount: event.target.value })}
                    required
                    className="rounded-lg border border-slate-700/80 bg-[#181c27] px-3 py-2 text-sm tabular-nums text-white focus:border-indigo-500 focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-xs text-slate-400">
                    Type
                    <select
                      value={editingTransaction.type}
                      onChange={(event) => setEditingTransaction({ ...editingTransaction, type: event.target.value })}
                      className="rounded-lg border border-slate-700/80 bg-[#181c27] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </label>

                  <label className="grid gap-1.5 text-xs text-slate-400">
                    Date
                    <input
                      type="date"
                      value={editingTransaction.date}
                      onChange={(event) => setEditingTransaction({ ...editingTransaction, date: event.target.value })}
                      required
                      className="rounded-lg border border-slate-700/80 bg-[#181c27] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </label>
                </div>

                <label className="grid gap-1.5 text-xs text-slate-400">
                  Category
                  <input
                    type="text"
                    value={editingTransaction.category}
                    onChange={(event) => setEditingTransaction({ ...editingTransaction, category: event.target.value })}
                    required
                    className="rounded-lg border border-slate-700/80 bg-[#181c27] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </label>

                <div className="mt-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingTransaction(null)}
                    className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                  >
                    <Save size={14} />
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {importPreview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="csv-preview-title"
              className="w-full max-w-4xl rounded-xl border border-slate-800 bg-[#12151e] p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 id="csv-preview-title" className="text-lg font-semibold text-white">Preview CSV import</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    {importPreview.fileName} · {importPreview.rows.length} rows
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  aria-label="Cancel CSV import"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mb-4 max-h-72 overflow-auto rounded-lg border border-slate-800">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="sticky top-0 bg-[#181c27] text-slate-400">
                    <tr>
                      {["Title", "Amount", "Type", "Category", "Date"].map((heading) => (
                        <th key={heading} className="px-3 py-2 font-medium">{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {importPreview.rows.slice(0, 10).map((row, index) => (
                      <tr key={`${row.title}-${index}`} className="text-slate-200">
                        <td className="max-w-56 truncate px-3 py-2">{row.title || "—"}</td>
                        <td className="px-3 py-2 tabular-nums">{row.amount || "—"}</td>
                        <td className="px-3 py-2">{row.type || "—"}</td>
                        <td className="px-3 py-2">{row.category || "Auto-categorize"}</td>
                        <td className="px-3 py-2">{row.date || "Today"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {importPreview.rows.length > 10 && (
                <p className="mb-4 text-[10px] text-slate-500">
                  Showing the first 10 rows of {importPreview.rows.length}.
                </p>
              )}
              {csvError && <p role="alert" className="mb-4 text-xs text-rose-400">{csvError}</p>}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCsvImport}
                  disabled={importing}
                  className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <FileUp size={14} />
                  {importing ? "Importing..." : `Import ${importPreview.rows.length} rows`}
                </button>
              </div>
            </section>
          </div>
        )}

        {simulatorOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="upi-simulator-title"
              className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-800 bg-[#12151e] p-5 shadow-2xl sm:p-6"
            >
              <div className="mb-4 flex items-start justify-between gap-4">
                <div>
                  <h2 id="upi-simulator-title" className="text-lg font-semibold text-white">Live UPI Auto-Detect Simulator</h2>
                  <p className="mt-1 text-xs text-slate-400">Run sample bank alerts through the authenticated SMS endpoint.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSimulatorOpen(false)}
                  aria-label="Close UPI simulator"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-3">
                {SMS_TEST_PRESETS.map((preset) => {
                  const result = simulatorResults[preset.id];
                  return (
                    <div key={preset.id} className="rounded-lg border border-slate-800 bg-[#181c27] p-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-xs font-semibold text-white">{preset.label}</h3>
                          <p className="mt-1 break-words text-[11px] leading-relaxed text-slate-400">{preset.body}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSimulatorRun(preset)}
                          disabled={Boolean(simulatorRunning)}
                          className="shrink-0 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                        >
                          {simulatorRunning === preset.id ? "Checking..." : "Run test"}
                        </button>
                      </div>
                      {result && (
                        <p
                          role="status"
                          className={`mt-3 rounded-md border p-2 text-[11px] ${
                            result.status === "logged"
                              ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                              : result.status === "blocked"
                                ? "border-amber-500/20 bg-amber-500/10 text-amber-200"
                                : "border-rose-500/20 bg-rose-500/10 text-rose-300"
                          }`}
                        >
                          {result.status === "logged" && result.transaction
                            ? <>Auto-logged {result.transaction.title} · <CurrencyAmount amount={result.transaction.amount} />. </>
                            : result.status === "blocked"
                              ? "Blocked. "
                              : "Request error. "}
                          {result.reason}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}