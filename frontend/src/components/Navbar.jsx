import { Link, useLocation } from "react-router-dom";
import { HeartHandshake, Camera, Bell, Lock } from "lucide-react";
import { getToken } from "../lib/api";

export default function Navbar() {
  const { pathname } = useLocation();
  const isLoggedIn = Boolean(getToken());

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-900 text-white shadow-sm">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Safe<span className="text-indigo-700">Return</span>
            </span>
            <span className="ml-2 hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 sm:inline-block">
              Missing Person Recovery
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/"
            onClick={() => {
              const el = document.getElementById("active-alerts");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              pathname === "/"
                ? "bg-slate-100 text-slate-900"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Bell className="h-4 w-4 text-amber-600" />
            <span className="hidden sm:inline">Active Alerts</span>
          </Link>

          <Link
            to="/report-sighting"
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              pathname === "/report-sighting"
                ? "bg-emerald-700 text-white"
                : "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
            }`}
          >
            <Camera className="h-4 w-4" />
            <span>Report Sighting</span>
          </Link>

          <Link
            to={isLoggedIn ? "/officer/dashboard" : "/officer/login"}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-900"
          >
            <Lock className="h-4 w-4 text-indigo-700" />
            <span>{isLoggedIn ? "Officer Desk" : "Officer Login"}</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
