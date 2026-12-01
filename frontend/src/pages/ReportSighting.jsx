import { useState } from "react";
import { Camera, Video, CheckCircle2, AlertCircle, MapPin, Upload } from "lucide-react";
import Navbar from "../components/Navbar";
import MapView from "../components/MapView";
import FacePreviewCanvas from "../components/FacePreviewCanvas";
import { apiFetch } from "../lib/api";

export default function ReportSighting() {
  const [mode, setMode] = useState("IMAGE");
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [detectedFaces, setDetectedFaces] = useState([]);
  const [faceCount, setFaceCount] = useState(null);
  const [detecting, setDetecting] = useState(false);

  const [location, setLocation] = useState("");
  const [city, setCity] = useState("New Delhi");
  const [pickedCoords, setPickedCoords] = useState(null);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [reporterName, setReporterName] = useState("");
  const [reporterPhone, setReporterPhone] = useState("");
  const [reporterEmail, setReporterEmail] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleFileChange = async (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setResult(null);
    setError(null);
    setFaceCount(null);

    if (mode === "IMAGE") {
      setPreviewUrl(URL.createObjectURL(selected));
      setDetecting(true);
      try {
        const fd = new FormData();
        fd.append("file", selected);
        const res = await apiFetch("/api/cases/detect-face", { method: "POST", body: fd });
        setFaceCount(res.face_count);
        setDetectedFaces(res.faces || []);
      } catch {
        setFaceCount(0);
        setDetectedFaces([]);
      } finally {
        setDetecting(false);
      }
    } else {
      setPreviewUrl(URL.createObjectURL(selected));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please upload a photo or video first.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setResult(null);

    try {
      const fd = new FormData();
      fd.append("location", location);
      fd.append("city", city);
      if (pickedCoords) {
        fd.append("latitude", pickedCoords.lat);
        fd.append("longitude", pickedCoords.lng);
      }
      fd.append("is_anonymous", String(isAnonymous));
      fd.append("reporter_name", isAnonymous ? "Anonymous" : reporterName || "Citizen");
      if (!isAnonymous && reporterPhone) fd.append("reporter_phone", reporterPhone);
      if (!isAnonymous && reporterEmail) fd.append("reporter_email", reporterEmail);
      if (notes) fd.append("notes", notes);

      if (mode === "IMAGE") {
        fd.append("photo", file);
        const res = await apiFetch("/api/sightings/submit-image", { method: "POST", body: fd });
        setResult(res);
      } else {
        fd.append("video", file);
        const res = await apiFetch("/api/sightings/submit-video", { method: "POST", body: fd });
        setResult(res);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />

      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Report a Sighting</h1>
          <p className="mt-1 text-sm text-slate-600">
            Share a photo or short video clip of someone you spotted. Your report is automatically
            checked against active missing person cases and routed to local officers.
          </p>
        </div>

        {result && (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
              <div>
                <h3 className="font-bold">Thank You — Sighting Submitted</h3>
                <p className="mt-1 text-sm text-emerald-800">{result.message}</p>
                <div className="mt-2 flex gap-4 text-xs font-semibold text-emerald-800">
                  <span>Faces Processed: {result.faces_processed}</span>
                  <span>Potential Matches Flagged for Officer Review: {result.potential_matches_flagged}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-2">
          {/* Left: Media Upload & Map */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode("IMAGE");
                    setFile(null);
                    setPreviewUrl(null);
                    setFaceCount(null);
                  }}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
                    mode === "IMAGE"
                      ? "bg-indigo-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <Camera className="h-4 w-4" />
                  Photo Sighting
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("VIDEO");
                    setFile(null);
                    setPreviewUrl(null);
                    setFaceCount(null);
                  }}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
                    mode === "VIDEO"
                      ? "bg-indigo-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <Video className="h-4 w-4" />
                  Video Clip
                </button>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-indigo-400">
                <Upload className="h-8 w-8 text-indigo-700" />
                <span className="mt-2 text-sm font-semibold text-slate-800">
                  {file ? file.name : `Click to upload ${mode === "IMAGE" ? "JPG / PNG photo" : "MP4 / MOV / AVI video"}`}
                </span>
                <input
                  type="file"
                  accept={mode === "IMAGE" ? "image/*" : "video/*"}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {previewUrl && mode === "IMAGE" && (
                <div className="mt-4">
                  <FacePreviewCanvas file={file} faces={detectedFaces} selectedIdx={0} />
                  <div className="mt-2 text-xs font-medium">
                    {detecting && <span className="text-indigo-700">Checking photo quality...</span>}
                    {!detecting && faceCount !== null && faceCount > 0 && (
                      <span className="text-emerald-700">
                        {faceCount} face(s) detected and ready to submit.
                      </span>
                    )}
                    {!detecting && faceCount === 0 && (
                      <span className="text-rose-600">
                        No clear face detected. Try a front-facing photo.
                      </span>
                    )}
                  </div>
                </div>
              )}
              {previewUrl && mode === "VIDEO" && (
                <div className="mt-4">
                  <video
                    src={previewUrl}
                    controls
                    className="max-h-60 w-full rounded-xl bg-slate-900"
                  />
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <MapPin className="h-4 w-4 text-indigo-700" />
                  Pin Sighting Location on Map (Optional)
                </span>
                {pickedCoords && (
                  <span className="text-xs font-medium text-indigo-700">
                    {pickedCoords.lat.toFixed(4)}, {pickedCoords.lng.toFixed(4)}
                  </span>
                )}
              </div>
              <MapView
                height="240px"
                interactivePick
                showSearch
                pickedLocation={pickedCoords}
                onPickLocation={setPickedCoords}
              />
            </div>
          </div>

          {/* Right: Sighting Details Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Sighting Details</h2>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Location / Landmark Where Seen *
              </label>
              <input
                required
                type="text"
                placeholder="e.g. Near Rajiv Chowk Metro Gate 4"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City *</label>
              <input
                required
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Additional Notes (Clothing, Direction, Condition)
              </label>
              <textarea
                rows={3}
                placeholder="Blue jacket, walking towards bus stand..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div>
                <div className="text-sm font-semibold text-slate-900">Submit Anonymously</div>
                <div className="text-xs text-slate-500">Hide your name &amp; phone from police logs</div>
              </div>
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="h-4 w-4 accent-indigo-700"
              />
            </div>

            {!isAnonymous && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Your Name *</label>
                  <input
                    required={!isAnonymous}
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    required={!isAnonymous}
                    type="tel"
                    value={reporterPhone}
                    onChange={(e) => setReporterPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? "Submitting Sighting..." : "Submit Sighting Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
