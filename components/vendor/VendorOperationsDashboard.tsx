"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "../../lib/api";
import { ensureApplicationIdentity } from "../../lib/ensureApplicationIdentity";
import {
  Activity, ArrowDownLeft, Bell, Boxes, CheckCircle2,
  ChevronRight, ClipboardList, Clock3, Command, Download, LayoutDashboard,
  Menu, Package, PackageCheck, Plus, Search, Settings2, ShieldCheck,
  Truck, Warehouse, X, Sparkles, AlertTriangle, ArrowUpRight, CircleCheck
} from "lucide-react";

const OperationsMap = dynamic(() => import("./VendorOperationsMap"), {
  ssr: false,
  loading: () => <div className="grid h-[360px] place-items-center rounded-2xl bg-slate-100 text-sm text-slate-500">Loading interactive map…</div>,
});

type Section = "overview" | "warehouse" | "dispatch" | "inventory";

const navItems: { id: Section; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "warehouse", label: "Warehouse", icon: Warehouse },
  { id: "dispatch", label: "Dispatch", icon: Truck },
  { id: "inventory", label: "Inventory", icon: Boxes },
];

function Metric({ label, value, note, icon: Icon, tone = "black" }: {
  label: string; value: string; note: string; icon: typeof Package; tone?: "black" | "yellow" | "green" | "blue";
}) {
  const tones = {
    black: "bg-[#F1F1F1] text-[#171717]",
    yellow: "bg-[#FFF5CC] text-[#806000]",
    green: "bg-emerald-50 text-emerald-700",
    blue: "bg-sky-50 text-sky-700",
  };
  return (
    <div className="group relative overflow-hidden rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.045)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(15,23,42,0.09)] sm:p-5">
      <div className="absolute -right-5 -top-7 h-24 w-24 rounded-full bg-gradient-to-br from-[#FACC15]/25 to-transparent blur-xl transition group-hover:scale-150" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 sm:text-xs">{label}</p>
          <p className="mt-3 text-3xl font-black tracking-[-0.05em] text-[#111111] sm:text-[2.15rem]">{value}</p>
        </div>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl shadow-sm ring-1 ring-black/[0.03] ${tones[tone]}`}><Icon size={20} strokeWidth={2.1} /></span>
      </div>
      <p className="relative mt-2 text-[10px] text-slate-400">{note}</p>
      <div className="absolute bottom-0 left-0 h-[3px] w-full bg-gradient-to-r from-[#FACC15] via-[#FACC15]/35 to-transparent" />
    </div>
  );
}

function Status({ value }: { value: string }) {
  const normalized = value.toLowerCase();
  const style = normalized === "healthy" || normalized === "delivered" ? "bg-emerald-50 text-emerald-700" :
    normalized === "low stock" || normalized === "ready" || normalized === "ready for pickup" ? "bg-amber-50 text-amber-700" :
    normalized === "in transit" || normalized === "picked up" ? "bg-blue-50 text-blue-700" :
    normalized === "delivery failed" || normalized === "cancelled" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600";
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${style}`}>{value}</span>;
}

type ApiEnvelope<T> = { success: boolean; data: T };
type OverviewData = {
  businessName: string; warehouses: number; inventorySkus: number; unitsOnHand: number;
  unitsReserved: number; lowStock: number; paidOrderItemsAwaitingDispatch: number;
  dispatches: Record<string, number>;
};
type StockRecord = {
  id: string; quantityOnHand: number; quantityReserved: number; quantityUnreserved: number;
  reorderLevel: number; isLowStock: boolean;
  product: { id: string; title: string; sku: string | null; price: string | number; quantityAvailable: number; status: string };
  warehouse: { id: string; name: string; code: string; latitude?: number | string | null; longitude?: number | string | null };
};
type DispatchRecord = {
  id: string; trackingNumber: string; status: string; recipientName: string; recipientPhone: string | null;
  deliveryAddress: string; rider: { id: string; firstName: string | null; lastName: string | null; phoneNumber: string | null } | null;
  warehouse: { id: string; name: string; code: string; latitude?: number | string | null; longitude?: number | string | null };
  orderItem: { titleSnapshot: string; quantity: number; order: { orderNumber: string; status: string; deliveryAddress: string; deliveryPhone: string | null; deliveryLatitude?: number | string | null; deliveryLongitude?: number | string | null } };
  locations: { latitude: string | number; longitude: string | number; accuracyM: string | number | null; capturedAt: string }[];
};
type MapPoint = { id: string; name: string; detail: string; position: [number, number]; status: "moving" | "pickup" | "warehouse" };

