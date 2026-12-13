"use client";

import dynamic from "next/dynamic";
import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "../../lib/api";
import { MapPin, Navigation, PackageCheck, RefreshCw, ShieldCheck, Truck, XCircle } from "lucide-react";

const OperationsMap = dynamic(() => import("./VendorOperationsMap"), { ssr: false, loading: () => <div className="grid h-[320px] place-items-center rounded-2xl bg-slate-100 text-sm text-slate-500">Loading map…</div> });

type RiderDispatch = {
  id: string;
  trackingNumber: string;
  status: string;
  recipientName: string;
  recipientPhone: string | null;
  deliveryAddress: string;
  locationSharingConsentAt: string | null;
  orderItem: { titleSnapshot: string; quantity: number; order: { orderNumber: string; deliveryPhone: string | null; deliveryAddress: string; deliveryLatitude: number | string | null; deliveryLongitude: number | string | null } };
  warehouse: { id: string; name: string; address: string; city: string | null; state: string | null; latitude: number | string | null; longitude: number | string | null };
  locations: { latitude: number | string; longitude: number | string; accuracyM: number | string | null; capturedAt: string }[];
};
type Envelope<T> = { success: boolean; data: T };
type Point = { id: string; name: string; detail: string; position: [number, number]; status: "moving" | "pickup" | "warehouse" };

