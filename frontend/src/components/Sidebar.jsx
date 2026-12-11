import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, Receipt, Tag, Wallet } from "lucide-react";

export default function Sidebar() {
  const location = useLocation();

  const links = [
    { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { name: "Transactions", path: "/transactions", icon: Receipt },
    { name: "Categories", path: "/categories", icon: Tag },
    { name: "Budgets", path: "/budgets", icon: Wallet },
  ];

  return (
    <aside className="w-64 bg-[#12151e] border-r border-slate-800 p-4 flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-2 px-2 mb-8">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm">
            ₹
          </div>
          <span className="font-bold text-white text-sm tracking-wide">ExpenseTracker</span>
        </div>

        <nav className="space-y-1">
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.path || (link.path === "/dashboard" && location.pathname === "/");
            return (
              <Link
                key={link.path}
                to={link.path}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                    : "text-slate-400 hover:text-white hover:bg-[#181c27]"
                }`}
              >
                <Icon size={16} />
                {link.name}
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}