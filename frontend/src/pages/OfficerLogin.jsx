import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  HeartHandshake,
  Lock,
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  ShieldCheck,
  UserCheck,
  CheckCircle2,
} from "lucide-react";
import { apiFetch, setAuth } from "../lib/api";

export default function OfficerLogin() {
  const [tab, setTab] = useState("login"); // "login" | "register"
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Registration request fields
  const [regForm, setRegForm] = useState({
    username: "",
    full_name: "",
    email: "",
    city: "New Delhi",
    station_area: "",
    password: "",
  });

  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const data = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setAuth(data.access_token, data.user);
      navigate("/officer/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterRequest = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiFetch("/api/auth/register-request", {
        method: "POST",
        body: JSON.stringify(regForm),
      });
      setSuccessMsg(res.message);
      setRegForm({
        username: "",
        full_name: "",
        email: "",
        city: "New Delhi",
        station_area: "",
        password: "",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Institutional Panel */}
      <div className="bg-indigo-950 text-white lg:w-5/12 p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-200 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Public Portal
          </Link>

          <div className="mt-10 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 border border-white/20">
              <HeartHandshake className="h-6 w-6 text-emerald-400" />
            </div>
            <div>
              <div className="text-xl font-bold tracking-tight">SafeReturn</div>
              <div className="text-xs text-indigo-200">Missing Person Recovery Desk</div>
            </div>
          </div>

          <h1 className="mt-8 text-2xl sm:text-3xl font-extrabold leading-tight">
            Authorized Law Enforcement &amp; Case Coordination Portal
          </h1>
          <p className="mt-3 text-sm text-indigo-200 leading-relaxed">
            Manage active missing person reports, review community sighting matches, and coordinate
            verified recoveries across police stations.
          </p>
        </div>

        <div className="mt-10 space-y-3 border-t border-white/10 pt-6 text-xs text-indigo-200">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>JWT-authenticated sessions with bcrypt credential hashing</span>
          </div>
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Role-based access control (Admin &amp; Station Officer)</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Human-in-the-loop verification &amp; full case audit logs</span>
          </div>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm">
          {/* Tabs */}
          <div className="flex rounded-xl bg-slate-100 p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                tab === "login" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Officer Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                tab === "register" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Request Access
            </button>
          </div>

          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {tab === "login" ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Officer Email or Username
                </label>
                <input
                  required
                  type="text"
                  placeholder="Enter your email or username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <input
                    required
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-900 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-800 disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                {loading ? "Verifying Credentials..." : "Sign In to Recovery Desk"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterRequest} className="space-y-3">
              <p className="text-xs text-slate-500">
                New station officers can request an account. An Admin must activate it before you
                can sign in.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Username *"
                  value={regForm.username}
                  onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                <input
                  required
                  placeholder="Full Name *"
                  value={regForm.full_name}
                  onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                <input
                  required
                  type="email"
                  placeholder="Official Email *"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  className="col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                <input
                  required
                  placeholder="City *"
                  value={regForm.city}
                  onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                <input
                  required
                  placeholder="Police Station *"
                  value={regForm.station_area}
                  onChange={(e) => setRegForm({ ...regForm, station_area: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                <input
                  required
                  type="password"
                  placeholder="Password *"
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  className="col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {loading ? "Submitting Request..." : "Submit Access Request"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
