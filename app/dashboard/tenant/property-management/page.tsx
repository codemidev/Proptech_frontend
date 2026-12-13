"use client";

import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { BellRing, CalendarCheck, MessageCircle, ShieldAlert, Wrench, Zap } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { TopAppBar } from "@/components/shell/TopAppBar";
import { tenantBtn, tenantCard } from "@/components/tenant/ui";
import { VisitorAccessPanel } from "@/components/tenant/VisitorAccessPanel";

type ManagedLease = {
  id: string;
  leaseNumber: string;
  status: string;
  startDate: string;
  endDate: string;
  property: { id: string; title: string; address?: { addressLine1: string } | null };
};

type LeasesResponse = { success: boolean; data: ManagedLease[] | null };

const availableActions = [
  { href: "/dashboard/tenant/maintenance/new", label: "Maintenance", detail: "Report a problem and track repair progress.", icon: Wrench },
  { href: "/dashboard/tenant/inspections", label: "Inspections", detail: "View and manage property inspection appointments.", icon: CalendarCheck },
  { href: "/dashboard/tenant/utilities", label: "Utilities", detail: "Manage supported utility payments and services.", icon: Zap },
];

const plannedActions = [
  { label: "Estate community", detail: "Connect with verified residents in your estate.", icon: MessageCircle },
  { label: "Security assistance", detail: "Contact estate security and record an incident.", icon: ShieldAlert },
  { label: "Estate announcements", detail: "Receive notices from your estate management.", icon: BellRing },
];

function TenantPropertyManagementContent() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedLeaseId = searchParams.get("leaseId");
  const [leases, setLeases] = useState<ManagedLease[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.replace("/sign-in");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const response = await apiFetch<LeasesResponse>("/api/v1/leases/me/confirmed", getToken);
        if (!cancelled) setLeases(response.data ?? []);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load your active tenancies.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isLoaded, isSignedIn, getToken, router, reloadKey]);

  const activeLease = leases.find((lease) => lease.id === requestedLeaseId) ?? leases[0];

  return (
    <>
      <TopAppBar title="Property Management" />
      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 pb-28 pt-5">
        <section>
          <p className="text-sm font-semibold text-[#1A3C6E] dark:text-[#FACC15]">YOUR HOME, CONNECTED</p>
          <h1 className="mt-1 text-2xl font-semibold text-[#111827] dark:text-white">Property Management</h1>
          <p className="mt-2 text-sm leading-6 text-[#667085] dark:text-gray-300">Manage day-to-day services for your active rental and stay informed about your estate.</p>
        </section>

        {loading ? (
          <div className={`${tenantCard} animate-pulse p-5 dark:border-gray-700 dark:bg-gray-900`}>
            <div className="h-4 w-2/5 rounded bg-gray-200 dark:bg-gray-700" />
            <div className="mt-3 h-3 w-3/5 rounded bg-gray-100 dark:bg-gray-800" />
          </div>
        ) : error ? (
          <div className={`${tenantCard} p-5 dark:border-gray-700 dark:bg-gray-900`}>
            <p className="text-sm text-red-600">{error}</p>
            <button type="button" onClick={() => { setError(""); setLoading(true); setReloadKey((key) => key + 1); }} className="mt-3 text-sm font-semibold underline">Retry</button>
          </div>
        ) : !activeLease ? (
          <div className={`${tenantCard} p-6 text-center dark:border-gray-700 dark:bg-gray-900`}>
            <h2 className="font-semibold text-[#111827] dark:text-white">No active tenancy</h2>
            <p className="mt-2 text-sm text-[#667085] dark:text-gray-300">Property Management is available after your rent and tenancy contract are confirmed.</p>
            <Link href="/dashboard/tenant/properties" className={tenantBtn("outline", "mt-4")}>Back to My Properties</Link>
          </div>
        ) : (
          <>
            <section className={`${tenantCard} p-4 dark:border-gray-700 dark:bg-gray-900`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-[#667085] dark:text-gray-400">Active tenancy</p>
                  <h2 className="mt-1 font-semibold text-[#111827] dark:text-white">{activeLease.property.title}</h2>
                  {activeLease.property.address?.addressLine1 && <p className="mt-1 text-sm text-[#667085] dark:text-gray-300">{activeLease.property.address.addressLine1}</p>}
                  <p className="mt-2 text-xs text-[#667085] dark:text-gray-400">Lease {activeLease.leaseNumber}</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">ACTIVE</span>
              </div>
              {leases.length > 1 && (
                <label className="mt-4 block text-xs font-medium text-[#667085] dark:text-gray-300">
                  Choose another active rental
                  <select value={activeLease.id} onChange={(event) => router.replace(`/dashboard/tenant/property-management?leaseId=${encodeURIComponent(event.target.value)}`)} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white">
                    {leases.map((lease) => <option key={lease.id} value={lease.id}>{lease.property.title} · {lease.leaseNumber}</option>)}
                  </select>
                </label>
              )}
            </section>

            <section>
              <h2 className="text-lg font-semibold text-[#111827] dark:text-white">Home services</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {availableActions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <Link key={action.href} href={action.href === "/dashboard/tenant/maintenance/new" ? `${action.href}?leaseId=${encodeURIComponent(activeLease.id)}` : action.href} className={`${tenantCard} flex items-start gap-3 p-4 transition hover:border-[#FACC15] dark:border-gray-700 dark:bg-gray-900`}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FACC15]/20 text-[#1A3C6E] dark:text-[#FACC15]"><Icon size={19} /></span>
                      <span><span className="block font-semibold text-[#111827] dark:text-white">{action.label}</span><span className="mt-1 block text-sm leading-5 text-[#667085] dark:text-gray-300">{action.detail}</span></span>
                    </Link>
                  );
                })}
              </div>
            </section>

            <VisitorAccessPanel leaseId={activeLease.id} />

            <section>
              <h2 className="text-lg font-semibold text-[#111827] dark:text-white">Estate community & safety</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {plannedActions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <div key={action.label} aria-disabled="true" className={`${tenantCard} flex items-start gap-3 p-4 opacity-75 dark:border-gray-700 dark:bg-gray-900`}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-300"><Icon size={19} /></span>
                      <span><span className="flex flex-wrap items-center gap-2 font-semibold text-[#111827] dark:text-white">{action.label}<span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-600 dark:bg-gray-800 dark:text-gray-300">Coming soon</span></span><span className="mt-1 block text-sm leading-5 text-[#667085] dark:text-gray-300">{action.detail}</span></span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-xs leading-5 text-[#667085] dark:text-gray-400">Resident chat, emergency security assistance and estate announcements still require their estate-management integrations. Visitor passes can be issued above and verified by assigned estate security staff; verification attempts are recorded in the estate security check-in history.</p>
            </section>
          </>
        )}
      </main>
    </>
  );
}


export default function TenantPropertyManagementPage() {
  return (
    <Suspense fallback={<><TopAppBar title="Property Management" /><main className="mx-auto w-full max-w-3xl px-4 py-8 text-center text-sm text-[#667085]">Loading property management...</main></>}>
      <TenantPropertyManagementContent />
    </Suspense>
  );
}
