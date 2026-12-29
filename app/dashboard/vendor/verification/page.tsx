"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";
import VendorMobileNav from "@/components/vendor/VendorMobileNav";

type VendorKyc = {
  id: string;
  businessName: string;
  type: string;
  status: string;
  kycStatus: string;
  kycSubmittedAt?: string | null;
  kycReviewedAt?: string | null;
  kycReviewReason?: string | null;
  kycNinLast4?: string | null;
  verificationCode?: string | null;
  verificationKeyIssuedAt?: string | null;
  kycDocuments: { id: string; documentType: string; originalName: string; createdAt: string }[];
};
type Envelope<T> = { success: boolean; data: T; message?: string };

const statusText: Record<string, string> = {
  PENDING: "Waiting for review",
  UNDER_REVIEW: "Being reviewed",
  MORE_INFO_REQUIRED: "More information needed",
  VERIFIED: "Verified",
  REJECTED: "Not approved",
};

export default function VendorVerificationPage() {
  const { getToken } = useAuth();
  const [record, setRecord] = useState<VendorKyc | null>(null);
  const [documentType, setDocumentType] = useState("GOVERNMENT_ID");
  const [nin, setNin] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch<Envelope<VendorKyc>>("/api/v1/vendor-kyc/me", getToken);
      setRecord(result.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load your verification details.");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => { void load(); }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) { setError("Choose a clear photo or PDF of your supporting document."); return; }
    if (documentType === "GOVERNMENT_ID" && !/^\d{11}$/.test(nin.trim())) {
      setError("Enter the 11-digit NIN linked to your government ID."); return;
    }
    const data = new FormData();
    data.append("file", file);
    data.append("documentType", documentType);
    if (nin.trim()) data.append("nin", nin.trim());
    setSaving(true); setError(""); setNotice("");
    try {
      const result = await apiFetch<Envelope<unknown>>("/api/v1/vendor-kyc/me/documents", getToken, { method: "POST", body: data });
      setNotice(result.message || "Your document has been submitted.");
      setFile(null); setNin("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to submit your verification document.");
    } finally { setSaving(false); }
  }

  const verified = record?.kycStatus === "VERIFIED" && record.status === "VERIFIED";
  const key = record?.verificationCode ? `AVIRITECH-VENDOR:${record.verificationCode}` : "";

  return <main className="min-h-screen bg-[#F7F7F5] px-4 pt-4 pb-28 text-slate-900 sm:p-8 sm:pb-28">
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/dashboard/vendor" className="text-sm font-semibold text-slate-600 hover:text-black">← Vendor dashboard</Link>
      <header className="rounded-2xl bg-[#111111] p-5 text-white sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-yellow-400">AVIRITECH PROPTECH</p>
        <h1 className="mt-2 text-2xl font-black">Vendor identity verification</h1>
        <p className="mt-2 text-sm text-slate-300">Verify your business identity to unlock vendor services, product listings and dispatch operations.</p>
      </header>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      {loading ? <p className="rounded-2xl bg-white p-6 text-sm text-slate-500">Loading verification status…</p> : record ? <>
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Business profile</p><h2 className="mt-1 text-xl font-bold">{record.businessName}</h2><p className="mt-1 text-sm text-slate-500">{record.type.replaceAll("_", " ")}</p></div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${verified ? "bg-green-100 text-green-800" : record.kycStatus === "REJECTED" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-900"}`}>{statusText[record.kycStatus] || record.kycStatus}</span>
          </div>
          {record.kycReviewReason && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Administrator note: {record.kycReviewReason}</p>}
          {record.kycNinLast4 && <p className="mt-3 text-sm text-slate-600">NIN ending in <strong>{record.kycNinLast4}</strong></p>}
          <div className="mt-4 border-t pt-4">
            <p className="text-sm font-semibold">Documents submitted</p>
            {record.kycDocuments.length ? <ul className="mt-2 space-y-2">{record.kycDocuments.map(doc => <li key={doc.id} className="flex justify-between gap-3 rounded-lg bg-slate-50 p-3 text-sm"><span>{doc.documentType.replaceAll("_", " ")} · {doc.originalName}</span><span className="shrink-0 text-slate-400">{new Date(doc.createdAt).toLocaleDateString()}</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No identity documents submitted yet.</p>}
          </div>
        </section>
        {verified && key ? <section className="rounded-2xl border border-green-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-green-700">Your Aviritech Vendor ID</p>
          <h2 className="mt-1 text-xl font-black">Verification approved</h2>
          <p className="mt-2 text-sm text-slate-600">Keep this unique key safe. Customers and administrators can use it to confirm your verified vendor status.</p>
          <div className="mt-4 break-all rounded-xl bg-slate-950 p-4 font-mono text-sm text-yellow-300">{key}</div>
          <button type="button" onClick={() => void navigator.clipboard.writeText(key)} className="mt-3 rounded-xl bg-yellow-400 px-4 py-2 text-sm font-bold text-slate-950">Copy Vendor ID</button>
        </section> : <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div><h2 className="text-lg font-bold">Submit identity documents</h2><p className="mt-1 text-sm text-slate-500">Documents are stored privately and only authorised Aviritech administrators can review them.</p></div>
          <label className="block text-sm font-semibold">Document type<select value={documentType} onChange={e => setDocumentType(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal"><option value="GOVERNMENT_ID">Government-issued ID</option><option value="PROOF_OF_ADDRESS">Proof of business address</option><option value="PROFILE_PHOTO">Business owner photo</option><option value="OTHER">Other supporting document</option></select></label>
          {documentType === "GOVERNMENT_ID" && <label className="block text-sm font-semibold">National Identification Number (NIN)<input inputMode="numeric" maxLength={11} value={nin} onChange={e => setNin(e.target.value.replace(/\D/g, "").slice(0, 11))} placeholder="Enter 11-digit NIN" className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal" /><span className="mt-1 block text-xs font-normal text-slate-500">Your full NIN is encrypted before it is stored.</span></label>}
          <label className="block text-sm font-semibold">Upload document<input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] || null)} className="mt-2 block w-full rounded-xl border border-slate-300 p-3 text-sm font-normal" /></label>
          <p className="text-xs text-slate-500">PDF, JPEG, PNG or WebP. Maximum file size: 10 MB.</p>
          <button disabled={saving || record.kycStatus === "UNDER_REVIEW"} className="w-full rounded-xl bg-yellow-400 px-4 py-3 font-bold text-slate-950 disabled:opacity-50">{saving ? "Submitting…" : "Submit for verification"}</button>
        </form>}
      </> : <p className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">Your vendor profile has not been created yet. Apply as a vendor first, then return here to verify your business.</p>}
    </div>
    <VendorMobileNav />
  </main>;
}
