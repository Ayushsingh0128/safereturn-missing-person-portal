import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  AlertTriangle,
  Eye,
  UserCheck,
  Video,
  Plus,
  RefreshCw,
} from "lucide-react";
import OfficerLayout from "../components/OfficerLayout";
import MapView from "../components/MapView";
import { apiFetch } from "../lib/api";

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState(null);

  const load = () => {
    apiFetch("/api/analytics/overview")
      .then(setData)
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleBatchScan = async () => {
    setScanning(true);
    setScanMsg(null);
    try {
      const res = await apiFetch("/api/matching/run-scan", { method: "POST" });
      setScanMsg(`Sighting scan complete: ${res.new_candidates} new potential match(es) ready for review.`);
      load();
    } catch (err) {
      setScanMsg(err.message);
    } finally {
      setScanning(false);
    }
  };

  const kpis = data?.kpis || {
    total_cases: 0,
    open_cases: 0,
    match_pending_cases: 0,
    found_cases: 0,
    total_sightings: 0,
    pending_verifications: 0,
    resolution_rate: 0,
  };

  return (
    <OfficerLayout
      title="Officer Recovery Dashboard"
      subtitle="Overview of active missing person cases, community sightings, and pending match reviews"
      actions={
        <>
          <button
            onClick={handleBatchScan}
            disabled={scanning}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 text-indigo-700 ${scanning ? "animate-spin" : ""}`} />
            {scanning ? "Scanning..." : "Scan New Sightings"}
          </button>
          <Link
            to="/officer/cases"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-900 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-800"
          >
            <Plus className="h-4 w-4" />
            Register Case
          </Link>
        </>
      }
    >
      {scanMsg && (
        <div className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
          {scanMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Active Open Cases</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            {kpis.open_cases + kpis.match_pending_cases}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {kpis.match_pending_cases} awaiting officer review
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Persons Reunited</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-emerald-700">{kpis.found_cases}</div>
          <div className="mt-1 text-xs text-slate-500">
            {kpis.resolution_rate}% resolution rate
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Matches to Review</span>
            <UserCheck className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-amber-600">
            {kpis.pending_verifications}
          </div>
          <Link to="/officer/verify-matches" className="mt-1 inline-block text-xs font-semibold text-indigo-700 hover:underline">
            Review match queue &rarr;
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Community Sightings</span>
            <Eye className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">{kpis.total_sightings}</div>
          <div className="mt-1 text-xs text-slate-500">Submitted photos &amp; video clips</div>
        </div>
      </div>

      {/* Geospatial Map + City Breakdown */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Case &amp; Sighting Locations</h2>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Open
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Match Pending
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Found
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Sighting
              </span>
            </div>
          </div>
          <MapView markers={data?.map_markers || []} height="380px" showSearch />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-3">Cases by City</h2>
            {!data?.city_breakdown?.length ? (
              <div className="text-sm text-slate-500 py-8 text-center">
                No cases registered yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.city_breakdown.map((row) => (
                  <div
                    key={row.city}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{row.city}</div>
                      <div className="text-xs text-slate-500">
                        Open: {row.open + row.pending} · Found: {row.found}
                      </div>
                    </div>
                    <span className="rounded-lg bg-indigo-50 border border-indigo-200 px-2.5 py-1 text-xs font-bold text-indigo-800">
                      {row.total}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200">
            <Link
              to="/officer/live-scan"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-50 py-2.5 text-sm font-semibold text-indigo-900 border border-indigo-200 hover:bg-indigo-900 hover:text-white transition"
            >
              <Video className="h-4 w-4" />
              Open Camera &amp; Video Check
            </Link>
          </div>
        </div>
      </div>
    </OfficerLayout>
  );
}
