import { useEffect, useRef, useState } from "react";
import { Upload, Sparkles, CheckCircle2, XCircle, Cpu, Gauge, GitCompare } from "lucide-react";
import OfficerLayout from "../components/OfficerLayout";
import { apiFetch } from "../lib/api";

function PhotoBox({ label, file, onFileChange, bbox }) {
  const canvasRef = useRef(null);
  const [imgSize, setImgSize] = useState(null);

  useEffect(() => {
    if (!file || !canvasRef.current) return;
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      canvas.width = img.width;
      canvas.height = img.height;
      setImgSize({ w: img.width, h: img.height });
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, img.width, img.height);
      ctx.drawImage(img, 0, 0);

      if (bbox) {
        const [x1, y1, x2, y2] = bbox;
        ctx.strokeStyle = "#1e3a8a";
        ctx.lineWidth = Math.max(3, Math.round(img.width / 150));
        ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

        const tag = "Face Detected";
        ctx.font = `bold ${Math.max(14, Math.round(img.width / 30))}px sans-serif`;
        const tw = ctx.measureText(tag).width + 14;
        const th = Math.max(22, Math.round(img.width / 22));
        ctx.fillStyle = "#1e3a8a";
        ctx.fillRect(x1, Math.max(0, y1 - th), tw, th);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(tag, x1 + 7, Math.max(th - 6, y1 - 6));
      }
    };
    img.src = URL.createObjectURL(file);
  }, [file, bbox]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-bold text-slate-900">{label}</span>
        {imgSize && (
          <span className="text-[11px] font-mono text-slate-500">
            {imgSize.w}×{imgSize.h}px
          </span>
        )}
      </div>

      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-indigo-400">
        <Upload className="h-6 w-6 text-indigo-700" />
        <span className="mt-1.5 text-xs font-semibold text-slate-800 truncate max-w-full">
          {file ? file.name : "Upload Photo"}
        </span>
        <input type="file" accept="image/*" onChange={onFileChange} className="hidden" />
      </label>

      {file && (
        <div className="mt-4 flex-1 flex items-center justify-center rounded-xl bg-slate-100 border border-slate-200 overflow-hidden p-2">
          <canvas ref={canvasRef} className="max-h-72 w-auto rounded-lg" />
        </div>
      )}
    </div>
  );
}

export default function CompareFaces() {
  const [photo1, setPhoto1] = useState(null);
  const [photo2, setPhoto2] = useState(null);
  const [threshold, setThreshold] = useState(0.52);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleCompare = async () => {
    if (!photo1 || !photo2) {
      setError("Please upload both Photo A and Photo B to compare.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("photo1", photo1);
      fd.append("photo2", photo2);
      const data = await apiFetch(`/api/matching/compare-two?threshold=${threshold}`, {
        method: "POST",
        body: fd,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <OfficerLayout
      title="Photo Match Check"
      subtitle="Compare two photos side-by-side to verify facial similarity and confidence score"
      actions={
        <div className="flex items-center gap-3">
          <label className="text-xs text-slate-600">
            Threshold: <strong className="text-indigo-800">{threshold}</strong>
            <input
              type="range"
              min="0.35"
              max="0.80"
              step="0.02"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="ml-2 align-middle accent-indigo-700"
            />
          </label>
          <button
            onClick={handleCompare}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-900 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-800 disabled:opacity-50"
          >
            <GitCompare className="h-4 w-4" />
            {loading ? "Comparing..." : "Compare Photos"}
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <PhotoBox
          label="Photo A (Reference / Reported)"
          file={photo1}
          onFileChange={(e) => {
            setPhoto1(e.target.files?.[0] || null);
            setResult(null);
          }}
          bbox={result?.photo1_face?.bbox}
        />
        <PhotoBox
          label="Photo B (Sighting / Probe)"
          file={photo2}
          onFileChange={(e) => {
            setPhoto2(e.target.files?.[0] || null);
            setResult(null);
          }}
          bbox={result?.photo2_face?.bbox}
        />
      </div>

      {result && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="flex items-center gap-3">
              {result.is_match ? (
                <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              ) : (
                <XCircle className="h-8 w-8 text-rose-600" />
              )}
              <div>
                <div className="text-xl font-extrabold text-slate-900">
                  {result.is_match ? "SAME PERSON — MATCH CONFIRMED" : "DIFFERENT PERSON — NO MATCH"}
                </div>
                <div className="text-xs text-slate-500">
                  Threshold: {result.threshold} · Detector: {result.detector} · Model: {result.model}
                </div>
              </div>
            </div>

            <div className="text-right">
              <div className="text-xs uppercase tracking-wider text-slate-500">Match Confidence</div>
              <div
                className={`text-3xl font-extrabold ${
                  result.is_match ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {result.confidence_percent}%
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                Cosine Similarity
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900 font-mono">
                {result.cosine_similarity}
              </div>
              <div className="text-[11px] text-slate-500">Range: -1.0 to 1.0</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <Gauge className="h-3.5 w-3.5 text-indigo-600" />
                Euclidean L2 Distance
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900 font-mono">
                {result.l2_distance}
              </div>
              <div className="text-[11px] text-slate-500">Lower = stronger match</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <Cpu className="h-3.5 w-3.5 text-amber-600" />
                Embedding Vector
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900 font-mono">
                {result.embedding_dim}-D
              </div>
              <div className="text-[11px] text-slate-500">Normalized FaceNet vector</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs text-slate-600">Processing Time</div>
              <div className="mt-1 text-2xl font-bold text-indigo-800 font-mono">
                {result.inference_ms} ms
              </div>
              <div className="text-[11px] text-slate-500">Detection + comparison</div>
            </div>
          </div>
        </div>
      )}
    </OfficerLayout>
  );
}
