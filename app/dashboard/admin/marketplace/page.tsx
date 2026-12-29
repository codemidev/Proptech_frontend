"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { apiFetch, resolveMediaUrl } from "@/lib/api";

type Product = { id: string; title: string; description: string | null; price: string | number; quantityAvailable: number; images: string[]; status: string; createdAt: string; category: { name: string; kind: string }; vendor: { id: string; businessName: string; email: string | null; phone: string | null; status: string } };
type ResponseData = { success: boolean; data: { products: Product[]; pagination: { total: number; page: number; totalPages: number } } };
type ServiceListing = { id: string; title: string; description: string | null; basePrice: string | number | null; serviceAreas: string[]; status: string; category: { name: string; kind: string }; vendor: { id: string; businessName: string; email: string | null; phone: string | null; status: string } };
type VendorApplication = { id: string; businessName: string; type: string; status: string; email: string | null; phone: string | null; address: string | null; createdAt: string; user: { email: string; firstName: string | null; lastName: string | null } | null };
type CommissionSummary = { grossSales: string; commissionEarned: string; merchantNet: string; paidOrderLines: number; recentOrders: { id: string; orderNumber: string; createdAt: string; grossSales: string; commissionEarned: string; merchantNet: string; merchants: string[] }[] };
const money = (value: string | number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 }).format(Number(value) || 0);

