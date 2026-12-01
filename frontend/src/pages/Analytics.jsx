import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { UserPlus, Shield } from "lucide-react";
import OfficerLayout from "../components/OfficerLayout";
import { apiFetch, getStoredUser } from "../lib/api";

export default function Analytics() {
  const [data, setData] = useState(null);
  const [users, setUsers] = useState([]);
  const [newOfficer, setNewOfficer] = useState({
    username: "",
    full_name: "",
    email: "",
    city: "New Delhi",
    station_area: "",
    role: "Officer",
    password: "",
  });
  const [msg, setMsg] = useState(null);
  const currentUser = getStoredUser();
  const isAdmin = currentUser?.role === "Admin";

  const load = () => {
    apiFetch("/api/analytics/overview").then(setData).catch(() => {});
    if (isAdmin) {
      apiFetch("/api/auth/users").then(setUsers).catch(() => {});
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch("/api/auth/users", {
        method: "POST",
        body: JSON.stringify(newOfficer),
      });
      setMsg("Officer account created.");
      setNewOfficer({
        username: "",
        full_name: "",
        email: "",
        city: "New Delhi",
        station_area: "",
        role: "Officer",
        password: "",
      });
      load();
    } catch (err) {
      setMsg(err.message);
    }
  };

  const handleToggleActive = async (userId) => {
    setMsg(null);
    try {
      await apiFetch(`/api/auth/users/${userId}/toggle-active`, { method: "PATCH" });
      load();
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <OfficerLayout
      title="Reports & Officer Administration"
      subtitle="Case resolution metrics, match confidence trends, and officer account management"
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4">Cases by City</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.city_breakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="city" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#cbd5e1",
                    borderRadius: "12px",
                  }}
                />
                <Bar dataKey="open" name="Open" fill="#e11d48" radius={[4, 4, 0, 0]} />
                <Bar dataKey="found" name="Found" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4">Match Confidence Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.confidence_distribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="range" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#cbd5e1",
                    borderRadius: "12px",
                  }}
                />
                <Bar dataKey="count" name="Candidates" fill="#1e3a8a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {isAdmin && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 mb-4">
              <Shield className="h-4 w-4 text-indigo-700" />
              Registered Officers &amp; Admins
            </h3>
            <div className="space-y-2.5">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {u.full_name} <span className="text-xs text-slate-500">(@{u.username})</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {u.station_area}, {u.city}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                      {u.role}
                    </span>
                    {u.username !== currentUser?.username && (
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u.id)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                          u.is_active
                            ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        {u.is_active ? "Deactivate" : "Activate"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleCreateUser}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
          >
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <UserPlus className="h-4 w-4 text-indigo-700" />
              Create Officer Account
            </h3>
            {msg && <div className="text-xs font-medium text-emerald-700">{msg}</div>}
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Username"
                value={newOfficer.username}
                onChange={(e) => setNewOfficer({ ...newOfficer, username: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                required
                placeholder="Full Name"
                value={newOfficer.full_name}
                onChange={(e) => setNewOfficer({ ...newOfficer, full_name: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                required
                type="email"
                placeholder="Email"
                value={newOfficer.email}
                onChange={(e) => setNewOfficer({ ...newOfficer, email: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                required
                type="password"
                placeholder="Password"
                value={newOfficer.password}
                onChange={(e) => setNewOfficer({ ...newOfficer, password: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                placeholder="City"
                value={newOfficer.city}
                onChange={(e) => setNewOfficer({ ...newOfficer, city: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <select
                value={newOfficer.role}
                onChange={(e) => setNewOfficer({ ...newOfficer, role: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="Officer">Officer</option>
                <option value="Admin">Admin</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-900 py-2.5 text-sm font-bold text-white hover:bg-indigo-800"
            >
              Add Officer
            </button>
          </form>
        </div>
      )}
    </OfficerLayout>
  );
}
