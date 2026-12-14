"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { LoadingScreen } from "@/components/shell/LoadingScreen";

export default function OwnerPropertyIoTPage() {
  const params = useParams<{ id: string }>();
  const { isLoaded, isSignedIn } = useAuth();
  const propertyId = params.id;

  if (!isLoaded || !isSignedIn) {
    return <LoadingScreen />;
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] px-4 py-8 text-slate-950 sm:px-6 lg:px-8">
      <section className="mx-auto max-w-5xl">
        <Link
          href="/dashboard/owner/properties"
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 transition hover:text-slate-950"
        >
          <span aria-hidden="true">←</span>
          Back to My Properties
        </Link>

        <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-slate-950 px-6 py-8 text-white sm:px-8">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-400">
              Aviritech PropTech
            </p>
            <h1 className="mt-3 text-3xl font-black tracking-tight">
              Property IoT Control Centre
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Smart-device monitoring and property automation for this property.
            </p>
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex items-start gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-yellow-400 text-xl" aria-hidden="true">
                ◉
              </span>
              <div>
                <h2 className="text-base font-black text-slate-950">
                  IoT device integration is not yet active
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-700">
                  This page is available, but no device gateway or verified device connection is configured here yet. Live readings and remote controls will appear after the property is connected to a supported IoT platform.
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Property reference</p>
                <p className="mt-2 break-all font-mono text-sm font-semibold text-slate-800">{propertyId}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Connection status</p>
                <p className="mt-2 text-sm font-bold text-amber-700">Not connected</p>
              </div>
            </div>

            <p className="mt-6 text-xs leading-5 text-slate-500">
              For safety, device controls are not displayed until device ownership, connectivity, permissions, and fail-safe limits can be verified.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
