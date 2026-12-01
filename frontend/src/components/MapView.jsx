import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Search } from "lucide-react";

export default function MapView({
  markers = [],
  height = "360px",
  center = [22.5937, 78.9629],
  zoom = 5,
  interactivePick = false,
  pickedLocation = null,
  onPickLocation = null,
  showSearch = false,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView(center, zoom);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layerGroup;

    if (interactivePick && onPickLocation) {
      map.on("click", (e) => {
        onPickLocation({ lat: e.latlng.lat, lng: e.latlng.lng });
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layerGroup = layerRef.current;
    if (!layerGroup) return;
    layerGroup.clearLayers();

    markers.forEach((m) => {
      if (m.lat == null || m.lng == null) return;
      let color = "#dc2626";
      if (m.status === "FOUND" || m.status === "CONFIRMED") color = "#059669";
      else if (m.status === "MATCH_PENDING" || m.status === "CANDIDATE") color = "#d97706";
      else if (m.type === "SIGHTING") color = "#2563eb";

      const circle = L.circleMarker([m.lat, m.lng], {
        radius: m.type === "CASE" ? 9 : 7,
        color,
        fillColor: color,
        fillOpacity: 0.75,
        weight: 2,
      });

      circle.bindPopup(`
        <div style="min-width:160px;color:#0f172a;font-family:sans-serif;">
          <div style="font-weight:700;font-size:13px;margin-bottom:2px;">${m.title}</div>
          <div style="font-size:11px;color:#475569;margin-bottom:4px;">${m.subtitle}</div>
          <span style="display:inline-block;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;background:${color}18;color:${color};">
            ${m.type} · ${m.status}
          </span>
        </div>
      `);
      circle.addTo(layerGroup);
    });

    if (interactivePick && pickedLocation) {
      L.circleMarker([pickedLocation.lat, pickedLocation.lng], {
        radius: 9,
        color: "#1e3a8a",
        fillColor: "#2563eb",
        fillOpacity: 0.9,
        weight: 3,
      })
        .bindPopup("Selected Location")
        .addTo(layerGroup);
    }
  }, [markers, pickedLocation, interactivePick]);

  const handleGeocode = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchMsg(null);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
        searchQuery.trim()
      )}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data?.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lng = parseFloat(data[0].lon);
        if (mapRef.current) {
          mapRef.current.setView([lat, lng], 14);
        }
        if (interactivePick && onPickLocation) {
          onPickLocation({ lat, lng });
        }
        setSearchMsg(`Centered: ${data[0].display_name.split(",").slice(0, 2).join(",")}`);
      } else {
        setSearchMsg("Location not found. Try adding the city name.");
      }
    } catch {
      setSearchMsg("Could not reach map search service.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-2">
      {showSearch && (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search landmark, street, or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleGeocode();
                }
              }}
              className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleGeocode}
            disabled={searching}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {searching ? "..." : "Find"}
          </button>
        </div>
      )}
      {searchMsg && <div className="text-[11px] text-indigo-700 font-medium">{searchMsg}</div>}
      <div
        ref={containerRef}
        style={{ height }}
        className="w-full rounded-xl border border-slate-200 overflow-hidden bg-slate-100"
      />
    </div>
  );
}
