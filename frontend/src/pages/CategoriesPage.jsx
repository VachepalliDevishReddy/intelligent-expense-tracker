import { useEffect, useState, useMemo } from "react";
import { Check, Pencil, Plus, Tag, Trash2, X } from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import API from "../api";

const DEFAULT_CATEGORIES = [
  "General",
  "Food & Dining",
  "Shopping",
  "Transport",
  "Bills & Utilities",
  "Entertainment",
];

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [newCategory, setNewCategory] = useState("");
  const [transactions, setTransactions] = useState([]);
  const [editingId, setEditingId] = useState("");
  const [editingName, setEditingName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [categoryResponse, transactionResponse] = await Promise.all([
          API.get("/categories"),
          API.get("/transactions"),
        ]);
        let savedCategories = categoryResponse.data;
        if (savedCategories.length === 0) {
          const createdCategories = await Promise.all(
            DEFAULT_CATEGORIES.map((name) => API.post("/categories", { name }))
          );
          savedCategories = createdCategories.map((response) => response.data);
        }
        setCategories(savedCategories);
        setTransactions(transactionResponse.data);
      } catch (err) {
        setError(err.response?.data?.message || err.message);
      }
    };

    fetchData();
  }, []);

  const handleAddCategory = async (event) => {
    event.preventDefault();
    try {
      const { data } = await API.post("/categories", { name: newCategory.trim() });
      setCategories((prev) => [...prev, data]);
      setNewCategory("");
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    }
  };

  const handleSaveCategory = async (id) => {
    try {
      const { data } = await API.put(`/categories/${id}`, { name: editingName.trim() });
      setCategories((prev) => prev.map((category) => category._id === id ? data : category));
      setEditingId("");
      setEditingName("");
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      await API.delete(`/categories/${id}`);
      setCategories((prev) => prev.filter((category) => category._id !== id));
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    }
  };

  // Compute transaction counts and spending per category
  const categoryStats = useMemo(() => {
    const stats = {};
    categories.forEach(({ name }) => {
      stats[name] = { count: 0, totalAmount: 0 };
    });

    transactions.forEach((t) => {
      const cat = t.category || "General";
      if (!stats[cat]) {
        stats[cat] = { count: 0, totalAmount: 0 };
      }
      stats[cat].count += 1;
      if (t.type === "expense") {
        stats[cat].totalAmount += Number(t.amount);
      }
    });

    return stats;
  }, [categories, transactions]);

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0d14] font-sans text-slate-200 md:flex-row">
      <Sidebar />

      <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <Header />

        <div className="mb-6">
          <h1 className="text-xl font-bold text-white">Expense Categories</h1>
          <p className="text-xs text-slate-400">Organize and manage tags used to classify your transactions.</p>
        </div>

        {error && <p role="alert" className="mb-4 text-xs text-rose-400">{error}</p>}

        {/* Add New Category Form */}
        <div className="bg-[#12151e] p-4 rounded-xl border border-slate-800 mb-6">
          <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <Plus size={16} className="text-indigo-400" /> Create Custom Category
          </h3>
          <form onSubmit={handleAddCategory} className="flex gap-3 max-w-md">
            <input
              type="text"
              placeholder="Category Name (e.g. Travel, Gym)"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="flex-1 bg-[#181c27] border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-lg px-4 py-2 text-xs transition flex items-center gap-1 cursor-pointer"
            >
              <Plus size={14} /> Add Category
            </button>
          </form>
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((category) => {
            const stats = categoryStats[category.name] || { count: 0, totalAmount: 0 };

            return (
              <div
                key={category._id}
                className="bg-[#12151e] border border-slate-800 rounded-xl p-4 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
                    <Tag size={18} />
                  </div>
                  <div>
                    {editingId === category._id ? (
                      <input
                        type="text"
                        value={editingName}
                        onChange={(event) => setEditingName(event.target.value)}
                        aria-label="Edit category name"
                        className="bg-[#181c27] border border-slate-700/80 rounded px-2 py-1 text-xs text-white"
                      />
                    ) : (
                      <p className="font-semibold text-white text-xs">{category.name}</p>
                    )}
                    <p className="text-[11px] text-slate-400">
                      {stats.count} items logged • ₹{stats.totalAmount} spent
                    </p>
                  </div>
                </div>

                {category.name !== "General" && (
                  <div className="flex items-center gap-1">
                    {editingId === category._id ? (
                      <>
                        <button
                          onClick={() => handleSaveCategory(category._id)}
                          className="text-emerald-400 hover:bg-slate-800 p-1.5 rounded-lg"
                          title="Save category"
                          aria-label="Save category"
                        >
                          <Check size={16} />
                        </button>
                        <button
                          onClick={() => {
                            setEditingId("");
                            setEditingName("");
                          }}
                          className="text-slate-400 hover:bg-slate-800 p-1.5 rounded-lg"
                          title="Cancel editing"
                          aria-label="Cancel editing"
                        >
                          <X size={16} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            setEditingId(category._id);
                            setEditingName(category.name);
                          }}
                          className="text-slate-500 hover:text-indigo-400 p-1.5 rounded-lg hover:bg-slate-800 transition"
                          title="Edit category"
                          aria-label={`Edit ${category.name}`}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteCategory(category._id)}
                          className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-800 transition"
                          title="Delete Category"
                          aria-label={`Delete ${category.name}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}