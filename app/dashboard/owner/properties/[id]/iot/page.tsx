"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";
import { LoadingScreen } from "@/components/shell/LoadingScreen";

type PropertyRecord = {
  id: string;
  title?: string | null;
  name?: string | null;
  status?: string | null;
  propertyType?: string | null;
  address?: {
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
  } | null;
};

type PropertyResponse = {
  success: boolean;
  data: PropertyRecord;
};

const deviceGroups = [
  { name: "Lighting", detail: "Smart switches, bulbs and lighting circuits", icon: "✳" },
  { name: "Climate", detail: "Air conditioning, thermostats and ventilation", icon: "◌" },
  { name: "Security", detail: "Cameras, smart locks and motion sensors", icon: "⌑" },
  { name: "Power", detail: "Meters, inverters, batteries and energy sensors", icon: "ϟ" },
  { name: "Water", detail: "Pumps, tanks, leak and flow sensors", icon: "⌁" },
  { name: "Environment", detail: "Temperature, humidity and air-quality sensors", icon: "◎" },
];

export default function OwnerPropertyIoTPage() {
  const params = useParams<{ id: string }>();
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const propertyId = params.id;
  const [property, setProperty] = useState<PropertyRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProperty = useCallback(async () => {
    if (!isLoaded || !isSignedIn || !propertyId) return;
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch<PropertyResponse>(
        `/api/v1/properties/${encodeURIComponent(propertyId)}`,
        getToken,
      );
      setProperty(response.data);
    } catch (err) {
      setProperty(null);
      setError(err instanceof Error ? err.message : "Unable to load property details.");
    } finally {
      setLoading(false);
    }
  }, [getToken, isLoaded, isSignedIn, propertyId]);

  useEffect(() => {
    void loadProperty();
  }, [loadProperty]);

  if (!isLoaded || !isSignedIn || loading) return <LoadingScreen />;

  const propertyName = property?.title || property?.name || "Your property";
  const address = [
    property?.address?.addressLine1,
    property?.address?.city,
    property?.address?.state,
  ].filter(Boolean).join(", ");

  return (
    <main className="min-h-screen bg-[#f5f5f2] px-4 py-6 text-slate-950 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/dashboard/owner/properties" className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 transition hover:text-slate-950">
          <span aria-hidden="true">←</span> Back to My Properties
        </Link>

        <section className="mt-5 overflow-hidden rounded-[28px] bg-[#101114] text-white shadow-xl">
          <div className="relative px-6 py-8 sm:px-9 sm:py-10">
            <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full border border-yellow-400/20" />
            <div className="pointer-events-none absolute -right-2 -top-14 h-52 w-52 rounded-full border border-yellow-400/15" />
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.22em] text-yellow-400">
                  <span className="h-2 w-2 rounded-full bg-yellow-400" /> Aviritech PropTech · Property systems
                </div>
                <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">IoT Control Centre</h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                  Monitor connected building systems and manage approved smart devices from one property workspace.
                </p>
                <div className="mt-5">
                  <p className="text-lg font-bold">{propertyName}</p>
                  <p className="mt-1 text-sm text-slate-400">{address || "Property address not available"}</p>
                </div>
              </div>
              <div className="flex w-fit items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3">
                <span className="relative flex h-3 w-3">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400/30" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-400" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Gateway status</p>
                  <p className="mt-0.5 text-sm font-bold text-amber-300">Not connected</p>
                </div>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 border-t border-white/10 sm:grid-cols-4">
            {[
              ["Connected devices", "0", "No devices registered"],
              ["Live readings", "—", "Awaiting gateway"],
              ["Active automations", "0", "None configured"],
              ["System alerts", "—", "Monitoring unavailable"],
            ].map(([label, value, note]) => (
              <div key={label} className="border-r border-white/10 px-5 py-4 last:border-r-0 sm:px-7">
                <p className="text-xs font-semibold text-slate-400">{label}</p>
                <p className="mt-1 text-2xl font-black">{value}</p>
                <p className="mt-1 text-[11px] text-slate-500">{note}</p>
              </div>
            ))}
          </div>
        </section>

        {error && (
          <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
            <p>{error}</p>
            <button onClick={() => void loadProperty()} className="rounded-xl border border-red-300 px-4 py-2 font-bold hover:bg-red-100">Retry property details</button>
          </div>
        )}

        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.8fr)]">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Device inventory</p>
                <h2 className="mt-2 text-xl font-black">Building systems</h2>
                <p className="mt-1 text-sm text-slate-500">Supported device categories for this property.</p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-500">0 devices connected</span>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {deviceGroups.map((group) => (
                <div key={group.name} className="flex min-h-[104px] items-start gap-3 rounded-2xl border border-slate-200 p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-yellow-100 text-xl font-black text-slate-900">{group.icon}</span>
                  <div className="min-w-0">
                    <p className="font-bold">{group.name}</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">{group.detail}</p>
                    <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Awaiting connection</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <aside className="space-y-5">
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Connection setup</p>
              <h2 className="mt-2 text-xl font-black">Connect a device gateway</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                A supported gateway is required before devices can report readings or receive commands.
              </p>
              <ol className="mt-5 space-y-3">
                {[
                  ["01", "Verify ownership", "Confirm the gateway and devices belong to this property."],
                  ["02", "Register gateway", "Configure a supported platform and its secure connection."],
                  ["03", "Authorize devices", "Approve each device and the actions it is allowed to perform."],
                  ["04", "Set safety limits", "Define operating boundaries, manual override and fail-safe behaviour."],
                ].map(([number, title, detail]) => (
                  <li key={number} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-black text-slate-600">{number}</span>
                    <div><p className="text-sm font-bold">{title}</p><p className="mt-0.5 text-xs leading-5 text-slate-500">{detail}</p></div>
                  </li>
                ))}
              </ol>
              <a href="#safety" className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-yellow-400 px-4 py-3 text-sm font-black text-slate-950 transition hover:bg-yellow-300">
                Review connection requirements
              </a>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Optional add-on</p>
                <span className="rounded-full bg-yellow-100 px-2.5 py-1 text-[10px] font-black uppercase text-slate-800">Separate service</span>
              </div>
              <h2 className="mt-2 text-lg font-black">Aviritech Energy Intelligence</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Advanced energy insights and optimization are provided by a separate subscription. They are not required to use this PropTech device workspace.
              </p>
              <p className="mt-3 text-xs font-semibold text-slate-500">Activation and subscription pricing are managed separately.</p>
            </section>
          </aside>
        </div>

        <section id="safety" className="mt-5 rounded-3xl border border-amber-200 bg-amber-50 p-5 sm:p-7">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-yellow-400 text-lg font-black text-slate-950">!</span>
            <div>
              <h2 className="font-black">Safety and access controls</h2>
              <p className="mt-1 max-w-4xl text-sm leading-6 text-slate-700">
                Device controls remain locked until ownership, gateway connectivity and device permissions are verified. Any future automation must enforce owner-approved operating limits, audit every command, provide a manual override and fail safely if connectivity is lost. No live readings or device actions are available yet.
              </p>
            </div>
          </div>
        </section>

        <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>Property reference: <strong className="break-all font-mono text-slate-700">{propertyId}</strong></span>
          <span>Workspace status: <strong className="text-amber-700">Awaiting gateway integration</strong></span>
        </div>
      </div>
    </main>
  );
}
