import { useEffect, useState } from "react";
import { MapPin, Phone, Clock, EyeOff, Search } from "lucide-react";
import OfficerLayout from "../components/OfficerLayout";
import { apiFetch, mediaUrl } from "../lib/api";

const STATUS_STYLES = {
  UNMATCHED: "bg-slate-100 text-slate-700 border-slate-300",
  CANDIDATE: "bg-amber-50 text-amber-800 border-amber-200",
  CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  DISMISSED: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function Sightings() {
  const [sightings, setSightings] = useState([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch("/api/sightings")
      .then(setSightings)
      .catch(() => setSightings([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDismiss = async (id) => {
    await apiFetch(`/api/sightings/${id}/dismiss`, { method: "POST" });
    load();
  };

  const filtered = sightings.filter((s) => {
    if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
    if (
      query &&
      !s.location.toLowerCase().includes(query.toLowerCase()) &&
      !s.city.toLowerCase().includes(query.toLowerCase()) &&
      !(s.reporter_name || "").toLowerCase().includes(query.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <OfficerLayout
      title="Community Sightings Inbox"
      subtitle="All photo and video sightings submitted by citizens, including unmatched leads"
    >
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by city, location, or reporter..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-4 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
        >
          <option value="ALL">All Sightings</option>
          <option value="UNMATCHED">Unmatched</option>
          <option value="CANDIDATE">Match Candidate</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="DISMISSED">Dismissed</option>
        </select>
      </div>

      {loading ? (
        <div className="text-slate-500">Loading community sightings...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
          No community sightings match your filter.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col"
            >
              <div className="relative h-48 bg-slate-100">
                <img
                  src={mediaUrl(s.photo_url)}
                  alt="Sighting"
                  className="h-full w-full object-cover"
                />
                <span
                  className={`absolute top-3 left-3 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    STATUS_STYLES[s.status] || STATUS_STYLES.UNMATCHED
                  }`}
                >
                  {s.status}
                </span>
                <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  {s.source_type}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 text-sm">
                    <MapPin className="h-4 w-4 text-indigo-600 shrink-0" />
                    <span>
                      {s.location}, {s.city}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    Reporter: <span className="font-medium">{s.reporter_name}</span>
                  </div>
                  {s.reporter_phone && (
                    <div className="flex items-center gap-1 text-slate-500">
                      <Phone className="h-3.5 w-3.5" />
                      {s.reporter_phone}
                    </div>
                  )}
                  {s.notes && (
                    <p className="text-slate-500 italic line-clamp-2">&ldquo;{s.notes}&rdquo;</p>
                  )}
                  <div className="flex items-center gap-1 text-[11px] text-slate-400 pt-1">
                    <Clock className="h-3 w-3" />
                    {new Date(s.created_at).toLocaleString()}
                  </div>
                </div>

                {s.status === "UNMATCHED" && (
                  <button
                    onClick={() => handleDismiss(s.id)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    Dismiss Lead
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </OfficerLayout>
  );
}
