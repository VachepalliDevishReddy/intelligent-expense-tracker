import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import TransactionsPage from "./pages/TransactionsPage";
import CategoriesPage from "./pages/CategoriesPage";
import BudgetsPage from "./pages/BudgetsPage";
import Login from "./pages/Login";
import Register from "./pages/Register";

function Navigation() {
  const location = useLocation();
  const navItems = [
    { name: "Dashboard", path: "/" },
    { name: "Transactions", path: "/transactions" },
    { name: "Categories", path: "/categories" },
    { name: "Budgets", path: "/budgets" },
  ];

  return (
    <nav style={{ display: "flex", gap: "1rem", padding: "1rem", background: "#1f2937" }}>
      {navItems.map((item) => {
        const isActive = location.pathname === item.path || (item.path === "/" && location.pathname === "/dashboard");
        return (
          <Link
            key={item.path}
            to={item.path}
            style={{
              padding: "0.5rem 1rem",
              borderRadius: "6px",
              textDecoration: "none",
              color: isActive ? "#ffffff" : "#9ca3af",
              backgroundColor: isActive ? "#374151" : "transparent",
              fontWeight: isActive ? "600" : "normal",
            }}
          >
            {item.name}
          </Link>
        );
      })}
    </nav>
  );
}

function ProtectedRoute({ children }) {
  let isAuthenticated = false;

  try {
    const user = JSON.parse(localStorage.getItem("user"));
    isAuthenticated = Boolean(user?.token);
  } catch {
    isAuthenticated = false;
  }

  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <div style={{ minHeight: "100vh", backgroundColor: "#111827", color: "#ffffff" }}>
        <main style={{ padding: "1.5rem" }}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Navigation />
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Navigation />
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/transactions"
              element={
                <ProtectedRoute>
                  <Navigation />
                  <TransactionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/categories"
              element={
                <ProtectedRoute>
                  <Navigation />
                  <CategoriesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/budgets"
              element={
                <ProtectedRoute>
                  <Navigation />
                  <BudgetsPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}