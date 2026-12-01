import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, MapPin, Calendar, X, Upload, CheckCircle2 } from "lucide-react";
import OfficerLayout from "../components/OfficerLayout";
import MapView from "../components/MapView";
import FacePreviewCanvas from "../components/FacePreviewCanvas";
import { apiFetch, mediaUrl } from "../lib/api";

const STATUS_BADGE = {
  OPEN: "bg-rose-50 text-rose-700 border-rose-200",
  MATCH_PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  FOUND: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CLOSED: "bg-slate-100 text-slate-700 border-slate-300",
};

export default function Cases() {
  const [cases, setCases] = useState([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showModal, setShowModal] = useState(false);

  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [detectedFaces, setDetectedFaces] = useState([]);
  const [faceIndex, setFaceIndex] = useState(0);
  const [detecting, setDetecting] = useState(false);
  const [pickedCoords, setPickedCoords] = useState(null);

  const [form, setForm] = useState({
    person_name: "",
    age: "",
    gender: "Male",
    height_cm: "",
    clothing_description: "",
    identifying_marks: "",
    last_seen_location: "",
    city: "New Delhi",
    last_seen_date: new Date().toISOString().slice(0, 10),
    complainant_name: "",
    complainant_phone: "",
    complainant_email: "",
    priority: "HIGH",
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  const loadCases = () => {
    const params = new URLSearchParams();
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    apiFetch(`/api/cases?${params.toString()}`)
      .then(setCases)
      .catch(() => setCases([]));
  };

  useEffect(() => {
    loadCases();
  }, [statusFilter]);

  const displayedCases = cases.filter((c) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return `${c.person_name} ${c.case_number} ${c.city} ${c.last_seen_location}`
      .toLowerCase()
      .includes(q);
  });

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
    setDetectedFaces([]);
    setFaceIndex(0);
    setDetecting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiFetch("/api/cases/detect-face", { method: "POST", body: fd });
      setDetectedFaces(res.faces || []);
    } catch {
      setDetectedFaces([]);
    } finally {
      setDetecting(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!photo) {
      setFormError("Please upload a clear face photo.");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== "" && v !== null) fd.append(k, v);
      });
      fd.append("face_index", String(faceIndex));
      if (pickedCoords) {
        fd.append("latitude", String(pickedCoords.lat));
        fd.append("longitude", String(pickedCoords.lng));
      }
      fd.append("photo", photo);
      await apiFetch("/api/cases", { method: "POST", body: fd });
      setShowModal(false);
      setPhoto(null);
      setPreviewUrl(null);
      loadCases();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <OfficerLayout
      title="Missing Person Cases"
      subtitle="Manage registered cases, filter by status, or file a new missing person report"
      actions={
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-900 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-800"
        >
          <Plus className="h-4 w-4" />
          Register New Case
        </button>
      }
    >
      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, case number, or location..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadCases()}
            className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-4 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="MATCH_PENDING">Match Pending</option>
          <option value="FOUND">Found</option>
          <option value="CLOSED">Closed</option>
        </select>
        <button
          onClick={loadCases}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Search
        </button>
      </div>

      {/* Cases Grid */}
      {displayedCases.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
          No cases match your filters. Click &ldquo;Register New Case&rdquo; to add one.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {displayedCases.map((c) => (
            <Link
              key={c.id}
              to={`/officer/cases/${c.id}`}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            >
              <div className="relative h-52 bg-slate-100 overflow-hidden">
                <img
                  src={mediaUrl(c.photo_url)}
                  alt={c.person_name}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <div className="absolute top-3 left-3 flex gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      STATUS_BADGE[c.status] || STATUS_BADGE.OPEN
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-white/90 px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-800 shadow-sm">
                  {c.case_number}
                </span>
              </div>
              <div className="p-4">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-800">
                    {c.person_name}
                  </h3>
                  <span className="text-xs text-slate-500">
                    {c.age} yrs · {c.gender}
                  </span>
                </div>
                <div className="mt-2 space-y-1 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                    <span className="truncate">
                      {c.last_seen_location}, {c.city}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    <span>Last seen: {c.last_seen_date}</span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Register New Case Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h2 className="text-lg font-bold text-slate-900">Register Missing Person Case</h2>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreate} className="mt-5 grid gap-5 md:grid-cols-2">
              <div className="space-y-4">
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center hover:border-indigo-400">
                  <Upload className="h-7 w-7 text-indigo-700" />
                  <span className="mt-2 text-xs font-semibold text-slate-800">
                    {photo ? photo.name : "Upload Subject Photo *"}
                  </span>
                  <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
                </label>

                {previewUrl && (
                  <div>
                    <FacePreviewCanvas
                      file={photo}
                      faces={detectedFaces}
                      selectedIdx={faceIndex}
                    />
                    <div className="mt-2 text-xs">
                      {detecting && <span className="text-indigo-700">Checking photo...</span>}
                      {!detecting && detectedFaces.length > 0 && (
                        <div className="flex items-center justify-between text-emerald-700">
                          <span className="flex items-center gap-1 font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {detectedFaces.length} face(s) detected
                          </span>
                          {detectedFaces.length > 1 && (
                            <select
                              value={faceIndex}
                              onChange={(e) => setFaceIndex(Number(e.target.value))}
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-slate-900"
                            >
                              {detectedFaces.map((f, i) => (
                                <option key={i} value={i}>
                                  Face #{i + 1}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
                      {!detecting && detectedFaces.length === 0 && (
                        <span className="text-rose-600">No face detected in photo.</span>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-1 flex justify-between text-xs text-slate-600">
                    <span>Pin Last Seen on Map (Optional)</span>
                    {pickedCoords && (
                      <span className="font-medium text-indigo-700">
                        {pickedCoords.lat.toFixed(3)}, {pickedCoords.lng.toFixed(3)}
                      </span>
                    )}
                  </div>
                  <MapView
                    height="180px"
                    interactivePick
                    showSearch
                    pickedLocation={pickedCoords}
                    onPickLocation={setPickedCoords}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="text-xs font-medium text-slate-700">Person Name *</label>
                    <input
                      required
                      value={form.person_name}
                      onChange={(e) => setForm({ ...form, person_name: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700">Age *</label>
                    <input
                      required
                      type="number"
                      min="1"
                      max="120"
                      value={form.age}
                      onChange={(e) => setForm({ ...form, age: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700">Gender</label>
                    <select
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option>Male</option>
                      <option>Female</option>
                      <option>Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700">City *</label>
                    <input
                      required
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700">Last Seen Date *</label>
                    <input
                      required
                      type="date"
                      value={form.last_seen_date}
                      onChange={(e) => setForm({ ...form, last_seen_date: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs font-medium text-slate-700">Last Seen Location *</label>
                    <input
                      required
                      value={form.last_seen_location}
                      onChange={(e) => setForm({ ...form, last_seen_location: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs font-medium text-slate-700">Clothing / Identifying Marks</label>
                    <input
                      value={form.clothing_description}
                      onChange={(e) => setForm({ ...form, clothing_description: e.target.value })}
                      placeholder="Red hoodie, scar on left cheek..."
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700">Complainant Name *</label>
                    <input
                      required
                      value={form.complainant_name}
                      onChange={(e) => setForm({ ...form, complainant_name: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700">Complainant Phone *</label>
                    <input
                      required
                      value={form.complainant_phone}
                      onChange={(e) => setForm({ ...form, complainant_phone: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-3 w-full rounded-xl bg-indigo-900 py-2.5 text-sm font-bold text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  {submitting ? "Registering Case..." : "Register Case"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </OfficerLayout>
  );
}