export default function VendorOperationsDashboard() {
  const { getToken } = useAuth();
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [inventory, setInventory] = useState<StockRecord[]>([]);
  const [dispatches, setDispatches] = useState<DispatchRecord[]>([]);
  const [paidOrderItems, setPaidOrderItems] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [modal, setModal] = useState<"warehouse" | "receive" | "dispatch" | "proof" | null>(null);
  const [activeDispatchId, setActiveDispatchId] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [riderSelections, setRiderSelections] = useState<Record<string, string>>({});
  const [warehouseForm, setWarehouseForm] = useState({ code: "", name: "", address: "", city: "", state: "", latitude: "", longitude: "", isDefault: false });
  const [receiveForm, setReceiveForm] = useState({ warehouseId: "", productId: "", quantity: "1", reorderLevel: "0", reference: "", notes: "" });
  const [dispatchForm, setDispatchForm] = useState({ orderItemId: "", warehouseId: "", recipientName: "", recipientPhone: "", deliveryAddress: "", deliveryLatitude: "", deliveryLongitude: "" });
  const [proofForm, setProofForm] = useState({ recipientName: "", proofMethod: "RECIPIENT_CONFIRMATION", proofReference: "", proofNote: "" });
  const [section, setSection] = useState<Section>("overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [query, setQuery] = useState("");
  const [taeReviewed, setTaeReviewed] = useState(false);
  const refreshData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      await ensureApplicationIdentity(getToken);
      const [overviewResult, warehousesResult, inventoryResult, dispatchResult, paidItemsResult, productsResult, teamResult] = await Promise.all([
        apiFetch<ApiEnvelope<OverviewData>>("/api/v1/vendor-operations/overview", getToken),
        apiFetch<ApiEnvelope<any[]>>("/api/v1/vendor-operations/warehouses", getToken),
        apiFetch<ApiEnvelope<StockRecord[]>>("/api/v1/vendor-operations/inventory", getToken),
        apiFetch<ApiEnvelope<DispatchRecord[]>>("/api/v1/vendor-operations/dispatches", getToken),
        apiFetch<ApiEnvelope<any[]>>("/api/v1/vendor-operations/orders/paid-items", getToken),
        apiFetch<ApiEnvelope<any[]>>("/api/v1/vendor-operations/products", getToken),
        apiFetch<ApiEnvelope<any[]>>("/api/v1/vendor-operations/team-members", getToken),
      ]);
      setOverview(overviewResult.data);
      setWarehouses(warehousesResult.data);
      setInventory(inventoryResult.data);
      setDispatches(dispatchResult.data);
      setPaidOrderItems(paidItemsResult.data);
      setProducts(productsResult.data);
      setTeamMembers(teamResult.data);
      setReceiveForm((current) => ({
        ...current,
        warehouseId: current.warehouseId || warehousesResult.data[0]?.id || "",
        productId: current.productId || productsResult.data[0]?.id || "",
      }));
      setDispatchForm((current) => {
        const selectedItem = paidItemsResult.data.find((item: any) => item.id === current.orderItemId) ?? paidItemsResult.data[0];
        return {
          ...current,
          warehouseId: current.warehouseId || warehousesResult.data[0]?.id || "",
          orderItemId: selectedItem?.id ?? "",
          ...(selectedItem ? {
            deliveryAddress: selectedItem.order.deliveryAddress ?? "",
            recipientPhone: selectedItem.order.deliveryPhone ?? "",
            deliveryLatitude: selectedItem.order.deliveryLatitude == null ? "" : String(selectedItem.order.deliveryLatitude),
            deliveryLongitude: selectedItem.order.deliveryLongitude == null ? "" : String(selectedItem.order.deliveryLongitude),
          } : {}),
        };
      });
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to load vendor operations");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const submitOperation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!modal) return;
    setSaving(true);
    setActionError("");
    try {
      if (modal === "warehouse") {
        await apiFetch("/api/v1/vendor-operations/warehouses", getToken, {
          method: "POST", body: JSON.stringify({...warehouseForm,latitude:warehouseForm.latitude===""?undefined:Number(warehouseForm.latitude),longitude:warehouseForm.longitude===""?undefined:Number(warehouseForm.longitude)}),
        });
      } else if (modal === "receive") {
        await apiFetch("/api/v1/vendor-operations/inventory/receive", getToken, {
          method: "POST",
          body: JSON.stringify({
            ...receiveForm, quantity: Number(receiveForm.quantity),
            reorderLevel: Number(receiveForm.reorderLevel),
          }),
        });
      } else if (modal === "dispatch") {
        await apiFetch("/api/v1/vendor-operations/dispatches", getToken, {
          method: "POST", body: JSON.stringify({...dispatchForm,deliveryLatitude:dispatchForm.deliveryLatitude===""?undefined:Number(dispatchForm.deliveryLatitude),deliveryLongitude:dispatchForm.deliveryLongitude===""?undefined:Number(dispatchForm.deliveryLongitude)}),
        });
      } else if (modal === "proof") {
        await apiFetch(`/api/v1/vendor-operations/dispatches/${activeDispatchId}/status`, getToken, {
          method: "POST", body: JSON.stringify({ status: "DELIVERED", ...proofForm }),
        });
      }
      setModal(null);
      setActiveDispatchId("");
      await refreshData();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to complete this operation");
    } finally {
      setSaving(false);
    }
  };

  const assignRider = async (dispatchId: string) => {
    const riderId = riderSelections[dispatchId];
    if (!riderId) return;
    setSaving(true);
    setActionError("");
    try {
      await apiFetch(`/api/v1/vendor-operations/dispatches/${dispatchId}/assign`, getToken, {
        method: "PATCH", body: JSON.stringify({ riderId }),
      });
      await refreshData();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to assign rider");
    } finally {
      setSaving(false);
    }
  };

  const updateDispatchStatus = async (dispatchId: string, status: string) => {
    setSaving(true);
    setActionError("");
    try {
      await apiFetch(`/api/v1/vendor-operations/dispatches/${dispatchId}/status`, getToken, {
        method: "POST", body: JSON.stringify({ status }),
      });
      await refreshData();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to update dispatch");
    } finally {
      setSaving(false);
    }
  };

  const filteredStock = useMemo(() => inventory.filter((item) =>
    `${item.product.title} ${item.product.sku ?? ""}`.toLowerCase().includes(query.toLowerCase())
  ), [inventory, query]);
  const lowStockItem = inventory.find((item) => item.isLowStock);
  const pendingDispatch = dispatches.find((item) => item.status === "READY_FOR_PICKUP" && !item.rider);
  const mapPoints: MapPoint[] = useMemo(() => dispatches.flatMap((dispatch) => {
    const points: MapPoint[] = [];
    const location = dispatch.locations?.[0];
    const whLat = dispatch.warehouse.latitude, whLng = dispatch.warehouse.longitude;
    const toLat = dispatch.orderItem.order.deliveryLatitude, toLng = dispatch.orderItem.order.deliveryLongitude;
    if (whLat !== null && whLat !== undefined && whLng !== null && whLng !== undefined && Number.isFinite(Number(whLat)) && Number.isFinite(Number(whLng))) {
      points.push({ id: `${dispatch.id}-warehouse`, name: dispatch.warehouse.name, detail: "Warehouse pin", position: [Number(whLat), Number(whLng)], status: "warehouse" });
    }
    if (location) points.push({
      id: `${dispatch.id}-rider`,
      name: dispatch.rider ? `Rider · ${[dispatch.rider.firstName, dispatch.rider.lastName].filter(Boolean).join(" ")}` : dispatch.trackingNumber,
      detail: `${dispatch.trackingNumber} · ${dispatch.status.replaceAll("_", " ")} · last GPS ${new Date(location.capturedAt).toLocaleTimeString()}`,
      position: [Number(location.latitude), Number(location.longitude)] as [number, number],
      status: "moving" as const,
    });
    if (toLat !== null && toLat !== undefined && toLng !== null && toLng !== undefined && Number.isFinite(Number(toLat)) && Number.isFinite(Number(toLng))) {
      points.push({ id: `${dispatch.id}-delivery`, name: dispatch.recipientName, detail: "Confirmed customer delivery pin", position: [Number(toLat), Number(toLng)], status: "pickup" });
    }
    return points;
  }), [dispatches]);
  const mapPaths = useMemo(() => dispatches.map(dispatch => {
    const positions: [number, number][] = [];
    const location = dispatch.locations?.[0];
    const values = [
      [dispatch.warehouse.latitude, dispatch.warehouse.longitude],
      [location?.latitude, location?.longitude],
      [dispatch.orderItem.order.deliveryLatitude, dispatch.orderItem.order.deliveryLongitude],
    ];
    for (const [lat, lng] of values) {
      if (lat !== null && lat !== undefined && lng !== null && lng !== undefined && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) positions.push([Number(lat), Number(lng)]);
    }
    return positions;
  }).filter(path => path.length > 1), [dispatches]);

  const heading = section === "overview" ? "Operations overview" : section === "warehouse" ? "Warehouse operations" : section === "dispatch" ? "Dispatch control" : "Inventory";
  return (
    <main className="vendor-operations min-h-screen bg-[#F4F5F2] pb-24 text-slate-900 lg:pb-8">
      <div className="mx-auto flex w-full max-w-[1600px]">
        <aside className="sticky top-0 hidden h-screen w-[252px] shrink-0 flex-col border-r border-white/10 bg-[#10110F] px-5 py-6 text-white lg:flex">
          <div className="flex items-center gap-3 px-2">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FACC15] text-[#111111] shadow-[0_8px_24px_rgba(250,204,21,.2)]"><Command size={22} /></span>
            <div><p className="text-sm font-black tracking-[0.16em] text-white">AVIRITECH</p><p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/40">Vendor studio</p></div>
          </div>
          <div className="mt-10 px-3 text-[9px] font-bold uppercase tracking-[0.2em] text-white/35">Workspace</div>
          <nav className="mt-3 space-y-1">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setSection(id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition ${section === id ? "bg-[#FACC15] text-[#111111] shadow-[0_8px_24px_rgba(250,204,21,.16)]" : "text-white/60 hover:bg-white/10 hover:text-white"}`}>
                <Icon size={18} /> {label}
                {id === "dispatch" && <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${section === id ? "bg-black/10 text-black" : "bg-white/10 text-white"}`}>{dispatches.filter((item) => ["READY_FOR_PICKUP", "PICKED_UP", "IN_TRANSIT"].includes(item.status)).length}</span>}
              </button>
            ))}
          </nav>
          <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.05] p-4">
            <div className="flex items-center gap-2 text-xs font-bold"><ShieldCheck size={16} className="text-[#FACC15]" /> Secure workspace</div>
            <div className="mt-4 flex items-end justify-between"><span className="text-[10px] text-white/45">Live operations</span><span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" /></div>
          </div>
          <div className="mt-auto flex items-center gap-3 border-t border-white/10 pt-5">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-[#FACC15] text-xs font-black text-[#111111]">AV</div>
            <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-white">Vendor account</p><p className="text-[10px] text-white/40">Aviritech PropTech</p></div>
            <Settings2 size={17} className="text-white/40" />
          </div>
        </aside>

        <section className="min-w-0 flex-1">
          <header className="sticky top-0 z-[600] border-b border-slate-200/70 bg-[#F4F5F2]/90 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 lg:hidden">
                <button onClick={() => setMobileMenu(!mobileMenu)} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200" aria-label="Toggle navigation">{mobileMenu ? <X size={19} /> : <Menu size={19} />}</button>
                <div><p className="text-sm font-black tracking-[0.14em] text-[#111111]">AVIRITECH</p><p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">Vendor studio</p></div>
              </div>
              <div className="hidden lg:block"><p className="text-xs font-medium text-slate-500">Your business / {heading}</p></div>
              <div className="ml-auto flex items-center gap-2">
                <a href="/dashboard/vendor/services" className="inline-flex h-10 items-center rounded-xl bg-[#FFF5CC] px-3 text-xs font-bold text-[#705300] hover:bg-[#FACC15]">Services & Skills</a>
                <a href="/dashboard/rider" className="hidden h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 sm:flex"><Truck size={15} /> Delivery team</a>
                <button className="hidden h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 sm:flex"><Search size={15} /> Search</button>
                <button className="relative grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600" aria-label="Notifications"><Bell size={18} /><span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#FACC15] ring-2 ring-white" /></button>
                <div className="grid h-9 w-9 place-items-center rounded-full bg-[#111111] text-xs font-bold text-white">VA</div>
              </div>
            </div>
            {mobileMenu && <nav className="grid grid-cols-2 gap-2 pt-3 lg:hidden">{navItems.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => { setSection(id); setMobileMenu(false); }} className={`flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold ${section === id ? "bg-[#111111] text-white" : "bg-slate-100 text-slate-700"}`}><Icon size={17} />{label}</button>)}</nav>}
          </header>

          <div className="px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
            <section className="relative mb-5 min-h-[190px] overflow-hidden rounded-[28px] bg-[#10110F] p-5 text-white shadow-[0_18px_50px_rgba(16,17,15,.16)] sm:min-h-[218px] sm:p-7 lg:p-8">
              <div className="absolute inset-0 opacity-[0.13]" style={{backgroundImage:"linear-gradient(rgba(255,255,255,.2) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.2) 1px,transparent 1px)",backgroundSize:"34px 34px"}} />
              <div className="absolute -right-16 -top-28 h-80 w-80 rounded-full border border-[#FACC15]/20" />
              <div className="absolute -right-5 -top-16 h-64 w-64 rounded-full border border-[#FACC15]/20" />
              <div className="absolute right-10 top-8 h-44 w-44 rounded-full bg-[#FACC15]/10 blur-3xl" />
              <div className="relative z-10 flex min-h-[145px] items-center justify-between gap-4">
                <div className="max-w-xl">
                  <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-[#FACC15]"><span className="h-1.5 w-1.5 rounded-full bg-[#FACC15] shadow-[0_0_10px_#FACC15]" /> Vendor command centre</div>
                  <h1 className="max-w-lg text-3xl font-black tracking-[-0.045em] sm:text-4xl lg:text-[2.8rem]">{heading}</h1>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <a href="/dashboard/vendor/marketplace" className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-[#111111] transition hover:bg-[#FACC15]"><Package size={15} /> My Store</a>
                    <button onClick={() => { setActionError(""); setModal(section === "dispatch" ? "dispatch" : section === "inventory" ? "receive" : "warehouse"); }} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 text-xs font-black text-[#111111] shadow-[0_8px_22px_rgba(250,204,21,.18)] transition hover:bg-[#ffe16b]"><Plus size={16} /> Create new</button>
                    <a href="/dashboard/vendor/services" className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.07] px-4 text-xs font-semibold text-white transition hover:bg-white/15">Services & skills <ChevronRight size={14} /></a>
                  </div>
                </div>
                <div className="relative hidden h-44 w-56 shrink-0 items-center justify-center sm:flex lg:h-48 lg:w-64">
                  <div className="absolute h-40 w-40 rounded-full border border-dashed border-[#FACC15]/35 animate-[spin_28s_linear_infinite]" />
                  <div className="absolute h-32 w-32 rounded-full border border-white/10" />
                  <div className="absolute h-24 w-24 rounded-[30px] bg-gradient-to-br from-[#FACC15] to-[#D69E00] shadow-[0_18px_50px_rgba(250,204,21,.25)] rotate-12" />
                  <div className="relative grid h-20 w-20 place-items-center rounded-[24px] bg-[#111111] text-[#FACC15] shadow-2xl"><Boxes size={38} strokeWidth={1.5} /></div>
                  <span className="absolute right-3 top-5 grid h-11 w-11 place-items-center rounded-2xl border border-white/15 bg-white/10 text-white shadow-xl backdrop-blur"><Truck size={20} /></span>
                  <span className="absolute bottom-4 left-5 grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/10 text-[#FACC15] shadow-xl backdrop-blur"><Warehouse size={18} /></span>
                  <span className="absolute bottom-2 right-7 h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_14px_#34d399]" />
                </div>
              </div>
            </section>

            {(section === "overview" || section === "warehouse") && (
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Metric label="Different products" value={String(overview?.inventorySkus ?? 0)} note={`Across ${warehouses.length} warehouse locations`} icon={Package} tone="black" />
                <Metric label="Orders waiting to be sent" value={String(overview?.paidOrderItemsAwaitingDispatch ?? paidOrderItems.length)} note="Paid items that still need delivery" icon={ClipboardList} tone="yellow" />
                <Metric label="Items in stock" value={String(overview?.unitsOnHand ?? 0)} note={`${overview?.unitsReserved ?? 0} items set aside for delivery`} icon={Warehouse} tone="green" />
                <Metric label="Low-stock warnings" value={String(overview?.lowStock ?? 0)} note="Products that may need restocking" icon={Activity} tone="blue" />
              </div>
            )}
            {(section === "overview" || section === "warehouse" || section === "dispatch") && (
              <section className="tae-panel mt-5 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_3px_18px_rgba(0,0,0,0.04)]" aria-labelledby="tae-operations-heading">
                <div className="flex flex-col gap-3 border-b border-black/5 bg-gradient-to-r from-[#FACC15]/20 via-white to-white p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="flex items-start gap-3">
                    <span className="tae-spark grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#111111] text-[#FACC15]"><Sparkles size={19} /></span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><h2 id="tae-operations-heading" className="text-sm font-extrabold text-[#111111]">Operations watchlist</h2><span className="rounded-full bg-[#FFF5CC] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#806000]">Daily business checks</span></div>
                      <p className="mt-1 text-xs text-slate-500">A quick view of issues that may need your attention today.</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#F3F3F3] px-2.5 py-1 text-[10px] font-semibold text-slate-600"><span className={`h-1.5 w-1.5 rounded-full ${loading ? "bg-amber-400" : loadError ? "bg-rose-500" : "bg-emerald-500"}`} /> {loading ? "Syncing" : loadError ? "Connection issue" : "Live"}</span>
                </div>
                <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 text-amber-700"><AlertTriangle size={17} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800">Some products are running low</p>
                        <p className="mt-1 text-xs leading-5 text-slate-600">{lowStockItem ? `${lowStockItem.product.title}: ${lowStockItem.quantityUnreserved} unreserved physical units in ${lowStockItem.warehouse.name}; reorder level ${lowStockItem.reorderLevel}.` : "No warehouse stock records currently meet the low-stock threshold."}</p>
                        <button onClick={() => setSection("inventory")} className="mt-2 inline-flex min-h-8 items-center gap-1 text-xs font-bold text-[#111111] underline decoration-[#FACC15] decoration-2 underline-offset-4">Check stock <ArrowUpRight size={13} /></button>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-xl border border-black/10 bg-[#F7F7F5] p-3.5">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 text-violet-600"><Truck size={17} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800">Delivery needs a driver</p>
                        <p className="mt-1 text-xs leading-5 text-slate-600">{pendingDispatch ? `${pendingDispatch.trackingNumber} is awaiting rider assignment.` : `${overview?.paidOrderItemsAwaitingDispatch ?? 0} paid order lines are awaiting dispatch creation.`}</p>
                        <button onClick={() => setSection("dispatch")} className="mt-2 inline-flex min-h-8 items-center gap-1 text-xs font-bold text-[#111111] underline decoration-[#FACC15] decoration-2 underline-offset-4">View deliveries <ArrowUpRight size={13} /></button>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mx-4 mb-4 flex flex-col gap-2 rounded-xl bg-[#F3F3F3] p-3 sm:mx-5 sm:mb-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" /><p className="text-[11px] leading-5 text-slate-600"><b className="text-slate-800">Before handing over an order:</b> verify package count, recipient contact, rider identity and proof-of-delivery before handoff.</p></div>
                  <button onClick={() => setTaeReviewed((value) => !value)} className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-black/15 bg-white px-3 text-[11px] font-bold text-[#111111] transition hover:border-[#FACC15] hover:bg-[#FFFBE6]">{taeReviewed ? <><CircleCheck size={14} /> Reviewed</> : "Mark reviewed"}</button>
                </div>
                <p className="px-4 pb-3 text-[9px] text-slate-400 sm:px-5">These reminders are suggestions. Your team makes the final decisions.</p>
              </section>
            )}

            {(section === "overview" || section === "dispatch") && (
              <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Metric label="Active deliveries" value={String((overview?.dispatches?.PICKED_UP ?? 0) + (overview?.dispatches?.IN_TRANSIT ?? 0))} note="Picked up or in transit" icon={Truck} tone="black" />
                <Metric label="Ready for pickup" value={String(overview?.dispatches?.READY_FOR_PICKUP ?? 0)} note="Awaiting rider assignment" icon={PackageCheck} tone="yellow" />
                <Metric label="Delivered" value={String(overview?.dispatches?.DELIVERED ?? 0)} note="Completed dispatch records" icon={CheckCircle2} tone="green" />
                <Metric label="Failed delivery" value={String(overview?.dispatches?.DELIVERY_FAILED ?? 0)} note="Requires return or resolution" icon={Clock3} tone="blue" />
              </div>
            )}

            {(section === "overview" || section === "dispatch") && (
              <div className="mt-5 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
                  <div className="mb-3 flex items-center justify-between gap-3 px-1"><div><h2 className="text-sm font-bold">Dispatch map</h2><p className="mt-1 text-xs text-slate-500">Consented rider GPS positions when available; no simulated locations</p></div><span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600"><span className={`h-2 w-2 rounded-full ${mapPoints.length ? "bg-emerald-500" : "bg-slate-300"}`} /> {mapPoints.length ? "Consented rider GPS" : "No rider GPS yet"}</span></div>
                  <OperationsMap points={mapPoints} paths={mapPaths} />
                  <div className="mt-3 flex flex-wrap gap-4 px-1 text-[11px] text-slate-500"><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#FACC15]" /> Rider GPS point</span><span>Pickup and drop-off markers appear when verified coordinates are available.</span></div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  <div className="flex items-center justify-between"><h2 className="text-sm font-bold">Dispatch queue</h2><button onClick={() => setSection("dispatch")} className="text-xs font-bold text-[#111111]">View all <ChevronRight size={13} className="inline" /></button></div>
                  <div className="mt-3 divide-y divide-slate-100">{dispatches.length ? dispatches.slice(0, 6).map((delivery) => <div key={delivery.id} className="py-3"><div className="flex items-center justify-between gap-2"><p className="text-xs font-bold">{delivery.trackingNumber}</p><Status value={delivery.status.replaceAll("_", " ")} /></div><p className="mt-1 text-sm font-semibold text-slate-800">{delivery.recipientName}</p><p className="mt-1 text-xs text-slate-500">{delivery.deliveryAddress}</p><div className="mt-2 flex items-center justify-between text-[11px] text-slate-500"><span>{delivery.rider ? [delivery.rider.firstName, delivery.rider.lastName].filter(Boolean).join(" ") : "Awaiting assignment"}</span><span>{delivery.orderItem.order.orderNumber}</span></div>
                    {delivery.status === "READY_FOR_PICKUP" && <div className="mt-3 flex gap-2"><select value={riderSelections[delivery.id] ?? ""} onChange={(event) => setRiderSelections((current) => ({ ...current, [delivery.id]: event.target.value }))} className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"><option value="">Choose team member</option>{teamMembers.map((member) => <option key={member.id} value={member.id}>{[member.firstName, member.lastName].filter(Boolean).join(" ") || member.phoneNumber || member.id}</option>)}</select><button disabled={saving || !riderSelections[delivery.id]} onClick={() => void assignRider(delivery.id)} className="rounded-lg bg-[#111111] px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40">Assign</button></div>}
                    {delivery.status === "ASSIGNED" && <button disabled={saving} onClick={() => void updateDispatchStatus(delivery.id, "PICKED_UP")} className="mt-3 rounded-lg bg-[#FACC15] px-3 py-2 text-[11px] font-bold text-[#111111] disabled:opacity-40">Mark picked up</button>}
                    {delivery.status === "PICKED_UP" && <button disabled={saving} onClick={() => void updateDispatchStatus(delivery.id, "IN_TRANSIT")} className="mt-3 rounded-lg bg-[#111111] px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40">Start transit</button>}
                    {delivery.status === "IN_TRANSIT" && <div className="mt-3 flex flex-wrap gap-2"><button disabled={saving} onClick={() => { setActiveDispatchId(delivery.id); setActionError(""); setModal("proof"); }} className="rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40">Complete with proof</button><button disabled={saving} onClick={() => void updateDispatchStatus(delivery.id, "DELIVERY_FAILED")} className="rounded-lg border border-rose-200 px-3 py-2 text-[11px] font-semibold text-rose-700 disabled:opacity-40">Delivery failed</button></div>}
                    {delivery.status === "DELIVERY_FAILED" && <button disabled={saving} onClick={() => void updateDispatchStatus(delivery.id, "RETURNED")} className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-semibold disabled:opacity-40">Confirm return to warehouse</button>}
                  </div>) : <p className="py-8 text-center text-xs text-slate-500">No dispatch records yet. Paid order items awaiting fulfillment: {paidOrderItems.length}.</p>}</div>
                </div>
              </div>
            )}

            {(section === "overview" || section === "warehouse" || section === "inventory") && (
              <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"><div><h2 className="text-sm font-bold">Warehouse stock</h2><p className="mt-1 text-xs text-slate-500">Inventory position and storage locations</p></div><div className="flex gap-2"><button onClick={() => { setActionError(""); setModal("warehouse"); }} className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-semibold">Add warehouse</button><button onClick={() => { setActionError(""); setModal("receive"); }} className="h-10 rounded-xl bg-[#FACC15] px-3 text-xs font-bold text-[#111111]">Receive</button><label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 px-3 sm:w-56"><Search size={15} className="shrink-0 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search SKU or product" className="w-full min-w-0 bg-transparent text-xs outline-none" /></label><button className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600" aria-label="Export stock"><Download size={16} /></button></div></div>
                <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left"><thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Product</th><th className="px-5 py-3">Storage location</th><th className="px-5 py-3">Unreserved</th><th className="px-5 py-3">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredStock.map((item) => <tr key={item.id}><td className="px-5 py-4"><p className="text-xs font-bold text-slate-800">{item.product.title}</p><p className="mt-1 text-[10px] text-slate-400">{item.product.sku || item.product.id}</p></td><td className="px-5 py-4 text-xs text-slate-600">{item.warehouse.name}</td><td className="px-5 py-4 text-sm font-bold tabular-nums">{item.quantityUnreserved} <span className="text-[10px] font-normal text-slate-400">units</span></td><td className="px-5 py-4"><Status value={item.isLowStock ? "Low stock" : "Healthy"} /></td></tr>)}</tbody></table></div>
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-[11px] text-slate-500"><span>{loading ? "Loading inventory…" : `Showing ${filteredStock.length} inventory records`}</span><button onClick={() => setSection("warehouse")} className="font-bold text-[#111111]">Open warehouse <ChevronRight size={13} className="inline" /></button></div>
              </div>
            )}

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <button onClick={() => { setActionError(""); setModal("receive"); }} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#111111]/30"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#F1F1F1] text-[#111111]"><ArrowDownLeft size={19} /></span><span className="min-w-0 flex-1"><b className="block text-xs">Receive stock</b><small className="mt-1 block text-[11px] text-slate-500">Log incoming goods</small></span><ChevronRight size={16} className="text-slate-400" /></button>
              <button onClick={() => { setActionError(""); setModal("dispatch"); }} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#111111]/30"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF5CC] text-[#806000]"><Boxes size={19} /></span><span className="min-w-0 flex-1"><b className="block text-xs">Create dispatch</b><small className="mt-1 block text-[11px] text-slate-500">Fulfil a paid order</small></span><ChevronRight size={16} className="text-slate-400" /></button>
              <button onClick={() => { setSection("dispatch"); setModal("dispatch"); }} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#111111]/30"><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Truck size={19} /></span><span className="min-w-0 flex-1"><b className="block text-xs">Create delivery</b><small className="mt-1 block text-[11px] text-slate-500">Send ready orders out</small></span><ChevronRight size={16} className="text-slate-400" /></button>
            </div>
            {loadError && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"><p>{loadError}</p><a href="/dashboard/vendor/marketplace" className="mt-2 inline-flex font-bold text-slate-900 underline underline-offset-4">Open My Store to register or manage your store</a></div>}
            {actionError && !modal && <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{actionError}</p>}
            {loading && <p className="mt-5 text-center text-xs text-slate-500">Loading your warehouse and dispatch records…</p>}
            {!loading && !loadError && <p className="mt-6 text-center text-[10px] text-slate-400">Aviritech Vendor Operations · Authorized vendor records · Rider GPS appears only after explicit consent</p>}
          </div>
        </section>
      </div>

      {modal && (
        <div className="fixed inset-0 z-[950] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div><p className="text-[10px] font-bold uppercase tracking-wider text-[#B58A00]">Business operations</p><h2 className="mt-1 text-lg font-bold text-slate-950">{modal === "warehouse" ? "Add warehouse" : modal === "receive" ? "Receive inventory" : modal === "dispatch" ? "Create dispatch" : "Confirm delivery"}</h2></div>
              <button onClick={() => { setModal(null); setActionError(""); }} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200" aria-label="Close form"><X size={17} /></button>
            </div>
            <form onSubmit={submitOperation} className="space-y-3">
              {modal === "warehouse" && <>
                <label className="block text-xs font-semibold text-slate-700">Warehouse code<input required placeholder="e.g. WH-02" maxLength={32} value={warehouseForm.code} onChange={(e) => setWarehouseForm(v => ({...v,code:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label>
                <label className="block text-xs font-semibold text-slate-700">Warehouse name<input required maxLength={120} value={warehouseForm.name} onChange={(e) => setWarehouseForm(v => ({...v,name:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label>
                <label className="block text-xs font-semibold text-slate-700">Address<input required minLength={5} maxLength={300} value={warehouseForm.address} onChange={(e) => setWarehouseForm(v => ({...v,address:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label>
                <div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold text-slate-700">City<input value={warehouseForm.city} onChange={(e) => setWarehouseForm(v => ({...v,city:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label><label className="block text-xs font-semibold text-slate-700">State<input value={warehouseForm.state} onChange={(e) => setWarehouseForm(v => ({...v,state:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label></div>
                <div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold text-slate-700">Latitude (optional)<input type="number" step="any" min="-90" max="90" value={warehouseForm.latitude} onChange={(e) => setWarehouseForm(v => ({...v,latitude:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label><label className="block text-xs font-semibold text-slate-700">Longitude (optional)<input type="number" step="any" min="-180" max="180" value={warehouseForm.longitude} onChange={(e) => setWarehouseForm(v => ({...v,longitude:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label></div>
                <p className="text-[11px] text-slate-500">Add verified map coordinates to place this warehouse on dispatch maps.</p>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700"><input type="checkbox" checked={warehouseForm.isDefault} onChange={(e) => setWarehouseForm(v => ({...v,isDefault:e.target.checked}))} /> Set as default warehouse</label>
              </>}
              {modal === "receive" && <>
                <label className="block text-xs font-semibold text-slate-700">Warehouse<select required value={receiveForm.warehouseId} onChange={(e) => setReceiveForm(v => ({...v,warehouseId:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="">Select warehouse</option>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}</select></label>
                <label className="block text-xs font-semibold text-slate-700">Product<select required value={receiveForm.productId} onChange={(e) => setReceiveForm(v => ({...v,productId:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="">Select product</option>{products.map((p) => <option key={p.id} value={p.id}>{p.title}{p.sku ? ` · ${p.sku}` : ""}</option>)}</select></label>
                <div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold text-slate-700">Quantity<input required type="number" min="1" max="1000000" value={receiveForm.quantity} onChange={(e) => setReceiveForm(v => ({...v,quantity:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label><label className="block text-xs font-semibold text-slate-700">Reorder level<input type="number" min="0" max="1000000" value={receiveForm.reorderLevel} onChange={(e) => setReceiveForm(v => ({...v,reorderLevel:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label></div>
                <label className="block text-xs font-semibold text-slate-700">Reference<input maxLength={120} value={receiveForm.reference} onChange={(e) => setReceiveForm(v => ({...v,reference:e.target.value}))} placeholder="Supplier invoice / GRN" className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label>
                <label className="block text-xs font-semibold text-slate-700">Notes<input maxLength={500} value={receiveForm.notes} onChange={(e) => setReceiveForm(v => ({...v,notes:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label>
              </>}
              {modal === "dispatch" && <>
                <label className="block text-xs font-semibold text-slate-700">Paid order item<select required value={dispatchForm.orderItemId} onChange={(e) => {
                  const selectedItem = paidOrderItems.find((item: any) => item.id === e.target.value);
                  setDispatchForm(v => ({
                    ...v,
                    orderItemId: e.target.value,
                    deliveryAddress: selectedItem?.order.deliveryAddress ?? "",
                    recipientPhone: selectedItem?.order.deliveryPhone ?? "",
                    deliveryLatitude: selectedItem?.order.deliveryLatitude == null ? "" : String(selectedItem.order.deliveryLatitude),
                    deliveryLongitude: selectedItem?.order.deliveryLongitude == null ? "" : String(selectedItem.order.deliveryLongitude),
                  }));
                }} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="">Select paid order item</option>{paidOrderItems.map((item) => <option key={item.id} value={item.id}>{item.order.orderNumber} · {item.titleSnapshot} × {item.quantity}</option>)}</select></label>
                <label className="block text-xs font-semibold text-slate-700">Fulfillment warehouse<select required value={dispatchForm.warehouseId} onChange={(e) => setDispatchForm(v => ({...v,warehouseId:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="">Select warehouse</option>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}</select></label>
                <label className="block text-xs font-semibold text-slate-700">Recipient name<input required minLength={2} maxLength={120} value={dispatchForm.recipientName} onChange={(e) => setDispatchForm(v => ({...v,recipientName:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label>
                <label className="block text-xs font-semibold text-slate-700">Recipient phone<input maxLength={30} value={dispatchForm.recipientPhone} onChange={(e) => setDispatchForm(v => ({...v,recipientPhone:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label>
                <label className="block text-xs font-semibold text-slate-700">Delivery address<textarea required minLength={8} maxLength={500} value={dispatchForm.deliveryAddress} onChange={(e) => setDispatchForm(v => ({...v,deliveryAddress:e.target.value}))} className="mt-1 min-h-20 w-full rounded-xl border border-slate-200 p-3 text-sm" /></label>
                <div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold text-slate-700">Delivery latitude (optional)<input type="number" step="any" min="-90" max="90" value={dispatchForm.deliveryLatitude} onChange={(e) => setDispatchForm(v => ({...v,deliveryLatitude:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label><label className="block text-xs font-semibold text-slate-700">Delivery longitude (optional)<input type="number" step="any" min="-180" max="180" value={dispatchForm.deliveryLongitude} onChange={(e) => setDispatchForm(v => ({...v,deliveryLongitude:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label></div>
                <p className="text-[11px] text-slate-500">When a buyer uses the marketplace GPS button, their confirmed delivery pin is copied here automatically and appears on the dispatch and rider maps. You can adjust it if the customer confirms a different pin.</p>
                {!paidOrderItems.length && <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">No paid order lines are waiting for dispatch.</p>}
              </>}
              {modal === "proof" && <>
                <label className="block text-xs font-semibold text-slate-700">Recipient name<input required minLength={2} maxLength={120} value={proofForm.recipientName} onChange={(e) => setProofForm(v => ({...v,recipientName:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label>
                <label className="block text-xs font-semibold text-slate-700">Proof method<select value={proofForm.proofMethod} onChange={(e) => setProofForm(v => ({...v,proofMethod:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="RECIPIENT_CONFIRMATION">Recipient confirmation</option><option value="PHOTO_REFERENCE">Photo reference</option><option value="SIGNATURE_REFERENCE">Signature reference</option><option value="OTP_VERIFIED">OTP verified</option></select></label>
                <label className="block text-xs font-semibold text-slate-700">Evidence reference<input maxLength={200} value={proofForm.proofReference} onChange={(e) => setProofForm(v => ({...v,proofReference:e.target.value}))} placeholder="Reference to separately stored evidence" className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label>
                <label className="block text-xs font-semibold text-slate-700">Delivery note<input maxLength={500} value={proofForm.proofNote} onChange={(e) => setProofForm(v => ({...v,proofNote:e.target.value}))} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></label>
                <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">This records a proof reference and recipient confirmation; it does not upload a photo or signature file.</p>
              </>}
              {actionError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{actionError}</p>}
              <div className="flex gap-2 pt-2"><button type="button" onClick={() => setModal(null)} className="h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold">Cancel</button><button type="submit" disabled={saving || (modal === "dispatch" && !paidOrderItems.length)} className="h-11 flex-1 rounded-xl bg-[#FACC15] text-sm font-bold text-[#111111] disabled:opacity-50">{saving ? "Saving…" : "Save operation"}</button></div>
            </form>
          </div>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-[700] border-t border-slate-200 bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-lg lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {navItems.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setSection(id)} className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold ${section === id ? "text-[#111111]" : "text-slate-400"}`}><span className={`grid h-8 w-10 place-items-center rounded-xl ${section === id ? "bg-[#FFF5CC]" : ""}`}><Icon size={19} /></span>{label}</button>)}
        </div>
      </nav>
    </main>
  );
}
