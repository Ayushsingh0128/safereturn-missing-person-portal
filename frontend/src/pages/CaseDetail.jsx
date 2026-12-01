import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Download, MapPin, Calendar, Phone, Clock, Send, Pencil, Trash2, X } from "lucide-react";
import OfficerLayout from "../components/OfficerLayout";
import { API_BASE, apiFetch, getToken, mediaUrl } from "../lib/api";

export default function CaseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [note, setNote] = useState("");
  const [statusUpdate, setStatusUpdate] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});

  const load = () => {
    apiFetch(`/api/cases/${id}`).then((d) => {
      setDetail(d);
      setStatusUpdate(d.case.status);
      setEditForm({
        person_name: d.case.person_name,
        age: d.case.age,
        gender: d.case.gender,
        city: d.case.city,
        last_seen_location: d.case.last_seen_location,
        clothing_description: d.case.clothing_description || "",
        identifying_marks: d.case.identifying_marks || "",
        priority: d.case.priority,
      });
    });
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    setSaving(true);
    try {
      await apiFetch(`/api/cases/${id}/notes`, {
        method: "POST",
        body: JSON.stringify({ note, status: statusUpdate }),
      });
      setNote("");
      load();
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    const res = await fetch(`${API_BASE}/api/cases/${id}/pdf`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${detail.case.case_number}_dossier.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    await apiFetch(`/api/cases/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ ...editForm, age: Number(editForm.age) }),
    });
    setEditing(false);
    load();
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this case permanently?")) return;
    await apiFetch(`/api/cases/${id}`, { method: "DELETE" });
    navigate("/officer/cases");
  };

  if (!detail) {
    return (
      <OfficerLayout title="Case Dossier">
        <div className="text-slate-500">Loading case details...</div>
      </OfficerLayout>
    );
  }

  const { case: c, timeline, matches } = detail;

  return (
    <OfficerLayout
      title={`${c.person_name} — ${c.case_number}`}
      subtitle={`Status: ${c.status} · Priority: ${c.priority}`}
      actions={
        <>
          <Link
            to="/officer/cases"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
          <button
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <Pencil className="h-4 w-4" />
            Edit
          </button>
          <button
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-600 hover:text-white"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
          <button
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-900 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-800"
          >
            <Download className="h-4 w-4" />
            Download PDF Dossier
          </button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Profile Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <img
            src={mediaUrl(c.photo_url)}
            alt={c.person_name}
            className="h-64 w-full rounded-xl object-cover bg-slate-100"
          />
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Age / Gender</span>
              <span className="font-semibold text-slate-900">
                {c.age} yrs / {c.gender}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <MapPin className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>
                {c.last_seen_location}, {c.city}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
              <span>Last seen: {c.last_seen_date}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <Phone className="h-4 w-4 text-slate-400 shrink-0" />
              <span>
                {c.complainant_name} ({c.complainant_phone})
              </span>
            </div>
            {c.clothing_description && (
              <div className="pt-2 border-t border-slate-200 text-xs text-slate-600">
                <strong className="text-slate-800">Clothing / Marks:</strong> {c.clothing_description}
              </div>
            )}
          </div>
        </div>

        {/* Timeline & Notes */}
        <div className="lg:col-span-2 space-y-6">
          <form
            onSubmit={handleAddNote}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900">Add Investigation Note / Update Status</h3>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Enter field note, witness lead, or status update..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <select
                value={statusUpdate}
                onChange={(e) => setStatusUpdate(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="OPEN">OPEN</option>
                <option value="MATCH_PENDING">MATCH_PENDING</option>
                <option value="FOUND">FOUND</option>
                <option value="CLOSED">CLOSED</option>
              </select>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-900 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-800"
              >
                <Send className="h-4 w-4" />
                Log
              </button>
            </div>
          </form>

          {matches.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Linked Sighting Matches</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {matches.map((m) => (
                  <div
                    key={m.candidate_id}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <img
                      src={mediaUrl(m.sighting_photo_url)}
                      alt="Sighting"
                      className="h-16 w-16 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-indigo-800">
                        {m.confidence_percent}% Match ({m.status})
                      </div>
                      <div className="text-xs text-slate-700 truncate">
                        {m.location}, {m.city}
                      </div>
                      <div className="text-[11px] text-slate-500">By {m.reporter_name}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Case Investigation Timeline</h3>
            <div className="space-y-4">
              {timeline.map((ev) => (
                <div key={ev.id} className="flex gap-3 border-l-2 border-indigo-300 pl-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{ev.title}</span>
                      <span className="flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {new Date(ev.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{ev.description}</p>
                    <div className="mt-1 text-[11px] text-slate-500">Actor: {ev.actor}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Edit Case Details</h3>
              <button onClick={() => setEditing(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="text-xs font-medium text-slate-700">Name</label>
                  <input
                    required
                    value={editForm.person_name}
                    onChange={(e) => setEditForm({ ...editForm, person_name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Age</label>
                  <input
                    required
                    type="number"
                    value={editForm.age}
                    onChange={(e) => setEditForm({ ...editForm, age: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Priority</label>
                  <select
                    value={editForm.priority}
                    onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option>CRITICAL</option>
                    <option>HIGH</option>
                    <option>NORMAL</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">City</label>
                  <input
                    required
                    value={editForm.city}
                    onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Last Seen Location</label>
                  <input
                    required
                    value={editForm.last_seen_location}
                    onChange={(e) => setEditForm({ ...editForm, last_seen_location: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-medium text-slate-700">Clothing</label>
                  <input
                    value={editForm.clothing_description}
                    onChange={(e) => setEditForm({ ...editForm, clothing_description: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-900 py-2.5 text-sm font-bold text-white hover:bg-indigo-800"
              >
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}
    </OfficerLayout>
  );
}
