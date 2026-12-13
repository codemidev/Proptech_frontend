"use client";

import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import { Crosshair, Layers, MapPin } from "lucide-react";
import { useEffect, useState } from "react";

type Point = {
  id: string;
  name: string;
  detail: string;
  position: [number, number];
  status: "moving" | "pickup" | "warehouse";
};



function MapViewport({ points, path, paths }: { points: Point[]; path: [number, number][]; paths: [number, number][][] }) {
  const map = useMap();
  useEffect(() => {
    const positions = [...points.map(point => point.position), ...path, ...paths.flat()];
    if (positions.length > 1) map.fitBounds(positions, { padding: [36, 36], maxZoom: 14 });
    else if (positions.length === 1) map.setView(positions[0], 13);
  }, [map, points, path, paths]);
  return null;
}

function MapControls({ points }: { points: Point[] }) {
  const map = useMap();
  const defaultCenter: [number, number] = [9.082, 8.6753];
  return (
    <button
      type="button"
      onClick={() => points.length > 1 ? map.fitBounds(points.map(point => point.position), { padding: [36, 36], maxZoom: 14 }) : map.flyTo(points[0]?.position ?? defaultCenter, points.length ? 13 : 6, { duration: 0.8 })}
      className="absolute bottom-4 right-4 z-[500] grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-lg"
      aria-label="Recenter map"
    >
      <Crosshair size={18} />
    </button>
  );
}

export default function VendorOperationsMap({ points = [], path = [], paths = [] }: { points?: Point[]; path?: [number, number][]; paths?: [number, number][][] }) {
  const [satellite, setSatellite] = useState(false);
  const defaultCenter: [number, number] = [9.082, 8.6753];
  return (
    <div className="vendor-ops-map relative h-full min-h-[360px] w-full overflow-hidden rounded-2xl bg-slate-100">
      <MapContainer center={points[0]?.position ?? defaultCenter} zoom={points.length ? 12 : 6} scrollWheelZoom className="z-0 h-full min-h-[360px] w-full">
        <MapViewport points={points} path={path} paths={paths} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url={satellite ? "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png" : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"}
        />
        {path.length > 1 && <Polyline positions={path} pathOptions={{ color: "#2563EB", weight: 4, opacity: 0.75, dashArray: "8 8" }} />}
        {paths.map((line, index) => line.length > 1 ? <Polyline key={index} positions={line} pathOptions={{ color: "#2563EB", weight: 3, opacity: 0.65, dashArray: "8 8" }} /> : null)}
        {points.map((point) => (
          <CircleMarker
            key={point.id}
            center={point.position}
            radius={point.status === "warehouse" ? 10 : 8}
            pathOptions={{
              color: point.status === "moving" ? "#111111" : point.status === "pickup" ? "#C2410C" : "#0F766E",
              fillColor: point.status === "moving" ? "#FACC15" : point.status === "pickup" ? "#FB923C" : "#14B8A6",
              fillOpacity: 0.95,
              weight: 3,
            }}
          >
            <Popup>
              <strong>{point.name}</strong>
              <br />
              {point.detail}
            </Popup>
          </CircleMarker>
        ))}
        <MapControls points={points} />
      </MapContainer>
      <div className="absolute left-3 top-3 z-[500] flex items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm">
        <MapPin size={14} className="text-[#111111]" /> {points.length ? "Verified location references" : "Nigeria · awaiting GPS"}
      </div>
      {!points.length && <div className="absolute bottom-4 left-3 z-[500] max-w-[260px] rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-[11px] leading-4 text-slate-600 shadow-sm">No rider GPS updates are available yet. Only coordinates entered for a warehouse/customer or recorded by an assigned rider are shown; connector lines are not turn-by-turn routes.</div>}
      <button
        type="button"
        onClick={() => setSatellite((value) => !value)}
        className="absolute right-3 top-3 z-[500] flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm"
      >
        <Layers size={15} /> {satellite ? "Standard map" : "Alternate map"}
      </button>
    </div>
  );
}
