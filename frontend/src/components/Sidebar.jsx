import { Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Receipt, Tag, Wallet } from "lucide-react";

export default function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user")) || {};
    } catch {
      return {};
    }
  })();

  const handleLogout = () => {
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  const links = [
    { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { name: "Transactions", path: "/transactions", icon: Receipt },
    { name: "Categories", path: "/categories", icon: Tag },
    { name: "Budgets", path: "/budgets", icon: Wallet },
  ];

  return (
    <aside className="w-full shrink-0 border-b border-slate-800 bg-[#12151e] p-3 md:min-h-screen md:w-64 md:border-b-0 md:border-r md:p-4 flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-2 px-2 mb-4 md:mb-8">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm">
            ₹
          </div>
          <span className="font-bold text-white text-sm tracking-wide">ExpenseTracker</span>
        </div>

        <nav className="flex flex-wrap gap-1 md:block md:space-y-1">
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.path || (link.path === "/dashboard" && location.pathname === "/");
            return (
              <Link
                key={link.path}
                to={link.path}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-xs font-medium transition sm:flex-none sm:justify-start md:flex md:gap-3 md:px-3 ${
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
      <button
        type="button"
        onClick={handleLogout}
        className="mt-3 flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-400 transition hover:bg-[#181c27] hover:text-white md:justify-start"
      >
        <LogOut size={16} />
        Logout{user.name ? ` · ${user.name}` : ""}
      </button>
    </aside>
  );
}