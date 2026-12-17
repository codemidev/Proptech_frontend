"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";
import { Bug, CheckCircle2, ClipboardList, Flag, Loader2, Plus, RefreshCw, Rocket, ShieldCheck, ToggleLeft, ToggleRight } from "lucide-react";

type Report = {
  id: string; category: string; severity: string; title: string; description: string;
  pageUrl?: string | null; appVersion?: string | null; browser?: string | null; device?: string | null;
  status: string; adminNote?: string | null; createdAt: string;
  firstName?: string | null; lastName?: string | null; email?: string | null;
};
type WorkItem = {
  id: string; type: string; title: string; description: string; priority: string;
  status: string; targetLaunchAt?: string | null; createdAt: string;
  firstName?: string | null; lastName?: string | null; email?: string | null;
};
type CentreResponse<T> = { success: boolean; data: T };
type Counts = { total?: number; open?: number; in_progress?: number; resolved?: number };

const endpoint = "/api/v1/admin/quality-centre";

export default function AdminQualityCentrePage() {
  const { getToken } = useAuth();
  const [enabled, setEnabled] = useState(true);
  const [reports, setReports] = useState<Report[]>([]);
  const [counts, setCounts] = useState<Counts>({});
  const [workItems, setWorkItems] = useState<WorkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingMode, setSavingMode] = useState(false);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [showComposer, setShowComposer] = useState(false);
  const [form, setForm] = useState({ type: "FEATURE", title: "", description: "", priority: "MEDIUM", targetLaunchAt: "" });

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [mode, reportData, workData] = await Promise.all([
        apiFetch<CentreResponse<{ enabled: boolean }>>(`${endpoint}/testing-mode`, getToken),
        apiFetch<CentreResponse<{ reports: Report[]; counts: Counts }>>(`${endpoint}/reports`, getToken),
        apiFetch<CentreResponse<WorkItem[]>>(`${endpoint}/work-items`, getToken),
      ]);
      setEnabled(mode.data.enabled);
      setReports(reportData.data.reports ?? []);
      setCounts(reportData.data.counts ?? {});
      setWorkItems(Array.isArray(workData.data) ? workData.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load the Quality & Testing Centre.");
    } finally { setLoading(false); }
  }, [getToken]);

  useEffect(() => { void load(); }, [load]);

  async function changeMode(next: boolean) {
    setSavingMode(true); setError(""); setNotice("");
    try {
      const result = await apiFetch<CentreResponse<{ enabled: boolean }>>(`${endpoint}/testing-mode`, getToken, {
        method: "PATCH", body: JSON.stringify({ enabled: next }),
      });
      setEnabled(result.data.enabled);
      setNotice(next ? "Testing mode enabled. The floating tester button is now available across the app." : "Testing mode disabled. The floating tester button is now hidden across the app.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update testing mode."); }
    finally { setSavingMode(false); }
  }

  async function updateReport(report: Report, status: string) {
    setSavingId(report.id); setError(""); setNotice("");
    try {
      await apiFetch(`${endpoint}/reports/${encodeURIComponent(report.id)}`, getToken, {
        method: "PATCH", body: JSON.stringify({ status, adminNote: report.adminNote ?? "" }),
      });
      setReports(current => current.map(item => item.id === report.id ? { ...item, status } : item));
      setCounts(current => ({ ...current }));
      setNotice("Tester report updated.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update report."); }
    finally { setSavingId(""); }
  }

  async function saveNote(report: Report, note: string) {
    setSavingId(report.id); setError(""); setNotice("");
    try {
      await apiFetch(`${endpoint}/reports/${encodeURIComponent(report.id)}`, getToken, {
        method: "PATCH", body: JSON.stringify({ status: report.status, adminNote: note }),
      });
      setReports(current => current.map(item => item.id === report.id ? { ...item, adminNote: note } : item));
      setNotice("Admin note saved.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save admin note."); }
    finally { setSavingId(""); }
  }

  async function createWorkItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSavingId("new-work"); setError(""); setNotice("");
    try {
      await apiFetch(`${endpoint}/work-items`, getToken, {
        method: "POST",
        body: JSON.stringify({ ...form, targetLaunchAt: form.targetLaunchAt || null }),
      });
      setForm({ type: "FEATURE", title: "", description: "", priority: "MEDIUM", targetLaunchAt: "" });
      setShowComposer(false);
      await load();
      setNotice("Work request added to the product plan. It has not been executed or deployed.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create work request."); }
    finally { setSavingId(""); }
  }

  async function approveWorkItem(item: WorkItem) {
    setSavingId(item.id); setError(""); setNotice("");
    try {
      await apiFetch(`${endpoint}/work-items/${encodeURIComponent(item.id)}/approve`, getToken, { method: "POST" });
      await load();
      setNotice("Approved for controlled workflow planning. No code changes or deployment were executed.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not approve work request."); }
    finally { setSavingId(""); }
  }

  const visibleReports = reports.filter(report => filter === "ALL" || report.status === filter);
  const card = "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm";

  return (
    <main className="min-h-screen bg-[#f7f7f5] px-4 py-6 text-gray-950 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1500px]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-700">Administration / System</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight">Quality & Testing Centre</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">Control app testing, review tester feedback, and manage the product improvement and launch plan.</p>
          </div>
          <button onClick={() => void load()} disabled={loading} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"><RefreshCw size={15} className={loading ? "animate-spin" : ""}/> Refresh</button>
        </div>

        {error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {notice && <div role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{notice}</div>}

        <section className="mt-7 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className={`${card} flex flex-col justify-between gap-5 sm:flex-row sm:items-center`}>
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-yellow-100 text-yellow-800"><Bug size={23}/></div>
              <div>
                <h2 className="font-bold">Platform testing mode</h2>
                <p className="mt-1 max-w-xl text-sm leading-6 text-gray-500">When enabled, the floating tester feedback button appears across tenant, agent, owner, vendor and admin experiences. Turn it off to hide the button platform-wide.</p>
                <p className="mt-2 text-xs font-semibold text-gray-500">Current status: <span className={enabled ? "text-green-700" : "text-gray-600"}>{enabled ? "Enabled" : "Disabled"}</span></p>
              </div>
            </div>
            <button onClick={() => void changeMode(!enabled)} disabled={savingMode || loading} aria-pressed={enabled} className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition disabled:opacity-50 ${enabled ? "bg-green-100 text-green-800 hover:bg-green-200" : "bg-gray-900 text-white hover:bg-gray-700"}`}>
              {savingMode ? <Loader2 size={17} className="animate-spin"/> : enabled ? <ToggleRight size={20}/> : <ToggleLeft size={20}/>}
              {savingMode ? "Saving..." : enabled ? "Testing mode ON" : "Testing mode OFF"}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Metric label="Total reports" value={counts.total ?? reports.length} icon={<ClipboardList size={17}/>} />
            <Metric label="Open" value={counts.open ?? 0} icon={<Flag size={17}/>} />
            <Metric label="In progress" value={counts.in_progress ?? 0} icon={<Loader2 size={17}/>} />
            <Metric label="Resolved" value={counts.resolved ?? 0} icon={<CheckCircle2 size={17}/>} />
          </div>
        </section>

        <section className={`${card} mt-7`}>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div><h2 className="text-lg font-black">Tester reports</h2><p className="mt-1 text-sm text-gray-500">Feedback submitted from the floating app button.</p></div>
            <select value={filter} onChange={e => setFilter(e.target.value)} className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm font-semibold">
              <option value="ALL">All statuses</option><option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="RESOLVED">Resolved</option><option value="WONT_FIX">Won't fix</option>
            </select>
          </div>
          {loading ? <LoadingRows/> : visibleReports.length === 0 ? <EmptyState title="No tester reports yet" description="Submitted feedback will appear here for administrators to review and track."/> : (
            <div className="mt-5 space-y-4">
              {visibleReports.map(report => <article key={report.id} className="rounded-xl border border-gray-100 bg-gray-50/70 p-4 sm:p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-yellow-100 px-2.5 py-1 text-[10px] font-bold uppercase text-yellow-900">{report.category}</span><Severity value={report.severity}/><span className="text-xs text-gray-400">{new Date(report.createdAt).toLocaleString()}</span></div>
                    <h3 className="mt-2 font-bold">{report.title}</h3>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-gray-600">{report.description}</p>
                    <p className="mt-2 text-xs text-gray-500">Submitted by {[`${report.firstName ?? ""} ${report.lastName ?? ""}`.trim(), report.email].filter(Boolean).join(" · ") || "Platform user"}</p>
                    {report.pageUrl && <a href={report.pageUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block break-all text-xs font-semibold text-blue-700 underline">Open reported page</a>}
                    <details className="mt-3 text-xs text-gray-500"><summary className="cursor-pointer font-semibold">Device and browser details</summary><p className="mt-2 break-all">App: {report.appVersion || "—"} · Device: {report.device || "—"} · Browser: {report.browser || "—"}</p></details>
                  </div>
                  <div className="flex shrink-0 flex-col gap-2 sm:w-40">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Report status</label>
                    <select value={report.status} disabled={savingId === report.id} onChange={e => void updateReport(report, e.target.value)} className="h-10 rounded-lg border border-gray-200 bg-white px-2 text-xs font-semibold">
                      <option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="RESOLVED">Resolved</option><option value="WONT_FIX">Won't fix</option>
                    </select>
                  </div>
                </div>
                <AdminNote initial={report.adminNote ?? ""} disabled={savingId === report.id} onSave={note => void saveNote(report, note)}/>
              </article>)}
            </div>
          )}
        </section>

        <section className={`${card} mt-7`}>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div><h2 className="text-lg font-black">Product improvements & launch plan</h2><p className="mt-1 text-sm text-gray-500">Record upgrades, refactors, features, marketing and scheduled launches.</p></div>
            <button onClick={() => setShowComposer(value => !value)} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-yellow-400 px-4 text-sm font-bold text-black hover:bg-yellow-300"><Plus size={16}/> {showComposer ? "Close form" : "Add work request"}</button>
          </div>
          {showComposer && <form onSubmit={createWorkItem} className="mt-5 grid gap-3 rounded-xl border border-yellow-200 bg-yellow-50/60 p-4 md:grid-cols-2">
            <label className="text-xs font-bold text-gray-600">Work type<select required value={form.type} onChange={e => setForm({...form,type:e.target.value})} className="mt-1 h-11 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm"><option value="FEATURE">Feature</option><option value="UPDATE">Update</option><option value="UPGRADE">Upgrade</option><option value="REFACTOR">Refactor</option><option value="LAUNCH">Launch</option><option value="MARKETING">Marketing</option></select></label>
            <label className="text-xs font-bold text-gray-600">Priority<select value={form.priority} onChange={e => setForm({...form,priority:e.target.value})} className="mt-1 h-11 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm"><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select></label>
            <label className="text-xs font-bold text-gray-600 md:col-span-2">Title<input required maxLength={180} value={form.title} onChange={e => setForm({...form,title:e.target.value})} className="mt-1 h-11 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm" placeholder="e.g. Improve tenant onboarding"/></label>
            <label className="text-xs font-bold text-gray-600 md:col-span-2">Description<textarea required maxLength={10000} rows={4} value={form.description} onChange={e => setForm({...form,description:e.target.value})} className="mt-1 w-full rounded-lg border border-gray-200 bg-white p-3 text-sm" placeholder="Describe the requested change, expected outcome and acceptance criteria."/></label>
            <label className="text-xs font-bold text-gray-600">Target launch date (optional)<input type="date" value={form.targetLaunchAt} onChange={e => setForm({...form,targetLaunchAt:e.target.value})} className="mt-1 h-11 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm"/></label>
            <div className="flex items-end"><button disabled={savingId === "new-work"} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 text-sm font-bold text-white disabled:opacity-50">{savingId === "new-work" ? <Loader2 size={16} className="animate-spin"/> : <Plus size={16}/>} Save work request</button></div>
            <p className="text-xs leading-5 text-gray-500 md:col-span-2">Saving records the request only. Approval authorizes planning; it does not automatically modify code, publish changes or deploy to production.</p>
          </form>}
          {loading ? <LoadingRows/> : workItems.length === 0 ? <EmptyState title="No work requests yet" description="Use Add work request to create the product improvement and launch backlog."/> : (
            <div className="mt-5 divide-y divide-gray-100">
              {workItems.map(item => <div key={item.id} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-bold text-gray-700">{item.type}</span><span className="text-[10px] font-bold uppercase text-gray-400">{item.priority}</span><span className="text-[10px] font-bold uppercase text-blue-700">{item.status}</span></div><h3 className="mt-2 font-bold">{item.title}</h3><p className="mt-1 whitespace-pre-wrap text-sm text-gray-500">{item.description}</p><p className="mt-2 text-xs text-gray-400">Target: {item.targetLaunchAt ? new Date(item.targetLaunchAt).toLocaleDateString() : "Not scheduled"} · Added {new Date(item.createdAt).toLocaleDateString()}</p></div>
                {item.status === "PROPOSED" && <button onClick={() => void approveWorkItem(item)} disabled={savingId === item.id} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 text-xs font-bold text-white disabled:opacity-50">{savingId === item.id ? <Loader2 size={14} className="animate-spin"/> : <ShieldCheck size={14}/>} Approve for planning</button>}
              </div>)}
            </div>
          )}
        </section>
        <p className="mt-6 flex items-center gap-2 text-xs text-gray-400"><Rocket size={14}/> Work approvals are tracked; execution and production deployment remain separate controlled steps.</p>
      </div>
    </main>
  );
}

function Metric({label,value,icon}:{label:string;value:number;icon:React.ReactNode}) {
  return <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between text-gray-400">{icon}<span className="text-[10px] font-bold uppercase tracking-wider">{label}</span></div><p className="mt-3 text-2xl font-black tabular-nums">{value}</p></div>;
}
function Severity({value}:{value:string}) {
  const style = value === "CRITICAL" ? "bg-red-100 text-red-700" : value === "HIGH" ? "bg-orange-100 text-orange-700" : "bg-gray-100 text-gray-600";
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${style}`}>{value}</span>;
}
function EmptyState({title,description}:{title:string;description:string}) {
  return <div className="py-12 text-center"><ClipboardList className="mx-auto text-gray-300" size={30}/><h3 className="mt-3 text-sm font-bold">{title}</h3><p className="mx-auto mt-1 max-w-md text-sm text-gray-500">{description}</p></div>;
}
function LoadingRows() {
  return <div className="mt-5 space-y-3">{[1,2,3].map(i=><div key={i} className="h-24 animate-pulse rounded-xl bg-gray-100"/>)}</div>;
}
function AdminNote({initial,disabled,onSave}:{initial:string;disabled:boolean;onSave:(note:string)=>void}) {
  const [note,setNote] = useState(initial);
  useEffect(()=>setNote(initial),[initial]);
  return <div className="mt-4 flex flex-col gap-2 sm:flex-row"><input value={note} onChange={e=>setNote(e.target.value)} maxLength={4000} placeholder="Internal admin note (optional)" className="h-10 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 text-xs"/><button type="button" disabled={disabled} onClick={()=>onSave(note)} className="h-10 rounded-lg border border-gray-200 bg-white px-4 text-xs font-bold hover:bg-gray-100 disabled:opacity-50">Save note</button></div>;
}
