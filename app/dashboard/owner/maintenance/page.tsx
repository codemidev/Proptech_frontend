"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ClipboardList, RefreshCw, Wrench } from "lucide-react";
import { apiFetch } from "@/lib/api";

type MaintenanceStatus = "OPEN" | "ASSIGNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
type MaintenanceRequest = {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  priority: "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY";
  status: MaintenanceStatus;
  createdAt: string;
  property: { id: string; title: string; propertyCode: string };
  requester: { id: string; firstName: string | null; lastName: string | null; email: string };
  assignedTo: { id: string; firstName: string | null; lastName: string | null } | null;
  workOrders: { id: string; status: MaintenanceStatus; scheduledAt: string | null; completedAt: string | null }[];
};
type Response = { success: boolean; data: MaintenanceRequest[] };

const statusLabels: Record<MaintenanceStatus, string> = {
  OPEN: "Awaiting provider",
  ASSIGNED: "Provider assigned",
  IN_PROGRESS: "In progress",
  ON_HOLD: "On hold",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const statusStyles: Record<MaintenanceStatus, string> = {
  OPEN: "bg-amber-100 text-amber-900",
  ASSIGNED: "bg-blue-100 text-blue-900",
  IN_PROGRESS: "bg-indigo-100 text-indigo-900",
  ON_HOLD: "bg-orange-100 text-orange-900",
  COMPLETED: "bg-emerald-100 text-emerald-900",
  CANCELLED: "bg-rose-100 text-rose-900",
};

const priorityStyles = {
  LOW: "text-slate-500",
  MEDIUM: "text-slate-700",
  HIGH: "text-orange-700",
  EMERGENCY: "text-rose-700",
};

export default function OwnerMaintenancePage() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadRequests = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const result = await apiFetch<Response>("/api/v1/maintenance-requests/owner", getToken);
      setRequests(result.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load property maintenance requests.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getToken]);

  useEffect(() => {
    if (isLoaded && isSignedIn) void loadRequests();
  }, [isLoaded, isSignedIn, loadRequests]);

  const activeCount = requests.filter((item) => !["COMPLETED", "CANCELLED"].includes(item.status)).length;
  const emergencyCount = requests.filter((item) => item.priority === "EMERGENCY" && !["COMPLETED", "CANCELLED"].includes(item.status)).length;

  return (
    <main className="min-h-screen bg-[#F7F7F5] text-[#151515] dark:bg-black dark:text-white">
      <header className="border-b border-black/10 bg-white dark:border-white/10 dark:bg-[#090909]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/dashboard/owner" className="inline-flex items-center gap-2 text-sm font-semibold text-black/65 hover:text-black dark:text-white/70 dark:hover:text-white">
            <ArrowLeft size={17} /> Owner dashboard
          </Link>
          <Link href="/dashboard/owner/properties" className="inline-flex items-center gap-2 text-sm font-bold text-black hover:underline dark:text-[#FACC15]">
            My properties <ArrowRight size={15} />
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:py-10">
        <section className="rounded-3xl bg-[#111111] px-6 py-7 text-white sm:px-9">
          <p className="text-xs font-black uppercase tracking-[.2em] text-[#FACC15]">Owner workspace</p>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Property maintenance</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">Review requests raised by you and your tenants, follow provider assignments, and monitor work through completion.</p>
            </div>
            <Link href="/dashboard/owner/properties" className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-4 py-3 text-sm font-black text-black hover:bg-[#F5C518]">
              Request maintenance <Wrench size={16} />
            </Link>
          </div>
        </section>

        <section className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#111111]">
            <p className="text-xs font-semibold text-black/50 dark:text-white/50">Total requests</p>
            <p className="mt-1 text-2xl font-black tabular-nums">{requests.length}</p>
          </div>
          <div className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#111111]">
            <p className="text-xs font-semibold text-black/50 dark:text-white/50">Active work</p>
            <p className="mt-1 text-2xl font-black tabular-nums">{activeCount}</p>
          </div>
          <div className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#111111]">
            <p className="text-xs font-semibold text-black/50 dark:text-white/50">Emergency</p>
            <p className="mt-1 text-2xl font-black tabular-nums text-rose-600">{emergencyCount}</p>
          </div>
        </section>

        <section className="mt-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black">Maintenance requests</h2>
              <p className="mt-1 text-sm text-black/55 dark:text-white/55">Only requests attached to properties you own are shown.</p>
            </div>
            <button type="button" onClick={() => void loadRequests(true)} disabled={refreshing || loading} className="inline-flex items-center gap-2 rounded-xl border border-black/15 bg-white px-3 py-2 text-sm font-bold disabled:opacity-50 dark:border-white/15 dark:bg-[#111111]">
              <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /> Refresh
            </button>
          </div>

          {loading ? (
            <div className="mt-4 rounded-2xl border border-black/10 bg-white p-8 text-center text-sm text-black/50 dark:border-white/10 dark:bg-[#111111] dark:text-white/50">Loading maintenance requests…</div>
          ) : error ? (
            <div role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
              {error}
              <button type="button" onClick={() => void loadRequests()} className="ml-3 font-bold underline">Try again</button>
            </div>
          ) : requests.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-black/20 bg-white p-9 text-center dark:border-white/20 dark:bg-[#111111]">
              <ClipboardList size={30} className="mx-auto text-black/35 dark:text-white/35" />
              <h3 className="mt-3 font-bold">No maintenance requests yet</h3>
              <p className="mt-1 text-sm text-black/55 dark:text-white/55">Requests you submit or your tenants submit for your properties will appear here.</p>
              <Link href="/dashboard/owner/properties" className="mt-4 inline-flex rounded-xl bg-[#FACC15] px-4 py-2.5 text-sm font-black text-black">Open my properties</Link>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {requests.map((request) => (
                <article key={request.id} className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#111111] sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-black">{request.title}</h3>
                      <p className="mt-1 text-xs text-black/55 dark:text-white/55">{request.property.title} · {request.property.propertyCode}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusStyles[request.status]}`}>{statusLabels[request.status]}</span>
                  </div>
                  {request.description && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-black/70 dark:text-white/70">{request.description}</p>}
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-black/5 pt-3 text-xs dark:border-white/10">
                    <span>Category: <strong>{request.category || "General"}</strong></span>
                    <span>Priority: <strong className={priorityStyles[request.priority]}>{request.priority}</strong></span>
                    <span>Raised by: <strong>{[request.requester.firstName, request.requester.lastName].filter(Boolean).join(" ") || request.requester.email}</strong></span>
                    <span>Submitted: <strong>{new Date(request.createdAt).toLocaleString()}</strong></span>
                    {request.assignedTo && <span>Assigned to: <strong>{[request.assignedTo.firstName, request.assignedTo.lastName].filter(Boolean).join(" ")}</strong></span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
