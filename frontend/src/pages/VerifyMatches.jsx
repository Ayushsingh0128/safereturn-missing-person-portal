import { useEffect, useState } from "react";
import { Check, X, Sparkles, MapPin, Phone, RefreshCw } from "lucide-react";
import OfficerLayout from "../components/OfficerLayout";
import { apiFetch, mediaUrl } from "../lib/api";

export default function VerifyMatches() {
  const [candidates, setCandidates] = useState([]);
  const [filter, setFilter] = useState("PENDING");
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const load = () => {
    setLoading(true);
    apiFetch(`/api/matching/candidates?status=${filter}`)
      .then(setCandidates)
      .catch(() => setCandidates([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [filter]);

  const handleVerify = async (id, decision) => {
    await apiFetch(`/api/matching/candidates/${id}/verify`, {
      method: "POST",
      body: JSON.stringify({ decision }),
    });
    load();
  };

  const handleRunScan = async () => {
    setScanning(true);
    try {
      await apiFetch("/api/matching/run-scan", { method: "POST" });
      load();
    } finally {
      setScanning(false);
    }
  };

  return (
    <OfficerLayout
      title="Review Potential Matches"
      subtitle="Compare reported missing person photos with community sightings before confirming a match"
      actions={
        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="PENDING">Pending Review</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="REJECTED">Rejected</option>
            <option value="ALL">All</option>
          </select>
          <button
            onClick={handleRunScan}
            disabled={scanning}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-900 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-800"
          >
            <RefreshCw className={`h-4 w-4 ${scanning ? "animate-spin" : ""}`} />
            Rescan All
          </button>
        </div>
      }
    >
      {loading ? (
        <div className="text-slate-500">Loading match candidates...</div>
      ) : candidates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
          No {filter.toLowerCase()} match candidates right now.
        </div>
      ) : (
        <div className="space-y-5">
          {candidates.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800 border border-indigo-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    {item.confidence_percent}% Similarity (score: {item.similarity_score})
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    {item.case.case_number}
                  </span>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  Status: {item.status}
                </span>
              </div>

              <div className="mt-5 grid gap-6 md:grid-cols-2">
                <div className="flex gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <img
                    src={mediaUrl(item.case.photo_url)}
                    alt={item.case.person_name}
                    className="h-36 w-28 rounded-lg object-cover shrink-0"
                  />
                  <div className="space-y-1.5 text-xs">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                      Registered Missing Case
                    </div>
                    <div className="text-base font-bold text-slate-900">{item.case.person_name}</div>
                    <div className="text-slate-600">
                      {item.case.age} yrs · {item.case.gender}
                    </div>
                    <div className="flex items-center gap-1 text-slate-700">
                      <MapPin className="h-3.5 w-3.5 text-rose-600" />
                      {item.case.last_seen_location}, {item.case.city}
                    </div>
                    <div className="flex items-center gap-1 text-slate-500">
                      <Phone className="h-3.5 w-3.5" />
                      Complainant: {item.case.complainant_phone}
                    </div>
                  </div>
                </div>

                <div className="flex gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <img
                    src={mediaUrl(item.sighting.photo_url)}
                    alt="Sighting"
                    className="h-36 w-28 rounded-lg object-cover shrink-0"
                  />
                  <div className="space-y-1.5 text-xs">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                      Public Sighting ({item.sighting.source_type})
                    </div>
                    <div className="text-sm font-bold text-slate-900">
                      Seen at {item.sighting.location}
                    </div>
                    <div className="text-slate-600">City: {item.sighting.city}</div>
                    <div className="text-slate-700">
                      Reporter: {item.sighting.reporter_name}{" "}
                      {item.sighting.reporter_phone ? `(${item.sighting.reporter_phone})` : ""}
                    </div>
                    {item.sighting.notes && (
                      <div className="text-slate-500 italic">&ldquo;{item.sighting.notes}&rdquo;</div>
                    )}
                  </div>
                </div>
              </div>

              {item.status === "PENDING" && (
                <div className="mt-5 flex flex-wrap justify-end gap-3">
                  <button
                    onClick={() => handleVerify(item.id, "REJECTED")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-600 hover:text-white transition"
                  >
                    <X className="h-4 w-4" />
                    Reject Match
                  </button>
                  <button
                    onClick={() => handleVerify(item.id, "CONFIRMED")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition"
                  >
                    <Check className="h-4 w-4" />
                    Confirm Match &amp; Mark Found
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </OfficerLayout>
  );
}
