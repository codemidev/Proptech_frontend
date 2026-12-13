import { apiFetch, type GetToken } from "@/lib/api";

export async function ensureApplicationIdentity(getToken: GetToken) {
  try {
    await apiFetch("/api/v1/me", getToken);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message !== "Application user not found") throw error;
    await apiFetch("/api/v1/auth/identity", getToken, { method: "POST" });
  }
}
