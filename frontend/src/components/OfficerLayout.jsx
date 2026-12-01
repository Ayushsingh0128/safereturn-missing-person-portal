import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FolderKanban,
  CheckCircle2,
  Eye,
  Video,
  GitCompare,
  BarChart3,
  LogOut,
  HeartHandshake,
  ExternalLink,
} from "lucide-react";
import { apiFetch, clearAuth, getStoredUser } from "../lib/api";

const NAV_ITEMS = [
  { to: "/officer/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/officer/cases", label: "Missing Cases", icon: FolderKanban },
  { to: "/officer/sightings", label: "Community Sightings", icon: Eye },
  { to: "/officer/verify-matches", label: "Review Matches", icon: CheckCircle2, badgeKey: "pending" },
  { to: "/officer/live-scan", label: "Camera & Video Check", icon: Video },
  { to: "/officer/compare", label: "Photo Match Check", icon: GitCompare },
  { to: "/officer/analytics", label: "Reports & Officers", icon: BarChart3 },
];

export default function OfficerLayout({ children, title, subtitle, actions }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const user = getStoredUser();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    apiFetch("/api/analytics/overview")
      .then((d) => setPendingCount(d?.kpis?.pending_verifications || 0))
      .catch(() => {});
  }, [pathname]);

  const handleLogout = () => {
    clearAuth();
    navigate("/officer/login");
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-900 text-white">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-bold text-slate-900">
              Safe<span className="text-indigo-700">Return</span>
            </div>
            <div className="text-[11px] font-medium text-slate-500">Officer Recovery Desk</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon, badgeKey }) => {
            const active = pathname === to || pathname.startsWith(to + "/");
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-indigo-50 text-indigo-900 ring-1 ring-indigo-200 font-semibold"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 ${active ? "text-indigo-700" : "text-slate-500"}`} />
                  {label}
                </span>
                {badgeKey === "pending" && pendingCount > 0 && (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <Link
            to="/"
            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <span>Public Portal</span>
            <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
          </Link>

          {user && (
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 truncate">
                  {user.full_name}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    user.role === "Admin"
                      ? "bg-indigo-100 text-indigo-800"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <div className="mt-0.5 text-xs text-slate-500 truncate">
                {user.station_area}, {user.city}
              </div>
              <button
                onClick={handleLogout}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Mobile top bar */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <span className="font-bold text-slate-900">SafeReturn Desk</span>
          <div className="flex items-center gap-2 overflow-x-auto">
            {NAV_ITEMS.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium ${
                  pathname === to ? "bg-indigo-900 text-white" : "text-slate-600"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>

        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
          {(title || actions) && (
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                {title && <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>}
                {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
              </div>
              {actions && <div className="flex items-center gap-2.5">{actions}</div>}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
