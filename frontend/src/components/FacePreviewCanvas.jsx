import { useEffect, useRef } from "react";

export default function FacePreviewCanvas({ file, faces = [], selectedIdx = 0 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!file || !canvasRef.current) return;
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, img.width, img.height);
      ctx.drawImage(img, 0, 0);

      faces.forEach((f, idx) => {
        const [x1, y1, x2, y2] = f.bbox;
        const isSelected = idx === selectedIdx;
        const color = isSelected ? "#059669" : "#64748b";
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(3, Math.round(img.width / 150));
        ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

        const label = faces.length > 1 ? `Face #${idx + 1}` : "Face Detected";
        ctx.font = `bold ${Math.max(14, Math.round(img.width / 32))}px sans-serif`;
        const tw = ctx.measureText(label).width + 14;
        const th = Math.max(22, Math.round(img.width / 22));
        ctx.fillStyle = color;
        ctx.fillRect(x1, Math.max(0, y1 - th), tw, th);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(label, x1 + 7, Math.max(th - 6, y1 - 6));
      });
    };
    img.src = URL.createObjectURL(file);
  }, [file, faces, selectedIdx]);

  if (!file) return null;
  return (
    <canvas
      ref={canvasRef}
      className="max-h-56 w-full rounded-xl object-contain bg-slate-100 border border-slate-200"
    />
  );
}