export default function RiderDispatchDashboard() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [dispatches, setDispatches] = useState<RiderDispatch[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [sharingId, setSharingId] = useState("");
  const [lastSent, setLastSent] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [proofMethod, setProofMethod] = useState("RECIPIENT_CONFIRMATION");
  const watchId = useRef<number | null>(null);
  const lastSentAt = useRef(0);

  const stopBrowserWatch = useCallback(() => {
    if (watchId.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
    setSharingId("");
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch<Envelope<RiderDispatch[]>>("/api/v1/vendor-operations/rider/dispatches", getToken);
      setDispatches(result.data);
      setSelectedId(current => current && result.data.some(item => item.id === current) ? current : result.data[0]?.id ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load assigned deliveries");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    if (isLoaded && isSignedIn) void refresh();
  }, [isLoaded, isSignedIn, refresh]);

  useEffect(() => () => {
    if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
  }, []);

  const selected = dispatches.find(item => item.id === selectedId) ?? null;

  const mapData = useMemo(() => {
    if (!selected) return { points: [] as Point[], path: [] as [number, number][] };
    const points: Point[] = [];
    const path: [number, number][] = [];
    const hasWarehousePin = selected.warehouse.latitude !== null && selected.warehouse.latitude !== undefined && selected.warehouse.longitude !== null && selected.warehouse.longitude !== undefined;
    const hasDeliveryPin = selected.orderItem.order.deliveryLatitude !== null && selected.orderItem.order.deliveryLatitude !== undefined && selected.orderItem.order.deliveryLongitude !== null && selected.orderItem.order.deliveryLongitude !== undefined;
    const whLat = hasWarehousePin ? Number(selected.warehouse.latitude) : NaN, whLng = hasWarehousePin ? Number(selected.warehouse.longitude) : NaN;
    const latest = selected.locations?.[0];
    const gpsLat = latest ? Number(latest.latitude) : NaN, gpsLng = latest ? Number(latest.longitude) : NaN;
    const toLat = hasDeliveryPin ? Number(selected.orderItem.order.deliveryLatitude) : NaN, toLng = hasDeliveryPin ? Number(selected.orderItem.order.deliveryLongitude) : NaN;
    if (Number.isFinite(whLat) && Number.isFinite(whLng)) {
      const position: [number, number] = [whLat, whLng];
      points.push({ id: "warehouse", name: selected.warehouse.name, detail: selected.warehouse.address, position, status: "warehouse" });
      path.push(position);
    }
    if (Number.isFinite(gpsLat) && Number.isFinite(gpsLng)) {
      const position: [number, number] = [gpsLat, gpsLng];
      points.push({ id: "rider", name: "Last recorded rider GPS", detail: latest ? new Date(latest.capturedAt).toLocaleString() : "No timestamp", position, status: "moving" });
      path.push(position);
    }
    if (Number.isFinite(toLat) && Number.isFinite(toLng)) {
      const position: [number, number] = [toLat, toLng];
      points.push({ id: "delivery", name: "Customer delivery pin", detail: selected.deliveryAddress, position, status: "pickup" });
      path.push(position);
    }
    return { points, path };
  }, [selected]);

  const changeStatus = async (status: string) => {
    if (!selected) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const payload: Record<string, string> = { status };
      if (status === "DELIVERED") {
        if (recipientName.trim().length < 2) throw new Error("Enter the recipient's name before confirming delivery.");
        payload.recipientName = recipientName.trim();
        payload.proofMethod = proofMethod;
      }
      await apiFetch(`/api/v1/vendor-operations/dispatches/${selected.id}/status`, getToken, { method: "POST", body: JSON.stringify(payload) });
      setMessage(status === "DELIVERED" ? "Delivery confirmation recorded." : `Dispatch updated: ${status.replaceAll("_", " ").toLowerCase()}.`);
      if (status === "DELIVERED" || status === "DELIVERY_FAILED") stopBrowserWatch();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update delivery");
    } finally { setBusy(false); }
  };

  const startSharing = () => {
    if (!selected || !consentAccepted) { setError("Please review and accept location sharing before starting."); return; }
    if (selected.status !== "PICKED_UP" && selected.status !== "IN_TRANSIT") { setError("Mark the parcel as picked up before sharing trip location."); return; }
    if (!navigator.geolocation) { setError("This browser does not support location services."); return; }
    setError(""); setMessage("Waiting for a GPS fix…");
    const dispatchId = selected.id;
    watchId.current = navigator.geolocation.watchPosition(async position => {
      if (Date.now() - lastSentAt.current < 15000) return;
      lastSentAt.current = Date.now();
      try {
        await apiFetch(`/api/v1/vendor-operations/dispatches/${dispatchId}/location`, getToken, {
          method: "POST",
          body: JSON.stringify({
            latitude: position.coords.latitude, longitude: position.coords.longitude,
            accuracyM: position.coords.accuracy, headingDegrees: position.coords.heading ?? undefined,
            speedMps: position.coords.speed ?? undefined, capturedAt: new Date(position.timestamp).toISOString(), consent: true,
          }),
        });
        const stamp = new Date(position.timestamp).toLocaleTimeString();
        setLastSent(stamp); setMessage(`Location shared at ${stamp} · accuracy ±${Math.round(position.coords.accuracy)} m`);
        void refresh();
      } catch (e) {
        stopBrowserWatch();
        setError(e instanceof Error ? e.message : "Location update was rejected. Sharing stopped.");
      }
    }, geoError => {
      stopBrowserWatch();
      setError(geoError.code === geoError.PERMISSION_DENIED ? "Location permission was denied. Enable it in your browser settings if you want to share." : geoError.message || "Unable to read device location.");
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    setSharingId(dispatchId);
  };

  const revokeSharing = async () => {
    if (!selected) return;
    stopBrowserWatch(); setBusy(true); setError(""); setMessage("");
    try {
      await apiFetch(`/api/v1/vendor-operations/dispatches/${selected.id}/location-consent`, getToken, { method: "DELETE" });
      setConsentAccepted(false);
      setMessage("Location sharing consent revoked. No further GPS updates will be sent.");
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to revoke location sharing"); }
    finally { setBusy(false); }
  };

  if (!isLoaded || loading) return <main className="min-h-screen bg-[#F7F7F5] p-6 text-sm text-slate-500">Loading rider workspace…</main>;
  if (!isSignedIn) return <main className="min-h-screen bg-[#F7F7F5] p-6 text-sm text-slate-600">Sign in to view assigned deliveries.</main>;

  return (
    <main className="min-h-screen bg-[#F7F7F5] px-4 pb-10 pt-6 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-[.18em] text-amber-700">Aviritech · Dispatch</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Rider workspace</h1><p className="mt-1 text-sm text-slate-500">Your assigned deliveries, trip updates and proof of delivery.</p></div>
          <button type="button" onClick={() => void refresh()} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white" aria-label="Refresh assigned deliveries"><RefreshCw size={18}/></button>
        </header>
        {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {message && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
        {!dispatches.length ? <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center"><Truck className="mx-auto text-slate-400" size={32}/><h2 className="mt-3 font-bold">No assigned deliveries</h2><p className="mt-1 text-sm text-slate-500">New deliveries assigned to your account will appear here.</p></section> : (
          <div className="grid gap-5 lg:grid-cols-[.85fr_1.15fr]">
            <section className="space-y-3">
              {dispatches.map(item => <button type="button" key={item.id} onClick={() => { stopBrowserWatch(); setSelectedId(item.id); setConsentAccepted(false); }} className={`w-full rounded-2xl border p-4 text-left ${selectedId===item.id?"border-amber-400 bg-amber-50":"border-slate-200 bg-white"}`}>
                <div className="flex items-center justify-between gap-2"><span className="text-xs font-bold text-slate-500">{item.trackingNumber}</span><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold">{item.status.replaceAll("_"," ")}</span></div>
                <p className="mt-2 font-bold">{item.orderItem.order.orderNumber} · {item.orderItem.titleSnapshot}</p>
                <p className="mt-1 text-xs text-slate-500">{item.recipientName} · {item.orderItem.quantity} unit(s)</p>
              </button>)}
            </section>
            {selected && <section className="min-w-0 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="flex items-center gap-2 text-sm font-bold"><PackageCheck size={18}/> {selected.trackingNumber}</div>
                <p className="mt-3 text-lg font-extrabold">{selected.recipientName}</p>
                <p className="mt-1 text-sm text-slate-600">{selected.deliveryAddress}</p>
                {selected.recipientPhone && <a className="mt-2 inline-block text-sm font-semibold text-sky-700" href={`tel:${selected.recipientPhone}`}>Call recipient · {selected.recipientPhone}</a>}
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs"><div className="rounded-xl bg-slate-50 p-3"><span className="text-slate-500">Pickup</span><p className="mt-1 font-bold">{selected.warehouse.name}</p><p className="mt-1 text-slate-500">{selected.warehouse.address}</p></div><div className="rounded-xl bg-slate-50 p-3"><span className="text-slate-500">Parcel</span><p className="mt-1 font-bold">{selected.orderItem.titleSnapshot}</p><p className="mt-1 text-slate-500">Qty {selected.orderItem.quantity}</p></div></div>
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2">
                <div className="flex items-center gap-2 px-2 py-2 text-xs font-bold"><MapPin size={15}/> Dispatch location references</div>
                <div className="h-[320px]"><OperationsMap points={mapData.points} path={mapData.path}/></div>
                <p className="px-2 py-2 text-[11px] text-slate-500">Dashed connector is a straight-line reference between known pins, not a road route or turn-by-turn navigation.</p>
              </div>
              {selected.status === "ASSIGNED" && <button disabled={busy} onClick={() => void changeStatus("PICKED_UP")} className="h-12 w-full rounded-xl bg-[#FACC15] font-bold text-slate-950 disabled:opacity-50">Confirm parcel pickup</button>}
              {(selected.status === "PICKED_UP" || selected.status === "IN_TRANSIT") && <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2 font-bold"><Navigation size={17}/> Trip location sharing</div>
                <p className="text-xs leading-5 text-slate-600">Your device location is shared only for this assigned delivery while this screen is open and sharing is active. The latest recorded point may remain visible to the vendor after sharing stops.</p>
                <label className="flex items-start gap-2 text-xs leading-5"><input type="checkbox" className="mt-1" checked={consentAccepted} onChange={e => setConsentAccepted(e.target.checked)}/><span>I consent to sharing my device location for this delivery. I can stop or revoke sharing at any time.</span></label>
                {sharingId===selected.id ? <button disabled={busy} onClick={() => void revokeSharing()} className="h-11 w-full rounded-xl border border-rose-200 text-sm font-bold text-rose-700"><XCircle className="mr-2 inline" size={16}/> Stop and revoke sharing</button> : selected.locationSharingConsentAt ? <button disabled={busy} onClick={() => void revokeSharing()} className="h-11 w-full rounded-xl border border-rose-200 text-sm font-bold text-rose-700"><XCircle className="mr-2 inline" size={16}/> Revoke saved location consent</button> : <button disabled={!consentAccepted || busy} onClick={startSharing} className="h-11 w-full rounded-xl bg-slate-900 text-sm font-bold text-white disabled:opacity-40"><Navigation className="mr-2 inline" size={16}/> Start GPS sharing</button>}
                {lastSent && <p className="text-[11px] text-slate-500">Last update sent: {lastSent}</p>}
                {selected.status==="PICKED_UP" && <button disabled={busy} onClick={() => void changeStatus("IN_TRANSIT")} className="h-11 w-full rounded-xl border border-slate-200 font-bold">Start delivery journey</button>}
                {selected.status==="IN_TRANSIT" && <div className="space-y-2 border-t border-slate-100 pt-3">
                  <label className="block text-xs font-semibold">Recipient name<input value={recipientName} onChange={e=>setRecipientName(e.target.value)} maxLength={120} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"/></label>
                  <label className="block text-xs font-semibold">Confirmation method<select value={proofMethod} onChange={e=>setProofMethod(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="RECIPIENT_CONFIRMATION">Recipient confirmation</option><option value="OTP_VERIFIED">OTP verified</option><option value="PHOTO_REFERENCE">Photo reference</option><option value="SIGNATURE_REFERENCE">Signature reference</option></select></label>
                  <button disabled={busy} onClick={() => void changeStatus("DELIVERED")} className="h-11 w-full rounded-xl bg-emerald-600 font-bold text-white"><ShieldCheck className="mr-2 inline" size={16}/> Confirm delivery</button>
                  <button disabled={busy} onClick={() => void changeStatus("DELIVERY_FAILED")} className="h-11 w-full rounded-xl border border-rose-200 font-bold text-rose-700">Report delivery failed</button>
                </div>}
              </div>}
              {selected.status==="DELIVERY_FAILED" && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Delivery failure has been recorded. Contact your vendor dispatcher for return instructions.</p>}
            </section>}
          </div>
        )}
      </div>
    </main>
  );
}
