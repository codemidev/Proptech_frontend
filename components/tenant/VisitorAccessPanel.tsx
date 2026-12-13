"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";
import { tenantBtn, tenantCard } from "@/components/tenant/ui";

type VisitorPass = {
  id: string;
  visitorName: string;
  visitorPhone: string | null;
  purpose: string | null;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
};

type VisitorPassListResponse = { success: boolean; data: VisitorPass[] };
type VisitorPassCreateResponse = {
  success: boolean;
  data: VisitorPass & { accessCode: string };
};

export function VisitorAccessPanel({ leaseId }: { leaseId: string }) {
  const { getToken } = useAuth();
  const activeLeaseIdRef = useRef(leaseId);
  activeLeaseIdRef.current = leaseId;
  const [passes, setPasses] = useState<VisitorPass[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [visitorName, setVisitorName] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [purpose, setPurpose] = useState("");
  const [expiryHours, setExpiryHours] = useState("24");
  const [createdCode, setCreatedCode] = useState("");

  async function refresh(requestLeaseId = leaseId) {
    const response = await apiFetch<VisitorPassListResponse>(
      `/api/v1/visitor-access/${encodeURIComponent(requestLeaseId)}`,
      getToken,
    );
    if (activeLeaseIdRef.current === requestLeaseId) setPasses(response.data ?? []);
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setPasses([]);
    setCreatedCode("");
    apiFetch<VisitorPassListResponse>(
      `/api/v1/visitor-access/${encodeURIComponent(leaseId)}`,
      getToken,
    ).then((response) => {
      if (!cancelled) setPasses(response.data ?? []);
    }).catch((err) => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load visitor passes.");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [leaseId, getToken]);

  async function createPass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requestLeaseId = leaseId;
    setBusy(true);
    setError("");
    setCreatedCode("");
    try {
      const response = await apiFetch<VisitorPassCreateResponse>(
        `/api/v1/visitor-access/${encodeURIComponent(requestLeaseId)}`,
        getToken,
        {
          method: "POST",
          body: JSON.stringify({
            visitorName,
            visitorPhone: visitorPhone || undefined,
            purpose: purpose || undefined,
            expiresAt: new Date(Date.now() + Number(expiryHours) * 60 * 60 * 1000).toISOString(),
          }),
        },
      );
      if (activeLeaseIdRef.current !== requestLeaseId) return;
      setCreatedCode(response.data.accessCode);
      setVisitorName("");
      setVisitorPhone("");
      setPurpose("");
      await refresh(requestLeaseId);
    } catch (err) {
      if (activeLeaseIdRef.current === requestLeaseId) {
        setError(err instanceof Error ? err.message : "Unable to create visitor pass.");
      }
    } finally {
      if (activeLeaseIdRef.current === requestLeaseId) setBusy(false);
    }
  }

  async function revokePass(passId: string) {
    const requestLeaseId = leaseId;
    setBusy(true);
    setError("");
    try {
      await apiFetch(
        `/api/v1/visitor-access/${encodeURIComponent(requestLeaseId)}/${encodeURIComponent(passId)}`,
        getToken,
        { method: "DELETE" },
      );
      if (activeLeaseIdRef.current === requestLeaseId) await refresh(requestLeaseId);
    } catch (err) {
      if (activeLeaseIdRef.current === requestLeaseId) {
        setError(err instanceof Error ? err.message : "Unable to revoke visitor pass.");
      }
    } finally {
      if (activeLeaseIdRef.current === requestLeaseId) setBusy(false);
    }
  }

  return (
    <section className={`${tenantCard} space-y-4 p-4 dark:border-gray-700 dark:bg-gray-900`}>
      <div>
        <h2 className="text-lg font-semibold text-[#111827] dark:text-white">Visitor access</h2>
        <p className="mt-1 text-sm text-[#667085] dark:text-gray-300">Create a time-limited visitor pass for this active rental. The access code is shown once, so share it securely with your guest.</p>
      </div>
      <form onSubmit={createPass} className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-[#344054] dark:text-gray-200">
          Visitor name
          <input required minLength={2} maxLength={120} value={visitorName} onChange={(event) => setVisitorName(event.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white" />
        </label>
        <label className="text-sm font-medium text-[#344054] dark:text-gray-200">
          Phone number (optional)
          <input maxLength={30} value={visitorPhone} onChange={(event) => setVisitorPhone(event.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white" />
        </label>
        <label className="text-sm font-medium text-[#344054] dark:text-gray-200">
          Visit purpose (optional)
          <input maxLength={240} value={purpose} onChange={(event) => setPurpose(event.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white" />
        </label>
        <label className="text-sm font-medium text-[#344054] dark:text-gray-200">
          Pass validity
          <select value={expiryHours} onChange={(event) => setExpiryHours(event.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white">
            <option value="1">1 hour</option>
            <option value="2">2 hours</option>
            <option value="6">6 hours</option>
            <option value="12">12 hours</option>
            <option value="24">24 hours</option>
            <option value="48">48 hours</option>
            <option value="168">7 days</option>
          </select>
        </label>
        <button type="submit" disabled={busy || !visitorName.trim()} className={tenantBtn("primary", "w-full justify-center sm:col-span-2")}>
          {busy ? "Please wait..." : "Create visitor pass"}
        </button>
      </form>

      {createdCode && (
        <div className="rounded-xl border border-[#FACC15] bg-[#FACC15]/10 p-3 dark:bg-[#FACC15]/5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#1A3C6E] dark:text-[#FACC15]">Your visitor access code — shown once</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <code className="text-lg font-bold tracking-[0.16em] text-[#1A3C6E] dark:text-white">{createdCode}</code>
            <button type="button" onClick={() => navigator.clipboard?.writeText(createdCode)} className="text-sm font-semibold underline text-[#1A3C6E] dark:text-[#FACC15]">Copy code</button>
          </div>
          <p className="mt-2 text-xs text-[#667085] dark:text-gray-300">Keep this code private. Assigned estate security staff can verify it at the gate. Creating a pass does not send a notification to security.</p>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="border-t border-gray-100 pt-3 dark:border-gray-800">
        <h3 className="text-sm font-semibold text-[#111827] dark:text-white">Issued passes</h3>
        {loading ? <p className="mt-2 text-sm text-[#667085] dark:text-gray-400">Loading passes...</p> : passes.length === 0 ? <p className="mt-2 text-sm text-[#667085] dark:text-gray-400">No visitor passes issued for this rental.</p> : (
          <div className="mt-2 space-y-2">
            {passes.map((pass) => {
              const expired = new Date(pass.expiresAt).getTime() <= Date.now();
              const inactive = Boolean(pass.revokedAt) || expired;
              return (
                <div key={pass.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 p-3 dark:border-gray-800">
                  <div className="min-w-0">
                    <p className="font-medium text-[#111827] dark:text-white">{pass.visitorName}</p>
                    <p className="mt-0.5 text-xs text-[#667085] dark:text-gray-400">{pass.visitorPhone || "No phone"} · Expires {new Date(pass.expiresAt).toLocaleString()}</p>
                    {pass.purpose && <p className="mt-0.5 text-xs text-[#667085] dark:text-gray-400">{pass.purpose}</p>}
                    <p className={`mt-1 text-xs font-semibold ${inactive ? "text-gray-500" : "text-emerald-700 dark:text-emerald-400"}`}>{pass.revokedAt ? "REVOKED" : expired ? "EXPIRED" : "ACTIVE"}</p>
                  </div>
                  {!inactive && <button type="button" disabled={busy} onClick={() => revokePass(pass.id)} className="text-sm font-semibold text-red-600 underline disabled:opacity-50">Revoke</button>}
                </div>
              );
            })}
          </div>
        )}
      </div>
      <p className="text-xs leading-5 text-[#667085] dark:text-gray-400">Passes expire automatically and can be revoked here. Share the code with your guest; security must verify it at the gate before entry.</p>
    </section>
  );
}
