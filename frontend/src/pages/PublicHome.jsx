import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Camera,
  MapPin,
  Search,
  Users,
  Calendar,
  ArrowRight,
  HeartHandshake,
  Info,
  Printer,
  X,
} from "lucide-react";
import Navbar from "../components/Navbar";
import MapView from "../components/MapView";
import { apiFetch, mediaUrl } from "../lib/api";

export default function PublicHome() {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [cityFilter, setCityFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [selectedCase, setSelectedCase] = useState(null);

  useEffect(() => {
    apiFetch("/api/cases/public")
      .then((data) => setCases(data))
      .catch(() => setCases([]))
      .finally(() => setLoading(false));
  }, []);

  const cities = Array.from(new Set(cases.map((c) => c.city))).sort();
  const filtered = cases.filter((c) => {
    if (cityFilter !== "all" && c.city !== cityFilter) return false;
    if (priorityFilter !== "all" && c.priority !== priorityFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const hay = `${c.person_name} ${c.case_number} ${c.city} ${c.last_seen_location} ${c.clothing_description || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />

      {/* Hero */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-indigo-50/70 via-white to-slate-50 py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <HeartHandshake className="h-3.5 w-3.5 text-emerald-600" />
              Community &amp; Police Missing Person Recovery Network
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Helping Families &amp; Communities{" "}
              <span className="text-indigo-800">Bring Loved Ones Home</span>
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg">
              If you have seen someone who appears lost or matches an active missing person report,
              share a photo or short clip—anonymously if you prefer. Our system helps officers
              connect sightings to active cases quickly.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/report-sighting"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <Camera className="h-4 w-4" />
                Report a Sighting
              </Link>
              <Link
                to="/officer/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-900"
              >
                Officer Recovery Desk
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Active Alerts Board */}
      <section id="active-alerts" className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Active Missing Person Notices</h2>
            <p className="text-sm text-slate-600">
              {filtered.length} active notice(s). Click any card for full details or to report a
              sighting.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search name, city, case #..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white pl-9 pr-8 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All Cities</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All Priorities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="NORMAL">Normal</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl bg-white border border-slate-200" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Users className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">No active notices right now</h3>
            <p className="mt-1 text-sm text-slate-500">
              Officers can register new missing person reports from the Officer Recovery Desk.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((c) => (
              <div
                key={c.id}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-indigo-300 hover:shadow-md flex flex-col"
              >
                <div
                  onClick={() => setSelectedCase(c)}
                  className="relative h-56 w-full overflow-hidden bg-slate-100 cursor-pointer"
                >
                  <img
                    src={mediaUrl(c.photo_url)}
                    alt={c.person_name}
                    className="h-full w-full object-cover object-center transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3 flex gap-2">
                    <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
                      {c.priority}
                    </span>
                    <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800 shadow-sm">
                      {c.case_number}
                    </span>
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-baseline justify-between">
                      <h3 className="text-lg font-bold text-slate-900">{c.person_name}</h3>
                      <span className="text-xs font-medium text-slate-500">
                        {c.age} yrs · {c.gender}
                      </span>
                    </div>
                    <div className="mt-2 space-y-1 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                        <span>
                          {c.last_seen_location}, {c.city}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>Last seen: {c.last_seen_date}</span>
                      </div>
                    </div>
                    {c.clothing_description && (
                      <p className="mt-2.5 line-clamp-2 text-xs text-slate-500">
                        Wearing: {c.clothing_description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCase(c)}
                      className="flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Info className="h-3.5 w-3.5" />
                      Details
                    </button>
                    <Link
                      to="/report-sighting"
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-50 py-2 text-xs font-semibold text-emerald-800 border border-emerald-200 transition hover:bg-emerald-600 hover:text-white"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Report Sighting
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Public Quick-View & Printable Poster Modal */}
      {selectedCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-rose-600">
                  Missing Person Notice · {selectedCase.case_number}
                </span>
                <h2 className="text-xl font-extrabold text-slate-900">{selectedCase.person_name}</h2>
              </div>
              <button
                onClick={() => setSelectedCase(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 print:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <img
                src={mediaUrl(selectedCase.photo_url)}
                alt={selectedCase.person_name}
                className="h-64 w-full rounded-xl object-cover bg-slate-100"
              />
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">Age / Gender</span>
                  <span className="font-semibold text-slate-900">
                    {selectedCase.age} yrs · {selectedCase.gender}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">City</span>
                  <span className="font-semibold text-slate-900">{selectedCase.city}</span>
                </div>
                <div className="border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500 block text-xs">Last Seen Location</span>
                  <span className="font-semibold text-slate-900">
                    {selectedCase.last_seen_location} ({selectedCase.last_seen_date})
                  </span>
                </div>
                {selectedCase.clothing_description && (
                  <div className="border-b border-slate-100 pb-1.5">
                    <span className="text-slate-500 block text-xs">Clothing</span>
                    <span className="text-slate-800">{selectedCase.clothing_description}</span>
                  </div>
                )}
                {selectedCase.identifying_marks && (
                  <div>
                    <span className="text-slate-500 block text-xs">Identifying Marks</span>
                    <span className="text-slate-800">{selectedCase.identifying_marks}</span>
                  </div>
                )}
              </div>
            </div>

            {selectedCase.latitude != null && selectedCase.longitude != null && (
              <div className="mt-4 print:hidden">
                <MapView
                  height="180px"
                  center={[selectedCase.latitude, selectedCase.longitude]}
                  zoom={12}
                  markers={[
                    {
                      id: selectedCase.id,
                      type: "CASE",
                      title: selectedCase.person_name,
                      subtitle: selectedCase.last_seen_location,
                      status: selectedCase.status,
                      lat: selectedCase.latitude,
                      lng: selectedCase.longitude,
                    },
                  ]}
                />
              </div>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-3 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                <Printer className="h-4 w-4" />
                Print Missing Poster
              </button>
              <Link
                to="/report-sighting"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Camera className="h-4 w-4" />
                Report a Sighting
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* How It Works */}
      <section className="border-t border-slate-200 bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-lg font-bold text-slate-900">How SafeReturn Works</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">Step 1</div>
              <div className="mt-1 text-base font-bold text-slate-900">Report &amp; Verify</div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Station officers file verified missing person reports with last-seen location,
                description, and photo.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">Step 2</div>
              <div className="mt-1 text-base font-bold text-slate-900">Community Sighting</div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Citizens submit photos or video clips of potential sightings—anonymously if
                preferred—with map location.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-700">Step 3</div>
              <div className="mt-1 text-base font-bold text-slate-900">Officer Confirmation</div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Potential facial matches are queued for side-by-side officer review before families
                are notified.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-900 text-slate-300 py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <div>
            <div className="font-bold text-white text-sm">SafeReturn — Missing Person Recovery Portal</div>
            <p className="mt-1 text-slate-400">
              All sightings are reviewed by authorized officers before any case status is updated.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-slate-300">
            <span>Emergency: <strong className="text-white">112</strong></span>
            <span>Childline: <strong className="text-white">1098</strong></span>
            <span>Women Helpline: <strong className="text-white">1091</strong></span>
          </div>
        </div>
      </footer>
    </div>
  );
}
