"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";

type LeadType = "PROPERTY_OWNER" | "WAREHOUSE" | "DISPATCH" | "LOGISTICS" | "SERVICE_PROVIDER" | "OTHER";
type LeadStatus = "NEW" | "CONTACTED" | "QUALIFIED" | "CONVERTED" | "LOST";
type Lead = {
  id: string; businessName: string; type: LeadType; status: LeadStatus;
  contactName?: string | null; email?: string | null; phone?: string | null;
  website?: string | null; address?: string | null; city?: string | null;
  state?: string | null; notes?: string | null; aiOutreachDraft?: string | null;
  nextFollowUpAt?: string | null; createdAt: string;
};
type Prospect = { placeId: string | null; businessName: string; address: string | null; website: string | null; phone: string | null; mapsUrl: string | null; alreadySaved: boolean };
type ApiResult<T> = { success: boolean; data: T; message?: string };
const types: { value: LeadType; label: string }[] = [
  { value: "PROPERTY_OWNER", label: "Property owner / manager" },
  { value: "WAREHOUSE", label: "Warehouse / storage" },
  { value: "DISPATCH", label: "Dispatch / courier" },
  { value: "LOGISTICS", label: "Logistics company" },
  { value: "SERVICE_PROVIDER", label: "Property services" },
  { value: "OTHER", label: "Other business" },
];
const statuses: LeadStatus[] = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"];
const statusLabel = (value: string) => value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function AgentLeadsPage() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [discoveryError, setDiscoveryError] = useState("");
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [city, setCity] = useState("Lagos");
  const [state, setState] = useState("Lagos State");
  const [type, setType] = useState<LeadType>("WAREHOUSE");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyLead, setBusyLead] = useState<string | null>(null);
  const [form, setForm] = useState({ businessName: "", type: "WAREHOUSE" as LeadType, contactName: "", email: "", phone: "", website: "", address: "", city: "", state: "", notes: "" });

  const loadLeads = useCallback(async () => {
    if (!isLoaded || !isSignedIn) return;
    setLoading(true); setError("");
    try {
      const response = await apiFetch<ApiResult<Lead[]>>("/api/v1/agents/me/leads", getToken);
      setLeads(response.data ?? []);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to load leads."); }
    finally { setLoading(false); }
  }, [getToken, isLoaded, isSignedIn]);

  useEffect(() => { void loadLeads(); }, [loadLeads]);

  async function createLead(input: typeof form & { source?: string }) {
    setSaving(true); setError(""); setNotice("");
    try {
      await apiFetch<ApiResult<Lead>>("/api/v1/agents/me/leads", getToken, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      setForm({ businessName: "", type: "WAREHOUSE", contactName: "", email: "", phone: "", website: "", address: "", city: "", state: "", notes: "" });
      setNotice("Lead saved to your pipeline.");
      setProspects((current) => current.map((p) => p.businessName === input.businessName ? { ...p, alreadySaved: true } : p));
      await loadLeads();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save lead."); }
    finally { setSaving(false); }
  }

  async function discover() {
    setDiscovering(true); setDiscoveryError(""); setProspects([]);
    try {
      const params = new URLSearchParams({ type, city, state });
      const response = await apiFetch<ApiResult<{ query: string; suggestions: Prospect[] }>>(`/api/v1/agents/me/leads/discover?${params.toString()}`, getToken);
      setProspects(response.data.suggestions ?? []);
      if (!response.data.suggestions?.length) setDiscoveryError("No matching businesses were returned. Try another nearby area or category.");
    } catch (err) { setDiscoveryError(err instanceof Error ? err.message : "Prospect discovery is unavailable."); }
    finally { setDiscovering(false); }
  }

  async function updateStatus(id: string, status: LeadStatus) {
    setBusyLead(id); setError("");
    try {
      await apiFetch<ApiResult<Lead>>(`/api/v1/agents/me/leads/${id}`, getToken, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      await loadLeads();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to update lead."); }
    finally { setBusyLead(null); }
  }

  async function generateOutreach(lead: Lead) {
    setBusyLead(lead.id); setError("");
    try {
      const response = await apiFetch<ApiResult<{ draft: string }>>(`/api/v1/agents/me/leads/${lead.id}/ai-outreach`, getToken, { method: "POST" });
      setDrafts((current) => ({ ...current, [lead.id]: response.data.draft }));
    } catch (err) { setError(err instanceof Error ? err.message : "Write follow-up message is not available."); }
    finally { setBusyLead(null); }
  }

  const filtered = leads.filter((lead) => {
    const matchesStatus = filter === "ALL" || lead.status === filter;
    const query = search.toLowerCase();
    return matchesStatus && (!query || [lead.businessName, lead.contactName, lead.email, lead.city, lead.state].some((v) => (v ?? "").toLowerCase().includes(query)));
  });
  const count = (status: LeadStatus) => leads.filter((lead) => lead.status === status).length;

  if (!isLoaded) return <main className="min-h-screen bg-slate-50 p-6 text-slate-600">Loading agent workspace…</main>;
  if (!isSignedIn) return <main className="min-h-screen bg-slate-50 p-6">Please sign in to access agent leads.</main>;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/dashboard/agent" className="text-sm font-semibold text-slate-500 hover:text-slate-900">← Agent dashboard</Link>
            <h1 className="mt-2 text-2xl font-black tracking-tight">Find new customers and partners</h1>
            <p className="mt-1 text-sm text-slate-500">Find nearby businesses, keep track of conversations and follow up with people who may work with Aviritech.</p>
          </div>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">AVIRITECH AGENT NETWORK</span>
        </div>

        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[["Total leads", leads.length], ["New", count("NEW")], ["Contacted", count("CONTACTED")], ["Qualified", count("QUALIFIED")], ["Converted", count("CONVERTED")]].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-2 text-2xl font-black tabular-nums">{value}</p></div>
          ))}
        </section>

        <section className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold">Find businesses nearby</h2><p className="mt-1 text-sm text-slate-500">Choose the type of business and area you want to search. Check each result before adding it to your list.</p></div><span className="rounded-lg bg-slate-900 px-2 py-1 text-[10px] font-bold text-white">BUSINESS SEARCH</span></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-600">Type of business<select value={type} onChange={(e) => setType(e.target.value as LeadType)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm">{types.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <label className="text-xs font-semibold text-slate-600">Town or area<input value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="Port Harcourt" /></label>
              <label className="text-xs font-semibold text-slate-600 sm:col-span-2">State<input value={state} onChange={(e) => setState(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="Rivers State" /></label>
            </div>
            <button onClick={discover} disabled={discovering || city.trim().length < 2} className="mt-4 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50">{discovering ? "Searching prospects…" : "Find businesses"}</button>
            {discoveryError && <p role="alert" className="mt-3 text-sm text-amber-800">{discoveryError}</p>}
            <p className="mt-2 text-xs text-slate-500">Powered by OpenStreetMap and public community mapping data. Results depend on what has been mapped; some businesses may not have phone numbers or websites listed.</p>
            {prospects.length > 0 && <div className="mt-4 space-y-3">{prospects.map((prospect) => <div key={prospect.placeId ?? prospect.businessName} className="rounded-xl border border-slate-200 p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold">{prospect.businessName}</p><p className="mt-1 text-xs text-slate-500">{prospect.address ?? "Address not provided"}</p>{prospect.phone && <p className="mt-1 text-xs text-slate-600">{prospect.phone}</p>}{prospect.website && <a className="mt-1 inline-block text-xs font-semibold text-blue-700 underline" href={prospect.website} target="_blank" rel="noreferrer">Website</a>}</div><button disabled={prospect.alreadySaved || saving} onClick={() => void createLead({ businessName: prospect.businessName, type, contactName: "", email: "", phone: prospect.phone ?? "", website: prospect.website ?? "", address: prospect.address ?? "", city, state, notes: prospect.mapsUrl ? `OpenStreetMap: ${prospect.mapsUrl}` : "", source: "AI_DISCOVERY" })} className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 disabled:opacity-50">{prospect.alreadySaved ? "Already in your list" : "Save business"}</button></div></div>)}</div>}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Add a business or contact</h2>
            <p className="mt-1 text-sm text-slate-500">Add someone you met, or a business someone recommended.</p>
            <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); void createLead(form); }}>
              <label className="block text-xs font-semibold text-slate-600">Business name<input required minLength={2} value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
              <label className="block text-xs font-semibold text-slate-600">Type of business<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as LeadType })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm">{types.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Contact name<input value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-semibold text-slate-600">Phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label></div>
              <label className="block text-xs font-semibold text-slate-600">Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
              <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">City<input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-semibold text-slate-600">State<input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label></div>
              <label className="block text-xs font-semibold text-slate-600">Notes<textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
              <button disabled={saving || form.businessName.trim().length < 2} className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700 disabled:opacity-50">{saving ? "Saving…" : "Save lead"}</button>
            </form>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Businesses and people to follow up</h2><p className="mt-1 text-sm text-slate-500">Only you and authorized Aviritech staff can see these contacts.</p></div><button onClick={() => void loadLeads()} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold">Refresh</button></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_200px]"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by business, name or area" className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /><select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"><option value="ALL">All stages</option>{statuses.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select></div>
          {loading ? <p className="py-10 text-center text-sm text-slate-500">Loading your leads…</p> : filtered.length === 0 ? <p className="py-10 text-center text-sm text-slate-500">You have not added anyone yet. Search for a business or add a contact above.</p> : <div className="mt-4 grid gap-3 md:grid-cols-2">{filtered.map((lead) => <article key={lead.id} className="rounded-xl border border-slate-200 p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{lead.businessName}</h3><p className="mt-1 text-xs text-slate-500">{statusLabel(lead.type)} · {[lead.city, lead.state].filter(Boolean).join(", ") || "Location not set"}</p></div><span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-900">{statusLabel(lead.status)}</span></div>{lead.contactName && <p className="mt-3 text-sm">{lead.contactName}</p>}{lead.phone && <p className="mt-1 text-xs text-slate-600">{lead.phone}</p>}{lead.email && <p className="mt-1 text-xs text-slate-600">{lead.email}</p>}{lead.notes && <p className="mt-3 whitespace-pre-wrap text-xs text-slate-500">{lead.notes}</p>}<div className="mt-4 flex flex-wrap gap-2"><select aria-label={`Update status for ${lead.businessName}`} value={lead.status} disabled={busyLead === lead.id} onChange={(e) => void updateStatus(lead.id, e.target.value as LeadStatus)} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-2 text-xs">{statuses.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select><button onClick={() => void generateOutreach(lead)} disabled={busyLead === lead.id} className="rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-50">{busyLead === lead.id ? "Working…" : "Write follow-up message"}</button></div>{(drafts[lead.id] || lead.aiOutreachDraft) && <div className="mt-3 rounded-lg bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Write follow-up message draft</p><p className="mt-2 whitespace-pre-wrap text-sm">{drafts[lead.id] || lead.aiOutreachDraft}</p><button onClick={() => navigator.clipboard?.writeText(drafts[lead.id] || lead.aiOutreachDraft || "")} className="mt-2 text-xs font-bold text-blue-700 underline">Copy message</button></div>}</article>)}</div>}
        </section>
      </div>
    </main>
  );
}
