"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";
import VendorMobileNav from "@/components/vendor/VendorMobileNav";
import { ArrowLeft, BriefcaseBusiness, Users, Wallet, Wrench } from "lucide-react";

type Envelope<T> = { success: boolean; data: T };
type VendorProfile = { id: string; businessName: string; status: "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED" };
type Category = { id: string; name: string; kind: string };
type Service = { id: string; title: string; description?: string | null; basePrice?: string | number | null; status: string; category?: { name?: string } | null };
const money = (value: string | number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(Number(value) || 0);

export default function VendorSkillsDashboard() {
  const { getToken } = useAuth();
  const [vendorProfile, setVendorProfile] = useState<VendorProfile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [serviceJobs, setServiceJobs] = useState<any[]>([]);
  const [completionFiles, setCompletionFiles] = useState<Record<string, File[]>>({});
  const [workers, setWorkers] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [form, setForm] = useState({ categoryId: "", title: "", description: "", basePrice: "", serviceAreas: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [vendorResult, requestResult, jobResult, workerResult, paymentResult, categoryResult, serviceResult, serviceJobResult] = await Promise.all([
        apiFetch<Envelope<VendorProfile>>("/api/v1/marketplace/vendors/me", getToken),
        apiFetch<Envelope<any[]>>("/api/v1/vendor-maintenance/requests", getToken),
        apiFetch<Envelope<any[]>>("/api/v1/vendor-maintenance/jobs", getToken),
        apiFetch<Envelope<any[]>>("/api/v1/vendor-maintenance/workers", getToken),
        apiFetch<Envelope<any[]>>("/api/v1/vendor-maintenance/worker-payments", getToken),
        apiFetch<Envelope<Category[]>>("/api/v1/marketplace/categories", getToken),
        apiFetch<Envelope<Service[]>>("/api/v1/marketplace/vendors/me/services", getToken),
        apiFetch<Envelope<any[]>>("/api/v1/marketplace/vendors/me/service-jobs", getToken),
      ]);
      setVendorProfile(vendorResult.data || null);
      setRequests(requestResult.data || []); setJobs(jobResult.data || []); setWorkers(workerResult.data || []);
      setPayments(paymentResult.data || []); setServices(serviceResult.data || []); setServiceJobs(serviceJobResult.data || []);
      const eligible = (categoryResult.data || []).filter(item => ["HOME_SERVICE", "SMART_HOME", "DELIVERY"].includes(item.kind));
      setCategories(eligible);
      setForm(current => ({ ...current, categoryId: current.categoryId || eligible[0]?.id || "" }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load the service workspace."); }
    finally { setLoading(false); }
  }, [getToken]);

  useEffect(() => { void load(); }, [load]);

  async function act(key: string, path: string, method: string, body?: unknown, successMessage = "Saved successfully.") {
    setSaving(key); setError(""); setNotice("");
    try {
      await apiFetch(path, getToken, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      setNotice(successMessage); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The action could not be completed."); }
    finally { setSaving(""); }
  }

  async function updatePaidServiceJob(jobId: string, status: "IN_PROGRESS" | "COMPLETED") {
    setSaving(jobId); setError(""); setNotice("");
    try {
      let afterImages: string[] = [];
      if (status === "COMPLETED") {
        const files = completionFiles[jobId] || [];
        if (files.length < 2) throw new Error("Upload at least 2 after-work photos before completing this job.");
        const formData = new FormData(); files.forEach(file => formData.append("files", file));
        const uploaded = await apiFetch<Envelope<{url:string}[]>>("/api/v1/marketplace/service-jobs/uploads", getToken, { method: "POST", body: formData });
        afterImages = uploaded.data.map(item => item.url);
      }
      await apiFetch("/api/v1/marketplace/vendors/me/service-jobs/" + jobId, getToken, { method: "PATCH", body: JSON.stringify({ status, ...(status === "COMPLETED" ? { afterImages } : {}) }) });
      setNotice(status === "COMPLETED" ? "Completion evidence saved. Customer and admin can now compare before-and-after photos." : "Job marked in progress.");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update service job."); }
    finally { setSaving(""); }
  }

  const activeWorkers = workers.filter(worker => worker.technicianProfile?.isActive);
  return <main className="min-h-screen bg-[#F7F7F5] pb-28 text-slate-950">
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
      <div className="flex items-center gap-3"><Link href="/dashboard/vendor" className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200"><ArrowLeft size={18}/></Link><div><p className="text-xs font-bold uppercase tracking-[.18em] text-yellow-700">Aviritech Vendor Workspace</p><h1 className="text-xl font-black sm:text-2xl">Services & Skills</h1></div></div>
      <Link href="/dashboard/vendor/marketplace" className="rounded-xl bg-[#FACC15] px-4 py-3 text-sm font-black text-black">Merchant Store</Link>
    </div></header>
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <section className="rounded-2xl bg-[#111] p-5 text-white sm:p-7"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#FACC15]">Your service business</p><h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Find work. Build your team. Get jobs done.</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">Submit services for admin approval, accept property maintenance requests, manage workers and track job payments.</p></section>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[{label:"New requests",value:requests.length,Icon:BriefcaseBusiness},{label:"Accepted jobs",value:jobs.length,Icon:Wrench},{label:"Active workers",value:activeWorkers.length,Icon:Users},{label:"Wage records",value:payments.length,Icon:Wallet}].map(({label,value,Icon})=><div key={label} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex justify-between text-sm text-slate-500">{label}<Icon size={19}/></div><p className="mt-3 text-3xl font-black">{value}</p></div>)}</section>
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
      {loading ? <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500">Loading your service workspace…</div> : <>
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-black">Paid marketplace service jobs</h2><p className="mt-1 text-xs text-slate-500">Only gateway-confirmed customer payments appear here. Upload at least two completion photos before closing a job.</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">{serviceJobs.length} paid jobs</span></div>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">{serviceJobs.length===0?<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No paid skill-service jobs yet.</p>:serviceJobs.map(job=><article key={job.id} className="rounded-xl border border-slate-200 p-4"><div className="flex justify-between gap-2"><div><p className="text-xs font-bold text-yellow-700">{job.jobNumber}</p><h3 className="font-black">{job.serviceOffering?.title}</h3></div><span className="text-xs font-bold">{job.status.replaceAll("_"," ")}</span></div><p className="mt-2 text-sm text-slate-600">{job.description}</p><p className="mt-1 text-xs text-slate-500">Customer: {job.customer?.firstName} {job.customer?.lastName} · {job.customer?.phoneNumber || ""}</p><p className="mt-1 text-xs text-slate-500">{job.serviceAddress}</p><div className="mt-3 grid grid-cols-2 gap-2">{job.beforeImages?.map((url:string,i:number)=><img key={"b"+i} src={url.startsWith("http")?url:"https://proptech-mono-repo.onrender.com"+url} alt="Before work" className="h-24 w-full rounded-lg object-cover"/>)}{job.afterImages?.map((url:string,i:number)=><img key={"a"+i} src={url.startsWith("http")?url:"https://proptech-mono-repo.onrender.com"+url} alt="After work" className="h-24 w-full rounded-lg object-cover"/>)}</div>{job.status==="PAID"&&<button disabled={saving===job.id} onClick={()=>void updatePaidServiceJob(job.id,"IN_PROGRESS")} className="mt-3 rounded-lg bg-[#FACC15] px-3 py-2 text-xs font-black">Start job</button>}{job.status==="IN_PROGRESS"&&<div className="mt-3"><label className="block text-xs font-bold">Upload after-work photos (minimum 2)<input type="file" accept="image/jpeg,image/png" capture="environment" multiple onChange={e=>setCompletionFiles(v=>({...v,[job.id]:Array.from(e.target.files||[])}))} className="mt-2 block w-full text-xs"/></label><p className="mt-1 text-xs text-slate-500">{(completionFiles[job.id]||[]).length} photo(s) selected</p><button disabled={saving===job.id||(completionFiles[job.id]||[]).length<2} onClick={()=>void updatePaidServiceJob(job.id,"COMPLETED")} className="mt-3 rounded-lg bg-[#FACC15] px-3 py-2 text-xs font-black disabled:opacity-40">{saving===job.id?"Saving…":"Submit completion evidence"}</button></div>}</article>)}</div>
        </section>
        <section className="grid gap-6 xl:grid-cols-2">
          {vendorProfile?.status === "VERIFIED" ? <form onSubmit={event => { event.preventDefault(); void act("create", "/api/v1/marketplace/vendors/me/services", "POST", { categoryId: form.categoryId, title: form.title.trim(), description: form.description, basePrice: form.basePrice ? Number(form.basePrice) : null, serviceAreas: form.serviceAreas.split(",").map(value => value.trim()).filter(Boolean), }, "Your service listing has been submitted for admin approval."); setForm(value => ({ ...value, title: "", description: "", basePrice: "", serviceAreas: "" })); }} className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-black">List a service or skill</h2><p className="mt-1 text-xs text-slate-500">Only verified vendors can submit a service. Set a fixed price; customers pay through Aviritech before work is assigned. Every listing is reviewed by Aviritech before it appears in the marketplace.</p>
            <label className="mt-4 block text-xs font-semibold">Service category<select required value={form.categoryId} onChange={event => setForm(value => ({ ...value, categoryId: event.target.value }))} className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Choose category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
            <label className="mt-3 block text-xs font-semibold">Service name<input required minLength={2} maxLength={160} value={form.title} onChange={event => setForm(value => ({ ...value, title: event.target.value }))} placeholder="e.g. Home electrical repairs" className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm"/></label>
            <label className="mt-3 block text-xs font-semibold">What do you offer?<textarea rows={3} maxLength={5000} value={form.description} onChange={event => setForm(value => ({ ...value, description: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm"/></label>
            <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="block text-xs font-semibold">Service price (₦, required)<input required type="number" min="0.01" step="0.01" value={form.basePrice} onChange={event => setForm(value => ({ ...value, basePrice: event.target.value }))} className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm"/></label><label className="block text-xs font-semibold">Areas you cover<input value={form.serviceAreas} onChange={event => setForm(value => ({ ...value, serviceAreas: event.target.value }))} placeholder="Ibadan, Ikeja, Lekki" className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm"/></label></div>
            <button disabled={!categories.length || !form.categoryId || !form.title.trim() || saving === "create"} className="mt-4 rounded-xl bg-[#FACC15] px-4 py-3 text-sm font-black text-black disabled:opacity-40">{saving === "create" ? "Saving…" : "Submit service for approval"}</button>
            {!categories.length && <p className="mt-3 text-xs text-amber-700">No active service categories are configured. An administrator needs to add service categories before listings can be created.</p>}
          </form> : <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><h2 className="text-lg font-black text-amber-950">Vendor verification required</h2><p className="mt-2 text-sm text-amber-900">Only verified vendors can submit products or services for marketplace review. Your current vendor status is {vendorProfile?.status || "not verified"}.</p><Link href="/dashboard/vendor/verification" className="mt-4 inline-flex rounded-xl bg-[#FACC15] px-4 py-3 text-sm font-black text-black">Complete vendor verification</Link></div>}
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-black">Your service listings</h2><p className="mt-1 text-xs text-slate-500">Manage the services and skills customers can find.</p><div className="mt-4 space-y-3">{services.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Your service listings will appear here.</p> : services.map(service => <article key={service.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"><div><p className="text-sm font-bold">{service.title}</p><p className="mt-1 text-xs text-slate-500">{service.category?.name || "Service"} · {service.basePrice ? money(service.basePrice) : "Price by quote"}</p><p className="mt-1 text-[10px] font-bold text-slate-500">{service.status}</p></div><span className={"rounded-full px-3 py-1 text-[10px] font-bold " + (service.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : service.status === "PENDING_REVIEW" ? "bg-amber-50 text-amber-800" : service.status === "REJECTED" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600")}>{service.status === "PENDING_REVIEW" ? "Awaiting admin approval" : service.status.replaceAll("_", " ")}</span></article>)}</div></div>
        </section>
        <section className="grid gap-6 xl:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-black">New maintenance requests</h2><div className="mt-4 space-y-3">{requests.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No new requests at the moment.</p> : requests.map(request => <article key={request.id} className="rounded-xl border border-slate-200 p-4"><div className="flex justify-between gap-3"><h3 className="font-bold">{request.title}</h3><span className="text-xs font-bold text-amber-700">{request.priority}</span></div><p className="mt-2 text-sm text-slate-600">{request.description || "No extra details provided."}</p><button type="button" disabled={!!saving} onClick={() => void act(request.id, "/api/v1/vendor-maintenance/requests/" + request.id + "/accept", "POST", undefined, "Request accepted.")} className="mt-4 rounded-xl bg-[#FACC15] px-4 py-2.5 text-sm font-black text-black">Accept this job</button></article>)}</div></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-black">Manage your workers</h2><div className="mt-4 space-y-3">{workers.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No active team members found.</p> : workers.map(worker => <div key={worker.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"><div><p className="text-sm font-bold">{[worker.firstName, worker.lastName].filter(Boolean).join(" ") || "Team member"}</p><p className="text-xs text-slate-500">{worker.phoneNumber || worker.email || "No contact details"}</p></div><span className="text-xs font-semibold text-slate-500">{worker.technicianProfile?.isActive ? "Active worker" : "Not assigned"}</span></div>)}</div></div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-black">Accepted jobs & worker payments</h2><p className="mt-1 text-xs text-slate-500">{jobs.length} accepted job(s) · {payments.length} wage record(s). Detailed assignment and payment controls remain available in the maintenance workflow.</p></section>
      </>}
    </div>
    <VendorMobileNav />
  </main>;
}
