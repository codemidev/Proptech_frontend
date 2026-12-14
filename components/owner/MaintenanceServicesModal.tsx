"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";
import { ensureApplicationIdentity } from "@/lib/ensureApplicationIdentity";

type MaintenanceServicesModalProps = {
  open: boolean;
  propertyId: string;
  propertyName: string;
  onClose: () => void;
};

const services = [
  { title: "Plumbing", description: "Pipes, leaks, drainage, faucets and water systems" },
  { title: "Electrical", description: "Wiring, lighting, sockets, breakers and electrical repairs" },
  { title: "AC & HVAC", description: "Air conditioning installation, servicing and repairs" },
  { title: "Carpentry", description: "Doors, cabinets, woodwork and property repairs" },
  { title: "Painting", description: "Interior, exterior and finishing services" },
  { title: "Cleaning", description: "Deep cleaning, regular cleaning and move-in cleaning" },
  { title: "Tiling & Masonry", description: "Flooring, walls, concrete and building repairs" },
  { title: "Generator & Power", description: "Generator servicing, installations and power systems" },
  { title: "Security", description: "CCTV, access control, locks and security systems" },
  { title: "General Repairs", description: "Property repairs and miscellaneous maintenance work" },
];

const merchantCategories = [
  "Building Materials", "Electrical Materials", "Plumbing Materials", "Hardware",
  "Furniture", "Appliances", "Paint & Finishes", "Property Equipment",
];

type CreateResponse = { success: boolean; message?: string };

export function MaintenanceServicesModal({ open, propertyId, propertyName, onClose }: MaintenanceServicesModalProps) {
  const { getToken } = useAuth();
  const [selectedService, setSelectedService] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !submitting) onClose(); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, submitting]);

  if (!open) return null;

  async function submitRequest() {
    if (!selectedService) { setError("Choose the type of service you need."); return; }
    setSubmitting(true); setError(""); setSuccess("");
    try {
      await ensureApplicationIdentity(getToken);
      const response = await apiFetch<CreateResponse>("/api/v1/maintenance-requests", getToken, {
        method: "POST",
        body: JSON.stringify({
          propertyId,
          title: selectedService,
          category: selectedService,
          description: description.trim() || undefined,
          priority,
        }),
      });
      setSuccess(response.message || "Your request has been sent to service providers.");
      setDescription("");
      setSelectedService("");
      setPriority("MEDIUM");
    } catch (e) {
      setError(e instanceof Error ? e.message : "We could not submit your request. Please try again.");
    } finally { setSubmitting(false); }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="maintenance-services-title" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) onClose(); }}>
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5 sm:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Property Services</p>
            <h2 id="maintenance-services-title" className="mt-1 text-2xl font-black tracking-tight text-slate-950">Maintenance & Services</h2>
            <p className="mt-1 text-sm text-slate-500">Request help for <span className="font-semibold text-slate-700">{propertyName}</span></p>
          </div>
          <button type="button" disabled={submitting} onClick={onClose} aria-label="Close maintenance services" className="rounded-full border border-slate-200 px-3 py-2 text-lg font-bold text-slate-500 hover:bg-slate-100 disabled:opacity-40">×</button>
        </div>

        <div className="overflow-y-auto px-6 py-6 sm:px-8">
          <section>
            <div className="mb-4">
              <h3 className="text-lg font-black text-slate-950">Skills & Services</h3>
              <p className="mt-1 text-sm text-slate-500">Choose what needs attention. Your request will appear in the work queue of verified service vendors.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {services.map((service) => (
                <button key={service.title} type="button" onClick={() => { setSelectedService(service.title); setError(""); setSuccess(""); }} className={`group rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:border-[#FACC15] hover:shadow-md ${selectedService === service.title ? "border-[#D6A900] bg-[#FFF9DF] ring-2 ring-[#FACC15]" : "border-slate-200 bg-white"}`}>
                  <div className="flex items-center justify-between gap-3"><h4 className="font-bold text-slate-900">{service.title}</h4><span className="rounded-full bg-[#FACC15] px-2 py-1 text-[10px] font-black uppercase text-slate-950">Service</span></div>
                  <p className="mt-2 text-xs leading-5 text-slate-500">{service.description}</p>
                  <span className="mt-3 inline-block text-xs font-bold text-slate-700">{selectedService === service.title ? "Selected ✓" : "Choose service →"}</span>
                </button>
              ))}
            </div>
          </section>

          {selectedService && (
            <section className="mt-6 rounded-2xl border border-[#FACC15] bg-[#FFFDF2] p-5">
              <h3 className="font-black text-slate-950">Request {selectedService}</h3>
              <p className="mt-1 text-xs text-slate-500">Tell the service provider what happened and how soon you need help.</p>
              <label className="mt-4 block text-sm font-semibold text-slate-700" htmlFor="maintenance-details">Describe the work needed</label>
              <textarea id="maintenance-details" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={2000} placeholder="Describe the issue, affected area and any useful details…" className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-[#D6A900] focus:ring-2 focus:ring-[#FACC15]/30" />
              <label className="mt-4 block text-sm font-semibold text-slate-700" htmlFor="maintenance-priority">How urgent is it?</label>
              <select id="maintenance-priority" value={priority} onChange={(e) => setPriority(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900">
                <option value="LOW">Whenever convenient</option><option value="MEDIUM">Normal</option><option value="HIGH">Urgent</option><option value="EMERGENCY">Emergency</option>
              </select>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <button type="button" onClick={() => setSelectedService("")} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">Change service</button>
                <button type="button" disabled={submitting} onClick={submitRequest} className="rounded-xl bg-[#FACC15] px-5 py-2.5 text-sm font-black text-slate-950 transition hover:bg-[#F5C518] disabled:cursor-not-allowed disabled:opacity-60">{submitting ? "Sending request…" : "Send maintenance request"}</button>
              </div>
            </section>
          )}

          {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          {success && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{success}</p>}

          <section className="mt-8">
            <div className="mb-4"><h3 className="text-lg font-black text-slate-950">Merchant Vendors</h3><p className="mt-1 text-sm text-slate-500">Find materials, equipment and supplies from marketplace merchants.</p></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {merchantCategories.map((category) => <a key={category} href={`/dashboard/tenant/marketplace?category=${encodeURIComponent(category)}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-[#FACC15] hover:bg-white hover:shadow-sm"><div className="text-sm font-bold text-slate-900">{category}</div><div className="mt-1 text-xs text-slate-500">Browse merchants →</div></a>)}
            </div>
          </section>
          <div className="mt-8 rounded-2xl bg-slate-950 p-5 text-white"><h3 className="font-black">Need something specific?</h3><p className="mt-1 text-sm text-slate-300">Choose a service above and tell us what your property needs. Verified service providers can then accept and manage the work.</p></div>
        </div>
      </div>
    </div>
  );
}
