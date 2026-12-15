"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";
import { LoadingScreen } from "@/components/shell/LoadingScreen";

type AddressPart = string | { name?: string | null } | null | undefined;
type PropertyRecord = {
  id: string;
  title?: string | null;
  name?: string | null;
  status?: string | null;
  address?: { addressLine1?: string | null; city?: AddressPart; state?: AddressPart } | null;
};
type Integration = {
  id: string; provider: string; integrationType: string; displayName: string;
  endpoint?: string | null; status: string; createdAt: string;
};
type Device = {
  id: string; name: string; serialNumber: string; manufacturer?: string | null;
  modelNumber?: string | null; type: string; status: string; lastSeen?: string | null;
  batteryLevel?: number | null; firmwareVersion?: string | null;
};
type WorkspaceResponse = {
  success: boolean;
  data: { integrations: Integration[]; devices: Device[] };
};
type PropertyResponse = { success: boolean; data: PropertyRecord };

const providerGroups = [
  {
    type: "GATEWAY",
    label: "Smart home gateways",
    providers: [
      { id: "HOME_ASSISTANT", name: "Home Assistant", detail: "Local-first home automation and device bridge", mark: "⌂" },
      { id: "MQTT", name: "MQTT gateway", detail: "Connect MQTT brokers and compatible devices", mark: "◉" },
      { id: "TUYA_SMART_LIFE", name: "Tuya / Smart Life", detail: "Tuya-compatible switches, sensors and appliances", mark: "✳" },
      { id: "GOOGLE_HOME", name: "Google Home", detail: "Google Home ecosystem integration, subject to supported APIs", mark: "G" },
      { id: "MATTER", name: "Matter", detail: "Interoperable Matter-compatible devices and bridges", mark: "◇" },
      { id: "CUSTOM_API", name: "Custom gateway", detail: "Connect a vendor gateway through an approved API", mark: "⌘" },
    ],
  },
  {
    type: "BUILDING_SYSTEM",
    label: "Building management systems",
    providers: [
      { id: "BACNET", name: "BACnet", detail: "HVAC, plant and commercial building controls", mark: "▦" },
      { id: "MODBUS", name: "Modbus", detail: "Meters, inverters, pumps and industrial controllers", mark: "ϟ" },
      { id: "KNX", name: "KNX", detail: "Building automation and wired control systems", mark: "⌁" },
    ],
  },
  {
    type: "AI_MODEL",
    label: "AI runtimes and models",
    providers: [
      { id: "OLLAMA", name: "Ollama / Llama", detail: "Run Llama and other supported models locally", mark: "◌" },
      { id: "LLAMA_CPP", name: "llama.cpp", detail: "Local inference for compatible quantized models", mark: "λ" },
      { id: "ANDROID_AI", name: "Android AI runtime", detail: "Connect supported on-device Android model services", mark: "▣" },
      { id: "OPENAI", name: "OpenAI", detail: "Cloud model endpoint for supported AI workflows", mark: "✳" },
      { id: "GEMINI", name: "Google Gemini", detail: "Google AI model services", mark: "✦" },
      { id: "CLAUDE", name: "Anthropic Claude", detail: "Cloud model endpoint for supported AI workflows", mark: "✺" },
      { id: "CUSTOM_OPENAI_COMPATIBLE", name: "OpenAI-compatible API", detail: "Connect compatible local or hosted model servers", mark: "⌘" },
    ],
  },
];

const deviceGroups = [
  { name: "Lighting", detail: "Switches, bulbs and lighting circuits", icon: "✳", types: ["LIGHT", "SMART_LIGHT", "SWITCH", "SMART_SWITCH", "SMART_SOCKET"] },
  { name: "Climate", detail: "Air conditioning, thermostats and ventilation", icon: "◌", types: ["SMART_THERMOSTAT", "TEMPERATURE_SENSOR"] },
  { name: "Security", detail: "Cameras, locks, access and motion sensors", icon: "⌑", types: ["SMART_LOCK", "CCTV", "CAMERA", "MOTION_SENSOR", "DOOR_SENSOR", "WINDOW_SENSOR", "ACCESS_CONTROL"] },
  { name: "Power", detail: "Meters, inverters, batteries and generators", icon: "ϟ", types: ["SMART_METER", "ELECTRICITY_METER", "SOLAR_INVERTER", "GENERATOR", "EV_CHARGER"] },
  { name: "Water", detail: "Water meters, pumps, leak and flow sensors", icon: "⌁", types: ["WATER_METER", "FLOOD_SENSOR"] },
  { name: "Environment", detail: "Air quality, humidity, smoke and fire sensors", icon: "◎", types: ["HUMIDITY_SENSOR", "SMOKE_SENSOR", "SMOKE_DETECTOR", "FIRE_SENSOR", "FIRE_ALARM"] },
];