export default function AdminMarketplaceReview() {
  const { getToken } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [vendors, setVendors] = useState<VendorApplication[]>([]);
  const [services, setServices] = useState<ServiceListing[]>([]);
  const [summary, setSummary] = useState<CommissionSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [status, setStatus] = useState("PENDING_REVIEW");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [productResult, commissionResult, vendorResult, serviceResult] = await Promise.allSettled([
        apiFetch<ResponseData>(`/api/v1/marketplace/admin/products?status=${status}&limit=50`, getToken),
        apiFetch<{ success: boolean; data: CommissionSummary }>("/api/v1/marketplace/admin/commissions", getToken),
        apiFetch<{ success: boolean; data: { vendors: VendorApplication[] } }>("/api/v1/marketplace/admin/vendors?status=PENDING&limit=50", getToken),
        apiFetch<{ success: boolean; data: { services: ServiceListing[] } }>("/api/v1/marketplace/admin/services?status=PENDING_REVIEW&limit=50", getToken),
      ]);

      const loadErrors: string[] = [];
      if (productResult.status === "fulfilled") {
        setProducts(productResult.value.data.products ?? []);
      } else {
        setProducts([]);
        loadErrors.push("Marketplace products could not be loaded.");
      }
      if (commissionResult.status === "fulfilled") {
        setSummary(commissionResult.value.data);
      }
      if (vendorResult.status === "fulfilled") {
        setVendors(vendorResult.value.data.vendors ?? []);
      }
      if (loadErrors.length) setError(loadErrors.join(" "));
      else if (commissionResult.status === "rejected" || vendorResult.status === "rejected") {
        setError("The product review list is available. Some marketplace summary details may be temporarily unavailable.");
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load marketplace products.");
    } finally { setLoading(false); }
  }, [getToken, status]);

  useEffect(() => { void load(); }, [load]);

  async function review(productId: string, decision: "ACTIVE" | "REJECTED") {
    setBusy(productId); setError(""); setNotice("");
    try {
      const reviewResult = await apiFetch<{
        success?: boolean;
        data?: { id?: string; status?: string };
        message?: string;
      }>(`/api/v1/marketplace/admin/products/${productId}/review`, getToken, {
        method: "POST", body: JSON.stringify({ status: decision }),
      });

      // Never show an approval confirmation based only on an HTTP 2xx response.
      // The API must confirm that this exact product was saved with the requested status.
      if (
        reviewResult?.success !== true ||
        reviewResult.data?.id !== productId ||
        reviewResult.data?.status !== decision
      ) {
        throw new Error(
          reviewResult?.message ||
            `The server did not confirm that this product was saved as ${decision.replaceAll("_", " ")}. Please refresh and check its current status.`,
        );
      }

      await load();
      setNotice(
        decision === "ACTIVE"
          ? "The server confirmed this product is ACTIVE. It is approved for the tenant marketplace."
          : "The server confirmed this product was rejected. The merchant can edit and resubmit it.",
      );
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Unable to review product.");
    } finally { setBusy(""); }
  }

  async function reviewService(serviceId: string, decision: "ACTIVE" | "REJECTED") {
    setBusy(serviceId); setError(""); setNotice("");
    try {
      const result = await apiFetch<{ success?: boolean; data?: { id?: string; status?: string }; message?: string }>(
        `/api/v1/marketplace/admin/services/${serviceId}/review`, getToken,
        { method: "POST", body: JSON.stringify({ status: decision }) },
      );
      if (result?.success !== true || result.data?.id !== serviceId || result.data?.status !== decision) {
        throw new Error(result?.message || "The server did not confirm this service review.");
      }
      await load();
      setNotice(decision === "ACTIVE" ? "Service approved and published to the marketplace." : "Service listing rejected.");
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Unable to review service listing.");
    } finally { setBusy(""); }
  }

  async function reviewVendor(vendorId: string, decision: "VERIFIED" | "REJECTED") {
    setBusy(vendorId); setError(""); setNotice("");
    try {
      await apiFetch(`/api/v1/marketplace/admin/vendors/${vendorId}/review`, getToken, {
        method: "POST", body: JSON.stringify({ status: decision }),
      });
      setNotice(decision === "VERIFIED" ? "Merchant approved. The merchant can now upload products." : "Merchant application rejected.");
      await load();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Unable to review merchant application.");
    } finally { setBusy(""); }
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#171717]">
      <header className="bg-[#111111] text-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-yellow-400">Aviritech PropTech</p><h1 className="mt-1 text-xl font-black">Marketplace review</h1></div><Link href="/dashboard/admin" className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold">Admin dashboard</Link></div></header>
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-yellow-700">Manage marketplace</p><h2 className="mt-1 text-2xl font-black">Review products for sale</h2><p className="mt-1 text-sm text-gray-500">Customers only see products after you approve them. Any changes a seller makes must be checked again.</p></div><select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm"><option value="PENDING_REVIEW">Waiting for your review</option><option value="ACTIVE">Available to customers</option><option value="REJECTED">Not approved</option><option value="DRAFT">Not submitted</option><option value="ARCHIVED">No longer listed</option></select></div>
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {notice && <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-900">{notice}</div>}
        <section className="rounded-2xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-black">New seller applications</h2><p className="mt-1 text-sm text-gray-500">Check and approve a seller before they can add products to the marketplace.</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">{vendors.length} pending</span></div>
          {vendors.length === 0 ? <p className="mt-4 text-sm text-gray-500">There are no new seller applications to review.</p> : <div className="mt-4 grid gap-3 md:grid-cols-2">{vendors.map((vendor) => <div key={vendor.id} className="rounded-xl border border-gray-100 p-4"><div className="flex items-start justify-between gap-2"><div><h3 className="font-bold">{vendor.businessName}</h3><p className="mt-1 text-xs text-gray-500">{vendor.type.replaceAll("_", " ")}</p></div><span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800">{vendor.status}</span></div><p className="mt-3 text-xs text-gray-600">{vendor.email || vendor.user?.email || "No email"} · {vendor.phone || "No phone"}</p><p className="mt-1 text-xs text-gray-500">{vendor.address || "No business address supplied"}</p><div className="mt-4 grid grid-cols-2 gap-2"><button disabled={busy === vendor.id} onClick={() => void reviewVendor(vendor.id, "VERIFIED")} className="rounded-lg bg-[#FACC15] px-3 py-2.5 text-xs font-black disabled:opacity-50">{busy === vendor.id ? "Saving…" : "Approve merchant"}</button><button disabled={busy === vendor.id} onClick={() => void reviewVendor(vendor.id, "REJECTED")} className="rounded-lg border border-red-200 px-3 py-2.5 text-xs font-bold text-red-700 disabled:opacity-50">Reject</button></div></div>)}</div>}
        </section>
        <section className="rounded-2xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-black">Services & skills awaiting approval</h2><p className="mt-1 text-sm text-gray-500">Only verified vendors can submit. Approve each service before it becomes visible to customers.</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">{services.length} pending</span></div>
          {services.length === 0 ? <p className="mt-4 text-sm text-gray-500">There are no service listings awaiting review.</p> : <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{services.map(service => <article key={service.id} className="rounded-xl border border-gray-100 p-4"><div className="flex items-start justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-wide text-yellow-700">{service.category.name}</p><h3 className="mt-1 font-black">{service.title}</h3></div><span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800">Pending review</span></div><p className="mt-2 text-sm text-gray-600">{service.description || "No description supplied."}</p><p className="mt-3 text-sm font-bold">{service.basePrice ? money(service.basePrice) : "Price by quote"}</p><p className="mt-2 text-xs text-gray-500">{service.vendor.businessName} · {service.vendor.email || service.vendor.phone || "No contact"}</p>{service.serviceAreas?.length > 0 && <p className="mt-1 text-xs text-gray-500">Areas: {service.serviceAreas.join(", ")}</p>}<div className="mt-4 grid grid-cols-2 gap-2"><button disabled={busy === service.id} onClick={() => void reviewService(service.id, "ACTIVE")} className="rounded-lg bg-[#FACC15] px-3 py-2.5 text-xs font-black disabled:opacity-50">{busy === service.id ? "Saving…" : "Approve & publish"}</button><button disabled={busy === service.id} onClick={() => void reviewService(service.id, "REJECTED")} className="rounded-lg border border-red-200 px-3 py-2.5 text-xs font-bold text-red-700 disabled:opacity-50">Reject</button></div></article>)}</div>}
        </section>
        {summary && <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-5"><p className="text-xs text-gray-500">Total customer sales</p><p className="mt-2 text-2xl font-black">{money(summary.grossSales)}</p></div>
          <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-5"><p className="text-xs text-yellow-800">Aviritech fees earned</p><p className="mt-2 text-2xl font-black">{money(summary.commissionEarned)}</p></div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5"><p className="text-xs text-gray-500">Seller earnings after fees</p><p className="mt-2 text-2xl font-black">{money(summary.merchantNet)}</p></div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5"><p className="text-xs text-gray-500">Items sold</p><p className="mt-2 text-2xl font-black">{summary.paidOrderLines}</p></div>
        </section>}
        {loading ? <div className="rounded-2xl bg-white p-10 text-center text-sm text-gray-500">Loading products…</div> : products.length === 0 ? <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center"><h3 className="font-bold">Nothing to review here</h3><p className="mt-1 text-sm text-gray-500">Products submitted by sellers will appear here.</p></div> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{products.map((product) => <article key={product.id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"><div className="grid h-48 grid-cols-3 gap-1 bg-gray-100">{product.images.slice(0, 3).map((image, index) => <img key={image} src={resolveMediaUrl(image)} alt={`${product.title} photo ${index + 1}`} className="h-48 w-full object-cover" />)}{product.images.length === 0 && <div className="col-span-3 grid place-items-center text-sm text-gray-400">No photos added</div>}</div><div className="space-y-3 p-5"><div className="flex items-start justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-wide text-yellow-700">{product.category.name}</p><h3 className="mt-1 text-lg font-black">{product.title}</h3></div><span className="rounded-full bg-gray-100 px-3 py-1 text-[10px] font-bold">{product.status.replaceAll("_", " ")}</span></div><p className="text-sm leading-5 text-gray-600">{product.description || "No description provided."}</p><div className="flex items-center justify-between border-y border-gray-100 py-3"><span className="text-xl font-black">{money(product.price)}</span><span className="text-xs text-gray-500">{product.quantityAvailable} available</span></div><div><p className="text-sm font-bold">{product.vendor.businessName}</p><p className="text-xs text-gray-500">{product.vendor.email || "No email"} · {product.vendor.phone || "No phone"}</p></div>{status === "PENDING_REVIEW" && <div className="grid grid-cols-2 gap-2 pt-1"><button disabled={busy === product.id} onClick={() => void review(product.id, "ACTIVE")} className="rounded-xl bg-[#FACC15] px-3 py-3 text-sm font-black disabled:opacity-50">{busy === product.id ? "Saving…" : "Approve and show to customers"}</button><button disabled={busy === product.id} onClick={() => void review(product.id, "REJECTED")} className="rounded-xl border border-red-200 px-3 py-3 text-sm font-bold text-red-700 disabled:opacity-50">Reject</button></div>}</div></article>)}</div>}
      </div>
    </main>
  );
}
