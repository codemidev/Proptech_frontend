"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";

type Vendor = {
  id: string; businessName: string; type: string; status: string; email?: string | null;
  phone?: string | null; address?: string | null; kycStatus: string; kycSubmittedAt?: string | null;
  kycNinLast4?: string | null; kycNinVerificationMethod?: string | null;
  kycNinVerificationOutcome?: string | null; kycNinVerificationNotes?: string | null;
  user?: { firstName?: string | null; lastName?: string | null; email?: string | null; phoneNumber?: string | null } | null;
  kycDocuments: { id: string; documentType: string; originalName: string; createdAt: string }[];
};
type Envelope<T> = { success: boolean; data: T; message?: string };

export default function AdminVendorVerificationPage() {
  const { getToken } = useAuth();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [nin, setNin] = useState("");
  const [verification, setVerification] = useState({ method: "", outcome: "", reference: "", notes: "" });
  const [reason, setReason] = useState("");
  const selected = vendors.find(v => v.id === selectedId) || vendors[0] || null;

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await apiFetch<Envelope<Vendor[]>>("/api/v1/vendor-kyc/admin/queue", getToken);
      setVendors(result.data);
      setSelectedId(current => result.data.some(v => v.id === current) ? current : result.data[0]?.id || "");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load vendor verification queue."); }
    finally { setLoading(false); }
  }, [getToken]);
  useEffect(() => { void load(); }, [load]);

  async function action(path: string, body?: unknown) {
    if (!selected) return;
    setBusy(path); setError("");
    try {
      const result = await apiFetch<Envelope<any>>(path, getToken, { method: "POST", ...(body ? { body: JSON.stringify(body) } : {}) });
      if (result.data?.verificationKey) window.alert("Vendor verified. New Vendor ID: " + result.data.verificationKey);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "The verification action failed."); }
    finally { setBusy(""); }
  }

  async function openDocument(documentId: string) {
    if (!selected) return;
    setBusy(documentId); setError("");
    try {
      const result = await apiFetch<Envelope<{url:string}>>(`/api/v1/vendor-kyc/admin/${selected.id}/documents/${documentId}`, getToken);
      window.open(result.data.url, "_blank", "noopener,noreferrer");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to open this document."); }
    finally { setBusy(""); }
  }

  async function revealNin() {
    if (!selected) return;
    setBusy("nin"); setError("");
    try {
      const result = await apiFetch<Envelope<{nin:string}>>(`/api/v1/vendor-kyc/admin/${selected.id}/nin`, getToken);
      setNin(result.data.nin);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to reveal the submitted NIN."); }
    finally { setBusy(""); }
  }

  async function recordNin() {
    if (!selected) return;
    if (!verification.notes.trim()) { setError("Record the identity match result before saving."); return; }
    setBusy("nin-check"); setError("");
    try {
      await apiFetch(`/api/v1/vendor-kyc/admin/${selected.id}/nin-verification`, getToken, { method: "POST", body: JSON.stringify(verification) });
      setNin(""); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save the identity-check result."); }
    finally { setBusy(""); }
  }

  return <main className="min-h-screen bg-[#f7f7f5] p-4 text-slate-900 sm:p-8">
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/dashboard/admin" className="text-sm font-semibold text-slate-600 hover:text-black">← Admin dashboard</Link>
      <header className="rounded-2xl bg-[#111827] p-6 text-white"><p className="text-xs font-bold uppercase tracking-[.2em] text-yellow-400">AVIRITECH PROPTECH · ADMIN</p><h1 className="mt-2 text-2xl font-black">Vendor identity review</h1><p className="mt-2 text-sm text-slate-300">Review business details, inspect private documents and issue a Vendor ID after successful verification.</p></header>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b p-4"><h2 className="font-bold">Waiting for review</h2><button onClick={() => void load()} className="text-xs font-bold text-slate-600">Refresh</button></div>
          {loading ? <p className="p-5 text-sm text-slate-500">Loading…</p> : vendors.length === 0 ? <p className="p-5 text-sm text-slate-500">No vendor KYC submissions are waiting.</p> : <div className="divide-y">{vendors.map(v => <button key={v.id} onClick={() => {setSelectedId(v.id);setNin("");setVerification({method:"",outcome:"",reference:"",notes:""});setReason("");}} className={`block w-full p-4 text-left ${selected?.id===v.id?"bg-yellow-50":"hover:bg-slate-50"}`}><p className="font-semibold">{v.businessName}</p><p className="mt-1 text-xs text-slate-500">{v.type.replaceAll("_"," ")} · {v.kycStatus.replaceAll("_"," ")}</p><p className="mt-1 text-xs text-slate-400">{v.email || v.user?.email || "No email supplied"}</p></button>)}</div>}
        </section>
        {selected ? <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Selected vendor</p><h2 className="mt-1 text-xl font-black">{selected.businessName}</h2><p className="mt-1 text-sm text-slate-500">{selected.type.replaceAll("_"," ")} · {selected.status}</p></div><span className="rounded-full bg-yellow-100 px-3 py-1 text-xs font-bold text-yellow-900">{selected.kycStatus.replaceAll("_"," ")}</span></div>
          <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2"><p><span className="text-slate-500">Contact person:</span><br/><strong>{[selected.user?.firstName,selected.user?.lastName].filter(Boolean).join(" ") || "Not provided"}</strong></p><p><span className="text-slate-500">Email:</span><br/><strong>{selected.email || selected.user?.email || "Not provided"}</strong></p><p><span className="text-slate-500">Phone:</span><br/><strong>{selected.phone || selected.user?.phoneNumber || "Not provided"}</strong></p><p><span className="text-slate-500">Business address:</span><br/><strong>{selected.address || "Not provided"}</strong></p></div>
          <div><h3 className="font-bold">Identity documents</h3><div className="mt-2 space-y-2">{selected.kycDocuments.map(doc=><div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm"><span>{doc.documentType.replaceAll("_"," ")} · {doc.originalName}</span><button disabled={!!busy} onClick={()=>void openDocument(doc.id)} className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white">{busy===doc.id?"Opening…":"View private document"}</button></div>)}{selected.kycDocuments.length===0&&<p className="text-sm text-slate-500">No documents uploaded.</p>}</div></div>
          <div className="rounded-xl border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">NIN identity check</h3><button onClick={()=>void revealNin()} disabled={!!busy||!selected.kycNinLast4} className="rounded-lg border px-3 py-2 text-xs font-bold">{busy==="nin"?"Loading…":"Reveal NIN (audited)"}</button></div><p className="mt-1 text-sm text-slate-500">Submitted NIN ending {selected.kycNinLast4 || "—"}</p><p className="mt-1 text-xs text-slate-600">Last check: {selected.kycNinVerificationOutcome ? selected.kycNinVerificationOutcome.replaceAll("_"," ") : "Not recorded"}{selected.kycNinVerificationNotes ? ` · ${selected.kycNinVerificationNotes}` : ""}</p>{nin&&<p className="mt-2 rounded-lg bg-amber-50 p-3 font-mono text-sm">{nin}</p>}
            {selected.kycStatus==="PENDING"||selected.kycStatus==="MORE_INFO_REQUIRED" ? <button disabled={!!busy} onClick={()=>void action(`/api/v1/vendor-kyc/admin/${selected.id}/review`,{status:"UNDER_REVIEW"})} className="mt-3 rounded-lg bg-yellow-400 px-3 py-2 text-xs font-bold text-slate-950">Start review</button> : null}
            {selected.kycStatus==="UNDER_REVIEW"&&<div className="mt-4 space-y-3 border-t pt-4"><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold">Verification method<select required value={verification.method} onChange={e=>setVerification(v=>({...v,method:e.target.value}))} className="mt-1 w-full rounded-lg border p-2"><option value="">Select method</option><option value="OFFICIAL_PORTAL">Official portal</option><option value="AUTHORIZED_APP">Authorised app</option><option value="PHYSICAL_VERIFICATION">Physical verification</option><option value="OTHER">Other</option></select></label><label className="text-xs font-semibold">Outcome<select required value={verification.outcome} onChange={e=>setVerification(v=>({...v,outcome:e.target.value}))} className="mt-1 w-full rounded-lg border p-2"><option value="">Select result</option><option value="VERIFIED">Verified</option><option value="NOT_VERIFIED">Not verified</option><option value="UNABLE_TO_VERIFY">Unable to verify</option></select></label></div><input value={verification.reference} onChange={e=>setVerification(v=>({...v,reference:e.target.value}))} placeholder="Verification reference (optional)" className="w-full rounded-lg border p-2 text-sm"/><textarea value={verification.notes} onChange={e=>setVerification(v=>({...v,notes:e.target.value}))} placeholder="Record the identity match or why verification failed" rows={3} className="w-full rounded-lg border p-2 text-sm"/><button disabled={!!busy} onClick={()=>void recordNin()} className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white">{busy==="nin-check"?"Saving…":"Save identity check"}</button></div>}
          </div>
          <div className="space-y-3 border-t pt-4"><label className="block text-xs font-semibold">Decision note (required for request / rejection)<textarea value={reason} onChange={e=>setReason(e.target.value)} rows={2} className="mt-1 w-full rounded-lg border p-2 text-sm" placeholder="Explain what is missing or why the application cannot be approved."/></label><div className="flex flex-wrap gap-2"><button disabled={!!busy||selected.kycStatus!=="UNDER_REVIEW"||selected.kycNinVerificationOutcome!=="VERIFIED"} onClick={()=>void action(`/api/v1/vendor-kyc/admin/${selected.id}/review`,{status:"VERIFIED"})} className="rounded-xl bg-yellow-400 px-4 py-3 text-sm font-bold text-slate-950">Approve & issue Vendor ID</button><button disabled={!!busy||selected.kycStatus!=="UNDER_REVIEW"||!reason.trim()} onClick={()=>void action(`/api/v1/vendor-kyc/admin/${selected.id}/review`,{status:"MORE_INFO_REQUIRED",reason})} className="rounded-xl border px-4 py-3 text-sm font-bold">Request more information</button><button disabled={!!busy||selected.kycStatus!=="UNDER_REVIEW"||!reason.trim()} onClick={()=>void action(`/api/v1/vendor-kyc/admin/${selected.id}/review`,{status:"REJECTED",reason})} className="rounded-xl border border-red-300 px-4 py-3 text-sm font-bold text-red-700">Reject</button></div></div>
        </section> : <div className="rounded-2xl bg-white p-6 text-sm text-slate-500">Select a vendor submission to review.</div>}
      </div>
    </div>
  </main>;
}