function addressValue(value: AddressPart): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") return value.name ?? "";
  return "";
}
function statusTone(status: string) {
  const value = status.toUpperCase();
  if (value === "ONLINE" || value === "CONNECTED" || value === "ACTIVE") return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
  if (value === "PENDING_SETUP" || value === "PENDING" || value === "OFFLINE") return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300";
  return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
}
function readable(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function OwnerPropertyIoTPage() {
  const params = useParams<{ id: string }>();
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const propertyId = params.id;
  const [property, setProperty] = useState<PropertyRecord | null>(null);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState("Overview");
  const [showConnect, setShowConnect] = useState(false);
  const [integrationType, setIntegrationType] = useState("GATEWAY");
  const [selectedProvider, setSelectedProvider] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [endpoint, setEndpoint] = useState("");

  const loadWorkspace = useCallback(async () => {
    if (!isLoaded || !isSignedIn || !propertyId) return;
    setLoading(true);
    setError("");
    try {
      const [propertyResponse, workspaceResponse] = await Promise.all([
        apiFetch<PropertyResponse>(`/api/v1/properties/${encodeURIComponent(propertyId)}`, getToken),
        apiFetch<WorkspaceResponse>(`/api/v1/properties/${encodeURIComponent(propertyId)}/iot/integrations`, getToken),
      ]);
      setProperty(propertyResponse.data);
      setIntegrations(workspaceResponse.data.integrations ?? []);
      setDevices(workspaceResponse.data.devices ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load the IoT workspace.");
      try {
        const propertyResponse = await apiFetch<PropertyResponse>(`/api/v1/properties/${encodeURIComponent(propertyId)}`, getToken);
        setProperty(propertyResponse.data);
      } catch { setProperty(null); }
    } finally {
      setLoading(false);
    }
  }, [getToken, isLoaded, isSignedIn, propertyId]);

  useEffect(() => { void loadWorkspace(); }, [loadWorkspace]);

  const propertyName = property?.title || property?.name || "Your property";
  const address = [
    property?.address?.addressLine1,
    addressValue(property?.address?.city),
    addressValue(property?.address?.state),
  ].filter(Boolean).join(", ");
  const connectedCount = devices.filter((device) => device.status === "ONLINE").length;
  const gatewayCount = integrations.filter((item) => item.integrationType !== "AI_MODEL").length;
  const aiCount = integrations.filter((item) => item.integrationType === "AI_MODEL").length;
  const providerOptions = useMemo(
    () => providerGroups.find((group) => group.type === integrationType)?.providers ?? [],
    [integrationType],
  );

  function openConnect(type = "GATEWAY") {
    setIntegrationType(type);
    setSelectedProvider("");
    setDisplayName("");
    setEndpoint("");
    setNotice("");
    setShowConnect(true);
  }

  async function submitIntegration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProvider || !displayName.trim()) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await apiFetch<{ success: boolean; data: Integration; message: string }>(
        `/api/v1/properties/${encodeURIComponent(propertyId)}/iot/integrations`,
        getToken,
        {
          method: "POST",
          body: JSON.stringify({ provider: selectedProvider, integrationType, displayName: displayName.trim(), endpoint: endpoint.trim() || undefined }),
        },
      );
      setIntegrations((current) => [response.data, ...current]);
      setShowConnect(false);
      setNotice("Connection request saved. The provider still needs secure authorization and verification before devices can go live.");
      setActiveTab("Integrations");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this connection request.");
    } finally {
      setSaving(false);
    }
  }

  if (!isLoaded || !isSignedIn || loading) return <LoadingScreen />;

  return (
    <main className={`${darkMode ? "dark bg-[#090a0c] text-white" : "bg-[#f7f8fa] text-slate-950"} min-h-screen px-4 py-5 sm:px-6 lg:px-8`}>
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/dashboard/owner/properties" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-950 dark:text-slate-400 dark:hover:text-white">← Back to My Properties</Link>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs font-bold uppercase tracking-[0.15em] text-slate-400 sm:inline">Aviritech PropTech</span>
            <button onClick={() => setDarkMode((value) => !value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800" aria-label="Toggle dark mode">{darkMode ? "☀ Light mode" : "☾ Dark mode"}</button>
            <button onClick={() => void loadWorkspace()} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">↻ Refresh</button>
          </div>
        </div>

        <section className="mt-5 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#111317]">
          <div className="grid gap-6 px-6 py-7 sm:px-8 lg:grid-cols-[1fr_auto] lg:items-end lg:py-9">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400"><span className="h-2 w-2 rounded-full bg-[#f5c518]" /> Aviritech · Building technology</div>
              <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">IoT Control Centre</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">One workspace for your property gateways, building systems, connected devices and AI runtimes.</p>
              <div className="mt-5">
                <p className="text-lg font-bold">{propertyName}</p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{address || "Property address not available"}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => openConnect("GATEWAY")} className="rounded-xl bg-[#f5c518] px-5 py-3 text-sm font-black text-[#111318] shadow-sm transition hover:bg-yellow-300">＋ Connect system</button>
              <button onClick={() => openConnect("AI_MODEL")} className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800">＋ Add AI model</button>
            </div>
          </div>
          <div className="grid grid-cols-2 border-t border-slate-100 sm:grid-cols-4 dark:border-slate-800">
            {[
              ["Online devices", String(connectedCount), `${devices.length} registered`],
              ["Gateways & systems", String(gatewayCount), "Includes pending setup"],
              ["AI runtimes", String(aiCount), "Model connections registered"],
              ["Live telemetry", devices.length ? "Device data" : "Awaiting", devices.length ? "Device status available" : "No live readings yet"],
            ].map(([label, value, note]) => <div key={label} className="border-r border-slate-100 px-5 py-4 last:border-r-0 sm:px-7 dark:border-slate-800"><p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p><p className="mt-1 text-2xl font-black">{value}</p><p className="mt-1 text-[11px] text-slate-400">{note}</p></div>)}
          </div>
        </section>

        {error && <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</div>}
        {notice && <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div>}

        <nav className="mt-6 flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-[#111317]">
          {["Overview", "Integrations", "Devices", "AI Models", "Automation & Safety"].map((tab) => <button key={tab} onClick={() => setActiveTab(tab)} className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold transition ${activeTab === tab ? "bg-[#f5c518] text-slate-950" : "text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}>{tab}</button>)}
        </nav>

        {activeTab === "Overview" && <div className="mt-5 grid gap-5 lg:grid-cols-[1.35fr_0.85fr]">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#111317]">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Property infrastructure</p><h2 className="mt-2 text-xl font-black">Building systems</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Connect devices through gateways or existing building-management systems.</p></div><button onClick={() => openConnect("GATEWAY")} className="rounded-xl bg-[#f5c518] px-4 py-2.5 text-xs font-black text-slate-950">Connect gateway</button></div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">{deviceGroups.map((group) => { const count = devices.filter((device) => group.types.includes(device.type)).length; return <div key={group.name} className="flex items-start gap-3 rounded-2xl border border-slate-100 p-4 dark:border-slate-800"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-yellow-100 text-xl font-black text-slate-900">{group.icon}</span><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><p className="font-bold">{group.name}</p><span className="text-xs font-bold text-slate-400">{count} devices</span></div><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{group.detail}</p></div></div>; })}</div>
          </section>
          <aside className="space-y-5">
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-[#111317]"><p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Integration layer</p><h2 className="mt-2 text-xl font-black">Connect almost any building system</h2><p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">Use gateways and protocol adapters to bring supported hardware, operating systems and vendor platforms into one property workspace.</p><div className="mt-4 flex flex-wrap gap-2">{["MQTT", "Matter", "BACnet", "Modbus", "KNX", "REST APIs"].map((name) => <span key={name} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{name}</span>)}</div><button onClick={() => setActiveTab("Integrations")} className="mt-5 text-sm font-black text-slate-900 underline decoration-[#f5c518] decoration-2 underline-offset-4 dark:text-white">Explore integrations →</button></section>
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-[#111317]"><p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">AI layer</p><h2 className="mt-2 text-lg font-black">Bring your own AI</h2><p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">Register local Llama runtimes, Android-hosted model services or cloud AI providers. Models do not receive device control until explicitly authorized.</p><button onClick={() => openConnect("AI_MODEL")} className="mt-4 w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white hover:bg-slate-800 dark:bg-[#f5c518] dark:text-slate-950">Add AI runtime</button></section>
          </aside>
        </div>}

        {activeTab === "Integrations" && <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#111317]"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Provider connections</p><h2 className="mt-2 text-xl font-black">Your integrations</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Connection requests are property-scoped and remain pending until provider authorization and verification are complete.</p></div><button onClick={() => openConnect("GATEWAY")} className="rounded-xl bg-[#f5c518] px-4 py-3 text-sm font-black text-slate-950">＋ Add integration</button></div>
          {integrations.length === 0 ? <div className="mt-6 rounded-2xl border border-dashed border-slate-300 px-5 py-12 text-center dark:border-slate-700"><div className="text-3xl">⌘</div><h3 className="mt-3 font-black">No integrations registered</h3><p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">Choose a gateway, building protocol or AI runtime to start a property-specific setup request.</p><button onClick={() => openConnect("GATEWAY")} className="mt-4 rounded-xl bg-[#f5c518] px-5 py-3 text-sm font-black text-slate-950">Connect your first system</button></div> : <div className="mt-5 grid gap-3 md:grid-cols-2">{integrations.map((item) => <article key={item.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"><div className="flex items-start justify-between gap-3"><div><p className="font-black">{item.displayName}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{readable(item.provider)} · {readable(item.integrationType)}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${statusTone(item.status)}`}>{readable(item.status)}</span></div>{item.endpoint && <p className="mt-3 break-all text-xs text-slate-500 dark:text-slate-400">{item.endpoint}</p>}<p className="mt-3 text-xs text-slate-400">Added {new Date(item.createdAt).toLocaleDateString()}</p></article>)}</div>}
        </section>}

        {activeTab === "Devices" && <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#111317]"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Hardware inventory</p><h2 className="mt-2 text-xl font-black">Registered devices</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Device records already associated with this property.</p></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{devices.length} devices</span></div>{devices.length === 0 ? <div className="mt-6 rounded-2xl border border-dashed border-slate-300 px-5 py-12 text-center dark:border-slate-700"><h3 className="font-black">No devices discovered yet</h3><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Register a gateway first. Device discovery will be enabled when its connector is implemented and verified.</p></div> : <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="text-xs uppercase tracking-wide text-slate-400"><tr><th className="pb-3">Device</th><th className="pb-3">Category</th><th className="pb-3">Manufacturer</th><th className="pb-3">Status</th><th className="pb-3">Last seen</th></tr></thead><tbody>{devices.map((device) => <tr key={device.id} className="border-t border-slate-100 dark:border-slate-800"><td className="py-3"><p className="font-bold">{device.name}</p><p className="text-xs text-slate-400">{device.serialNumber}</p></td><td className="py-3">{readable(device.type)}</td><td className="py-3">{device.manufacturer || "—"}</td><td className="py-3"><span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${statusTone(device.status)}`}>{readable(device.status)}</span></td><td className="py-3 text-xs text-slate-500">{device.lastSeen ? new Date(device.lastSeen).toLocaleString() : "Not reported"}</td></tr>)}</tbody></table></div>}</section>}

        {activeTab === "AI Models" && <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#111317]"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Model connectivity</p><h2 className="mt-2 text-xl font-black">AI runtimes for this building</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Use local, on-device or cloud models as reasoning services for approved building workflows.</p></div><button onClick={() => openConnect("AI_MODEL")} className="rounded-xl bg-[#f5c518] px-4 py-3 text-sm font-black text-slate-950">＋ Add model</button></div><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{providerGroups.find((group) => group.type === "AI_MODEL")?.providers.map((provider) => <div key={provider.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-yellow-100 text-lg font-black text-slate-950">{provider.mark}</div><h3 className="mt-3 font-black">{provider.name}</h3><p className="mt-1 min-h-10 text-xs leading-5 text-slate-500 dark:text-slate-400">{provider.detail}</p><button onClick={() => { setIntegrationType("AI_MODEL"); setSelectedProvider(provider.id); setDisplayName(provider.name); setEndpoint(""); setShowConnect(true); }} className="mt-3 text-xs font-black text-slate-900 underline decoration-[#f5c518] decoration-2 underline-offset-4 dark:text-white">Configure model →</button></div>)}</div><div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">AI model registration does not grant device permissions. Any model-driven action must pass through owner-approved tools, device scopes, operating limits, audit logging and manual override.</div></section>}

        {activeTab === "Automation & Safety" && <section className="mt-5 grid gap-5 lg:grid-cols-2"><div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#111317]"><p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Automation</p><h2 className="mt-2 text-xl font-black">Rules and routines</h2><p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">Automation authoring will be enabled after supported devices report verified capabilities and control permissions.</p><span className="mt-5 inline-flex rounded-full bg-amber-100 px-3 py-1.5 text-xs font-black text-amber-800 dark:bg-amber-950 dark:text-amber-300">Awaiting verified devices</span></div><div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#111317]"><p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Safety governance</p><h2 className="mt-2 text-xl font-black">Owner control always comes first</h2><ul className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300">{["Explicit owner authorization for every control scope","Operating limits and safety interlocks","Command history and audit trail","Manual override and emergency stop","Fail-safe behaviour when a gateway or network disconnects"].map((item) => <li key={item} className="flex gap-2"><span className="font-black text-[#c49b00]">✓</span>{item}</li>)}</ul></div></section>}

        <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#111317]"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Separate subscription</p><h2 className="mt-2 text-lg font-black">Aviritech Energy Intelligence</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500 dark:text-slate-400">Energy Intelligence remains an optional, separately subscribed Aviritech service. This PropTech workspace manages property connectivity and approved device integrations independently.</p></div><span className="rounded-full bg-yellow-100 px-3 py-1.5 text-[10px] font-black uppercase text-slate-800">Optional add-on</span></div></section>
        <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-[#111317]"><span>Property reference: <strong className="break-all font-mono text-slate-600 dark:text-slate-300">{propertyId}</strong></span><span>Device controls remain locked until gateway and device verification.</span></div>
      </div>

      {showConnect && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="connect-title"><div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-7 dark:bg-[#15171b]"><div className="flex items-start justify-between gap-3"><div><p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Property connection wizard</p><h2 id="connect-title" className="mt-2 text-2xl font-black">Connect a system</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Choose the platform or runtime you want to register.</p></div><button onClick={() => setShowConnect(false)} className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-200" aria-label="Close">✕</button></div>
        <div className="mt-5 flex flex-wrap gap-2">{[{id:"GATEWAY",label:"Smart gateways"},{id:"BUILDING_SYSTEM",label:"Building systems"},{id:"AI_MODEL",label:"AI models"}].map((item) => <button key={item.id} onClick={() => { setIntegrationType(item.id); setSelectedProvider(""); setDisplayName(""); }} className={`rounded-xl px-3 py-2 text-xs font-black ${integrationType === item.id ? "bg-[#f5c518] text-slate-950" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{item.label}</button>)}</div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">{providerOptions.map((provider) => <button type="button" key={provider.id} onClick={() => { setSelectedProvider(provider.id); setDisplayName(provider.name); }} className={`flex items-start gap-3 rounded-2xl border p-3 text-left transition ${selectedProvider === provider.id ? "border-[#d5aa00] bg-yellow-50 dark:bg-yellow-950/20" : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-500"}`}><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-yellow-100 font-black text-slate-950">{provider.mark}</span><span><span className="block text-sm font-black">{provider.name}</span><span className="mt-1 block text-xs leading-5 text-slate-500 dark:text-slate-400">{provider.detail}</span></span></button>)}</div>
        {selectedProvider && <form onSubmit={submitIntegration} className="mt-5 rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><p className="text-sm font-black">Connection details</p><label className="mt-3 block text-xs font-bold text-slate-600 dark:text-slate-300">Connection name</label><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={100} required className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-yellow-500 dark:border-slate-700 dark:bg-slate-900" placeholder="e.g. Main building gateway" /><label className="mt-3 block text-xs font-bold text-slate-600 dark:text-slate-300">Gateway or model endpoint <span className="font-normal text-slate-400">(optional)</span></label><input value={endpoint} onChange={(event) => setEndpoint(event.target.value)} type="url" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-yellow-500 dark:border-slate-700 dark:bg-slate-900" placeholder="https:// or mqtts:// endpoint" /><p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Do not enter passwords, API keys or private tokens here. This step registers the requested integration only; secure provider authorization, connector health checks and device discovery must be completed before it becomes active.</p><button disabled={saving || !displayName.trim()} className="mt-4 w-full rounded-xl bg-[#f5c518] px-4 py-3 text-sm font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-60">{saving ? "Saving request…" : "Save connection request"}</button></form>}
        </div></div>}
    </main>
  );
}
