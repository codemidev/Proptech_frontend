"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { apiFetch, resolveMediaUrl } from "@/lib/api";

type Service = { id: string; slug: string; title: string; description?: string | null; basePrice: string | number | null; images: string[]; serviceAreas: string[]; vendor: { businessName: string }; category: { name: string } };
type Job = { id: string; jobNumber: string; status: string; amount: string | number; description: string; serviceAddress: string; beforeImages: string[]; afterImages: string[]; advertisingConsent: boolean; serviceOffering: { title: string }; vendor: { businessName: string }; payment: { status: string } };
type Envelope<T> = { success: boolean; data: T };
const money = (v: string | number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(Number(v) || 0);

export default function MarketplaceServicesPage() {
  const { getToken, isSignedIn } = useAuth();
  const [services, setServices] = useState<Service[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selected, setSelected] = useState<Service | null>(null);
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await apiFetch<Envelope<{ services: Service[] }>>("/api/v1/marketplace/services?limit=100", getToken);
      setServices(result.data.services || []);
      if (isSignedIn) {
        const mine = await apiFetch<Envelope<Job[]>>("/api/v1/marketplace/service-jobs/me", getToken);
        setJobs(mine.data || []);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load services."); }
    finally { setLoading(false); }
  }, [getToken, isSignedIn]);

  useEffect(() => { void load(); }, [load]);

  async function uploadEvidence(files: File[]) {
    const body = new FormData();
    files.forEach(file => body.append("files", file));
    const result = await apiFetch<Envelope<{ url: string }[]>>("/api/v1/marketplace/service-jobs/uploads", getToken, { method: "POST", body });
    return result.data.map(item => item.url);
  }

  async function requestService(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    if (!isSignedIn) { setError("Sign in to request and pay for a service."); return; }
    if (photos.length < 2) { setError("Upload at least 2 photos showing the work to be done."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const beforeImages = await uploadEvidence(photos);
      const result = await apiFetch<Envelope<{ paymentLink: string }>>("/api/v1/marketplace/service-jobs", getToken, {
        method: "POST",
        body: JSON.stringify({ serviceOfferingId: selected.id, description, serviceAddress: address, beforeImages }),
      });
      window.location.assign(result.data.paymentLink);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not start service checkout."); setBusy(false); }
  }

  async function consent(jobId: string, permitted: boolean) {
    setBusy(true); setError("");
    try {
      await apiFetch("/api/v1/marketplace/service-jobs/" + jobId + "/advertising-consent", getToken, { method: "POST", body: JSON.stringify({ permitted }) });
      setNotice(permitted ? "You permitted Aviritech to use this job's before-and-after images in advertising." : "Advertising permission withdrawn.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update advertising permission."); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-[#F7F7F5] text-slate-950">
    <header className="border-b bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4"><Link href="/marketplace" className="font-black">← Aviritech Marketplace</Link><Link href="/dashboard" className="rounded-xl bg-[#FACC15] px-4 py-2 text-sm font-bold">My dashboard</Link></div></header>
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <section className="rounded-3xl bg-[#15120C] p-7 text-white"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#FACC15]">Aviritech Services & Skills</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Trusted professionals. Work you can see.</h1><p className="mt-3 max-w-2xl text-sm text-slate-300">Choose a verified service provider, pay securely, and keep a before-and-after record of the work.</p></section>
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
      <section><div className="mb-4 flex items-end justify-between"><div><h2 className="text-2xl font-black">Available services</h2><p className="text-sm text-slate-500">Only approved listings from verified vendors appear here.</p></div></div>
        {loading ? <p className="rounded-2xl bg-white p-8 text-center">Loading services…</p> : services.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{services.map(service => <article key={service.id} className="overflow-hidden rounded-2xl border bg-white">{service.images?.[0] && <img src={resolveMediaUrl(service.images[0])} alt={service.title} className="h-44 w-full object-cover"/>}<div className="p-5"><p className="text-xs font-bold uppercase text-yellow-700">{service.category.name}</p><h3 className="mt-1 text-lg font-black">{service.title}</h3><p className="mt-2 line-clamp-3 text-sm text-slate-600">{service.description}</p><p className="mt-3 text-xs text-slate-500">Verified vendor · {service.vendor.businessName}</p><div className="mt-4 flex items-center justify-between gap-2"><strong>{service.basePrice ? money(service.basePrice) : "Price on request"}</strong><button onClick={() => { setSelected(service); setDescription(""); setAddress(""); setPhotos([]); }} disabled={!service.basePrice || Number(service.basePrice) <= 0} className="rounded-xl bg-[#FACC15] px-4 py-2 text-sm font-black disabled:opacity-40">Request service</button></div></div></article>)}</div> : <p className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">No approved services are available yet.</p>}
      </section>
      {isSignedIn && <section><h2 className="mb-4 text-2xl font-black">My service requests & work records</h2><div className="space-y-4">{jobs.map(job => <article key={job.id} className="rounded-2xl border bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-black">{job.serviceOffering.title}</h3><p className="text-xs text-slate-500">{job.jobNumber} · {job.vendor.businessName}</p></div><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold">{job.status.replaceAll("_"," ")}</span></div><p className="mt-2 text-sm">{job.description}</p><div className="mt-4 grid gap-4 sm:grid-cols-2"><div><p className="mb-2 text-xs font-bold uppercase text-slate-500">Before work</p><div className="flex flex-wrap gap-2">{job.beforeImages.map((url,i)=><img key={i} src={resolveMediaUrl(url)} alt="Before work evidence" className="h-24 w-24 rounded-lg object-cover"/>)}</div></div><div><p className="mb-2 text-xs font-bold uppercase text-slate-500">After work</p><div className="flex flex-wrap gap-2">{job.afterImages.map((url,i)=><img key={i} src={resolveMediaUrl(url)} alt="Completed work evidence" className="h-24 w-24 rounded-lg object-cover"/>)}</div></div></div>{job.status==="COMPLETED" && <div className="mt-4 rounded-xl bg-slate-50 p-4"><p className="text-sm font-bold">Allow Aviritech to use these images in advertising?</p><p className="mt-1 text-xs text-slate-500">Optional. Your choice does not affect your service. You can withdraw permission later.</p><div className="mt-3 flex gap-2"><button disabled={busy || job.advertisingConsent} onClick={() => void consent(job.id,true)} className="rounded-lg bg-[#FACC15] px-3 py-2 text-xs font-bold">Yes, I permit</button><button disabled={busy || !job.advertisingConsent} onClick={() => void consent(job.id,false)} className="rounded-lg border px-3 py-2 text-xs font-bold">No / withdraw permission</button><span className="self-center text-xs text-slate-500">{job.advertisingConsent ? "Permission granted" : "Not permitted"}</span></div></div>}</article>)}</div></section>}
    </div>
    {selected && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-2 sm:items-center sm:p-6"><form onSubmit={requestService} className="max-h-[95vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl bg-white p-5 sm:p-7"><div className="flex justify-between gap-3"><div><p className="text-xs font-bold uppercase text-yellow-700">Request a paid service</p><h2 className="text-xl font-black">{selected.title}</h2><p className="text-sm">{money(selected.basePrice || 0)} · {selected.vendor.businessName}</p></div><button type="button" onClick={() => setSelected(null)} className="h-9 w-9 rounded-full border">×</button></div><label className="block text-sm font-bold">Describe the work to be done<textarea required minLength={10} value={description} onChange={e=>setDescription(e.target.value)} rows={4} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label><label className="block text-sm font-bold">Service address<input required minLength={8} value={address} onChange={e=>setAddress(e.target.value)} className="mt-1 h-11 w-full rounded-xl border px-3 text-sm" placeholder="Where should the vendor work?"/></label><label className="block text-sm font-bold">Upload photos of the work before it starts <span className="text-rose-600">(minimum 2)</span><input required type="file" accept="image/jpeg,image/png" capture="environment" multiple onChange={e=>setPhotos(Array.from(e.target.files||[]))} className="mt-2 block w-full text-sm"/><span className="mt-1 block text-xs font-normal text-slate-500">{photos.length} photo(s) selected. JPG or PNG, up to 10 MB each.</span></label><div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">You will pay {money(selected.basePrice || 0)} through Flutterwave. The job is released to the vendor only after payment confirmation. Advertising permission is requested separately after completion.</div><button disabled={busy || photos.length<2 || !description.trim() || !address.trim()} className="w-full rounded-xl bg-[#FACC15] px-4 py-3 font-black disabled:opacity-40">{busy?"Preparing secure checkout…":"Continue to payment"}</button></form></div>}
  </main>;
}
