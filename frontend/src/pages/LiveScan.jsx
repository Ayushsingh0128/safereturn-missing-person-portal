import { useEffect, useRef, useState } from "react";
import { Video, VideoOff, Upload, AlertTriangle, Camera } from "lucide-react";
import OfficerLayout from "../components/OfficerLayout";
import { apiFetch, mediaUrl } from "../lib/api";

export default function LiveScan() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const uploadedImgRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [threshold, setThreshold] = useState(0.52);
  const [faces, setFaces] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [statusMsg, setStatusMsg] = useState("Start your camera or upload a CCTV snapshot to check against open cases.");

  const stopCamera = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const drawBoxes = (detectedFaces, width, height) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, width, height);
    if (uploadedImgRef.current) {
      ctx.drawImage(uploadedImgRef.current, 0, 0, width, height);
    }

    detectedFaces.forEach((f) => {
      const [x1, y1, x2, y2] = f.bbox;
      ctx.strokeStyle = f.is_match ? "#059669" : "#1e3a8a";
      ctx.lineWidth = 3;
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

      const label = f.is_match
        ? `${f.matched_case.person_name} (${f.confidence_percent}%)`
        : "Unmatched Face";
      ctx.fillStyle = f.is_match ? "#059669" : "#1e3a8a";
      ctx.fillRect(x1, Math.max(0, y1 - 24), ctx.measureText(label).width + 18, 24);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText(label, x1 + 6, Math.max(16, y1 - 7));
    });
  };

  const scanFrameBlob = async (blob, w, h) => {
    try {
      const fd = new FormData();
      fd.append("file", blob, "frame.jpg");
      const res = await apiFetch(`/api/matching/live-frame?threshold=${threshold}`, {
        method: "POST",
        body: fd,
      });
      setFaces(res.faces || []);
      drawBoxes(res.faces || [], w, h);
      if (res.matches?.length > 0) {
        setAlerts((prev) => [...res.matches, ...prev].slice(0, 10));
      }
    } catch {
      // ignore transient errors
    }
  };

  const startCamera = async () => {
    uploadedImgRef.current = null;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      setStatusMsg("Live camera check active (scanning every 2 seconds)...");

      intervalRef.current = setInterval(() => {
        const video = videoRef.current;
        if (!video || video.videoWidth === 0) return;
        const off = document.createElement("canvas");
        off.width = video.videoWidth;
        off.height = video.videoHeight;
        off.getContext("2d").drawImage(video, 0, 0);
        off.toBlob((blob) => {
          if (blob) scanFrameBlob(blob, off.width, off.height);
        }, "image/jpeg", 0.85);
      }, 2000);
    } catch {
      setStatusMsg("Could not access webcam. You can still upload a CCTV snapshot below.");
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    setStatusMsg("Checking uploaded snapshot...");
    const img = new Image();
    img.onload = () => {
      uploadedImgRef.current = img;
      const canvas = canvasRef.current;
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      scanFrameBlob(file, img.width, img.height);
      setStatusMsg("Snapshot check complete.");
    };
    img.src = URL.createObjectURL(file);
  };

  return (
    <OfficerLayout
      title="Camera & Video Check"
      subtitle="Check live camera feeds or CCTV snapshots against active missing person cases"
      actions={
        <div className="flex items-center gap-3">
          <label className="text-xs text-slate-600">
            Sensitivity: <strong className="text-indigo-800">{threshold}</strong>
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
          {!cameraActive ? (
            <button
              onClick={startCamera}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-900 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-800"
            >
              <Video className="h-4 w-4" />
              Start Live Camera
            </button>
          ) : (
            <button
              onClick={stopCamera}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700"
            >
              <VideoOff className="h-4 w-4" />
              Stop Camera
            </button>
          )}
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
            <span>{statusMsg}</span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              Upload Snapshot
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
          </div>

          <div className="relative overflow-hidden rounded-xl bg-slate-100 border border-slate-200 min-h-[360px] flex items-center justify-center">
            <div className="relative inline-block max-w-full">
              <video
                ref={videoRef}
                muted
                playsInline
                className={`max-h-[460px] w-auto rounded-xl ${cameraActive ? "block" : "hidden"}`}
              />
              <canvas
                ref={canvasRef}
                className={
                  cameraActive
                    ? "absolute inset-0 h-full w-full pointer-events-none"
                    : "max-h-[460px] w-auto"
                }
              />
            </div>
            {!cameraActive && faces.length === 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 pointer-events-none">
                <Camera className="h-12 w-12 mb-2 opacity-60" />
                <span className="text-sm">Camera Feed / CCTV Snapshot Preview</span>
              </div>
            )}
          </div>
        </div>

        {/* Instant Match Alerts */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 mb-4">
            <AlertTriangle className="h-4 w-4 text-emerald-600" />
            Detected Matches
          </h3>

          {alerts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
              No matches detected yet in the current feed.
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((a, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3"
                >
                  <img
                    src={mediaUrl(a.matched_case.photo_url)}
                    alt={a.matched_case.person_name}
                    className="h-14 w-14 rounded-lg object-cover"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {a.matched_case.person_name}
                    </div>
                    <div className="text-xs font-semibold text-emerald-700">
                      {a.confidence_percent}% Match · {a.matched_case.case_number}
                    </div>
                    <div className="text-[11px] text-slate-500">{a.matched_case.city}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </OfficerLayout>
  );
}
