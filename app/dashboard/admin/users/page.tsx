"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";

type UserRecord = {
  id: string;
  clerkId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  gender: string | null;
  phoneNumber: string | null;
  avatar: string | null;
  status: string;
  isVerified: boolean;
  isActive: boolean;
  organizationId: string | null;
  createdAt: string;
  updatedAt: string;
};

type UserListResponse = {
  success: boolean;
  data: {
    users: UserRecord[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  };
};

type UserDetailResponse = { success: boolean; data: UserRecord };

const dateLabel = (value?: string) => value
  ? new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
  : "Not available";

export default function AdminUsersPage() {
  const { getToken } = useAuth();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [selected, setSelected] = useState<UserRecord | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: "25" });
      if (search.trim()) params.set("search", search.trim());
      if (status !== "ALL") params.set("status", status);
      const response = await apiFetch<UserListResponse>(`/api/v1/users?${params.toString()}`, getToken);
      setUsers(response.data.users);
      setTotal(response.data.pagination.total);
      setTotalPages(Math.max(1, response.data.pagination.totalPages));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load users.");
    } finally {
      setLoading(false);
    }
  }, [getToken, page, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadUsers(); }, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadUsers, search]);

  const openUser = async (id: string) => {
    setDetailLoading(true);
    setError("");
    try {
      const response = await apiFetch<UserDetailResponse>(`/api/v1/users/${encodeURIComponent(id)}`, getToken);
      setSelected(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load this user.");
    } finally {
      setDetailLoading(false);
    }
  };

  const updateUser = async (changes: Partial<Pick<UserRecord, "isActive" | "isVerified" | "status">>) => {
    if (!selected) return;
    setSaving(true);
    setError("");
    try {
      const response = await apiFetch<UserDetailResponse>(`/api/v1/users/${encodeURIComponent(selected.id)}`, getToken, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      setSelected(response.data);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update this account.");
    } finally {
      setSaving(false);
    }
  };

  const deactivateUser = async () => {
    if (!selected || !window.confirm("Deactivate this user account? This does not delete the user's records.")) return;
    setSaving(true);
    setError("");
    try {
      await apiFetch(`/api/v1/users/${encodeURIComponent(selected.id)}`, getToken, { method: "DELETE" });
      setSelected(null);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to deactivate this account.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f7f5] px-4 py-6 text-slate-950 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-yellow-700">Administration</p>
            <h1 className="text-3xl font-black tracking-tight">User management</h1>
            <p className="mt-2 text-sm text-slate-500">Search accounts and inspect their registered profile information.</p>
          </div>
          <a href="/dashboard/admin" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">Back to overview</a>
        </div>

        {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search users</span>
              <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search name, email, phone, user ID or Clerk ID" className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition focus:border-yellow-400 focus:bg-white focus:ring-2 focus:ring-yellow-100" />
            </label>
            <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium outline-none focus:border-yellow-400">
              <option value="ALL">All account statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="PENDING">Pending</option>
            </select>
            <button onClick={() => void loadUsers()} className="h-12 rounded-xl bg-[#FACC15] px-5 text-sm font-bold text-slate-950 hover:bg-yellow-300">Refresh</button>
          </div>

          <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
            <span>{loading ? "Searching accounts…" : `${total.toLocaleString()} users found`}</span>
            <span>Organization-scoped results</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-3 py-3 font-semibold">User</th><th className="px-3 py-3 font-semibold">Phone</th><th className="px-3 py-3 font-semibold">Status</th><th className="px-3 py-3 font-semibold">Verification</th><th className="px-3 py-3 font-semibold">Joined</th><th className="px-3 py-3 text-right font-semibold">Profile</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? <tr><td colSpan={6} className="px-3 py-10 text-center text-slate-500">Loading users…</td></tr> :
                  users.length === 0 ? <tr><td colSpan={6} className="px-3 py-10 text-center text-slate-500">No matching users.</td></tr> :
                  users.map((item) => <tr key={item.id} className="hover:bg-yellow-50/40">
                    <td className="px-3 py-4">
                      <div className="flex items-center gap-3">
                        {item.avatar ? <img src={item.avatar} alt="" className="h-9 w-9 rounded-full object-cover" /> : <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-600">{(item.firstName?.[0] || item.email[0] || "U").toUpperCase()}</div>}
                        <div className="min-w-0"><p className="font-semibold text-slate-900">{[item.firstName, item.lastName].filter(Boolean).join(" ") || "Unnamed user"}</p><p className="max-w-[260px] truncate text-xs text-slate-500">{item.email}</p></div>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-slate-600">{item.phoneNumber || "—"}</td>
                    <td className="px-3 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.isActive && item.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{item.status || (item.isActive ? "ACTIVE" : "INACTIVE")}</span></td>
                    <td className="px-3 py-4 text-slate-600">{item.isVerified ? "Verified" : "Not verified"}</td>
                    <td className="px-3 py-4 text-slate-600">{dateLabel(item.createdAt)}</td>
                    <td className="px-3 py-4 text-right"><button onClick={() => void openUser(item.id)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold hover:border-yellow-400 hover:bg-yellow-50">View details</button></td>
                  </tr>)}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-500">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <button disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-40">Previous</button>
              <button disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-40">Next</button>
            </div>
          </div>
        </section>

        {(selected || detailLoading) && <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40" onClick={() => !saving && setSelected(null)}>
          <aside className="h-full w-full max-w-xl overflow-y-auto bg-white p-5 shadow-2xl sm:p-7" onClick={(event) => event.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-yellow-700">Account record</p><h2 className="mt-1 text-xl font-black">User details</h2></div><button onClick={() => setSelected(null)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">Close</button></div>
            {detailLoading || !selected ? <p className="py-12 text-center text-sm text-slate-500">Loading profile…</p> : <>
              <div className="mb-6 flex items-center gap-4">
                {selected.avatar ? <img src={selected.avatar} alt="" className="h-14 w-14 rounded-full object-cover" /> : <div className="flex h-14 w-14 items-center justify-center rounded-full bg-yellow-100 text-xl font-black">{(selected.firstName?.[0] || selected.email[0] || "U").toUpperCase()}</div>}
                <div className="min-w-0"><h3 className="truncate text-lg font-bold">{[selected.firstName, selected.lastName].filter(Boolean).join(" ") || "Unnamed user"}</h3><p className="truncate text-sm text-slate-500">{selected.email}</p></div>
              </div>
              <div className="mb-6 grid grid-cols-2 gap-3">
                {[
                  ["Account status", selected.status],
                  ["Active", selected.isActive ? "Yes" : "No"],
                  ["Verified", selected.isVerified ? "Yes" : "No"],
                  ["Gender", selected.gender || "Not provided"],
                  ["Phone", selected.phoneNumber || "Not provided"],
                  ["Organization ID", selected.organizationId || "Not assigned"],
                  ["Registered", dateLabel(selected.createdAt)],
                  ["Last updated", dateLabel(selected.updatedAt)],
                ].map(([label, value]) => <div key={label} className="min-w-0 rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 break-words text-sm font-semibold text-slate-900">{value}</p></div>)}
              </div>
              <div className="mb-6 rounded-xl border border-slate-200 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Application user ID</p><p className="mt-1 break-all font-mono text-xs">{selected.id}</p><p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Clerk user ID</p><p className="mt-1 break-all font-mono text-xs">{selected.clerkId}</p></div>
              <div className="space-y-3 border-t border-slate-100 pt-5">
                <p className="text-sm font-bold">Account controls</p>
                <div className="flex flex-wrap gap-2">
                  <button disabled={saving} onClick={() => void updateUser({ isActive: !selected.isActive, status: selected.isActive ? "INACTIVE" : "ACTIVE" })} className="rounded-lg bg-[#FACC15] px-4 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-50">{selected.isActive ? "Deactivate" : "Reactivate"}</button>
                  <button disabled={saving} onClick={() => void updateUser({ isVerified: !selected.isVerified })} className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold disabled:opacity-50">{selected.isVerified ? "Remove verified status" : "Mark as verified"}</button>
                  <button disabled={saving} onClick={() => void deactivateUser()} className="rounded-lg border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700 disabled:opacity-50">Deactivate record</button>
                </div>
                <p className="text-xs leading-5 text-slate-500">Changes use the existing users.update / users.delete permission checks. Deactivation preserves the user’s records.</p>
              </div>
            </>}
          </aside>
        </div>}
      </div>
    </main>
  );
}
