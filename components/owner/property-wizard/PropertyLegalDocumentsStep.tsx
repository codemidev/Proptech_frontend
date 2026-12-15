"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Loader2, Upload } from "lucide-react";
import { apiFetch, type GetToken } from "@/lib/api";

type LegalDocument = {
  id: string; type: string; title: string; fileUrl: string;
  version: number; isVerified: boolean; createdAt: string;
};
type ApiResponse<T> = { success: boolean; data: T; message?: string };

const documentTypes = [
  { value: "C_OF_O", label: "Certificate of Occupancy (C of O)" },
  { value: "GOVERNORS_CONSENT", label: "Governor's Consent" },
  { value: "DEED_OF_ASSIGNMENT", label: "Deed of Assignment" },
  { value: "SURVEY_PLAN", label: "Survey Plan" },
  { value: "BUILDING_APPROVAL", label: "Building / Planning Approval" },
  { value: "GAZETTE", label: "Gazette" },
  { value: "EXCISION", label: "Excision" },
  { value: "VALUATION_REPORT", label: "Valuation Report" },
  { value: "LEGAL_OPINION", label: "Legal Opinion" },
  { value: "PROPERTY_AGREEMENT", label: "Property Agreement" },
  { value: "RECEIPT", label: "Purchase Receipt" },
  { value: "INVOICE", label: "Invoice" },
  { value: "OTHER", label: "Other Title / Ownership Evidence" },
];

export function PropertyLegalDocumentsStep({
  propertyId, getToken, onDocumentsChange,
}: {
  propertyId: string | null;
  getToken: GetToken;
  onDocumentsChange: (types: string[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<LegalDocument[]>([]);
  const [type, setType] = useState("SURVEY_PLAN");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const loadDocuments = useCallback(async () => {
    if (!propertyId) {
      setDocuments([]);
      onDocumentsChange([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await apiFetch<ApiResponse<LegalDocument[]>>(
        `/api/v1/properties/${propertyId}/documents`, getToken,
      );
      const items = Array.isArray(response.data) ? response.data : [];
      setDocuments(items);
      onDocumentsChange(items.map((item) => item.type));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load property documents");
    } finally {
      setLoading(false);
    }
  }, [propertyId, getToken, onDocumentsChange]);

  useEffect(() => { void loadDocuments(); }, [loadDocuments]);

  async function uploadDocument() {
    if (!propertyId) return setError("Save the property details before uploading documents.");
    if (!file) return setError("Choose a document to upload.");
    if (file.size <= 0 || file.size > 100 * 1024 * 1024) {
      return setError("Choose a non-empty file no larger than 100 MB.");
    }
    const allowed = [
      "application/pdf", "image/jpeg", "image/png", "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (!allowed.includes(file.type)) return setError("Upload a PDF, JPG, PNG or Word document.");

    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", type);
      if (title.trim()) formData.append("title", title.trim());
      await apiFetch(`/api/v1/properties/${propertyId}/documents`, getToken, {
        method: "POST", body: formData,
      });
      setFile(null);
      setTitle("");
      if (inputRef.current) inputRef.current.value = "";
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to upload legal document");
    } finally {
      setUploading(false);
    }
  }

  const hasSurveyPlan = documents.some((item) => item.type === "SURVEY_PLAN");
  const hasTitleEvidence = documents.some((item) =>
    ["C_OF_O", "DEED_OF_ASSIGNMENT", "GAZETTE", "EXCISION", "OTHER"].includes(item.type),
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Legal & Ownership Documents</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Upload the documents needed to verify ownership of this property for sale. Files are stored privately and shared only with authorised property reviewers.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={`rounded-xl border p-4 ${hasSurveyPlan ? "border-green-200 bg-green-50" : "border-amber-200 bg-amber-50"}`}>
          <p className="text-sm font-semibold text-slate-900">Survey plan</p>
          <p className="mt-1 text-xs text-slate-600">{hasSurveyPlan ? "Uploaded" : "Required before sale submission"}</p>
        </div>
        <div className={`rounded-xl border p-4 ${hasTitleEvidence ? "border-green-200 bg-green-50" : "border-amber-200 bg-amber-50"}`}>
          <p className="text-sm font-semibold text-slate-900">Root-of-title evidence</p>
          <p className="mt-1 text-xs text-slate-600">{hasTitleEvidence ? "Uploaded" : "Upload at least one title / ownership document"}</p>
        </div>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-xl bg-yellow-100 p-2"><FileText size={20} /></div>
          <div><h3 className="font-semibold text-slate-900">Upload property documents</h3><p className="text-xs text-slate-500">PDF, JPG, PNG or Word · Maximum 100 MB per file</p></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">Document category
            <select value={type} onChange={(event) => setType(event.target.value)} disabled={uploading}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm">
              {documentTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Document name (optional)
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={180}
              placeholder="e.g. Registered title deed" disabled={uploading}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm" />
          </label>
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input ref={inputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,application/pdf,image/jpeg,image/png"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)} disabled={uploading}
            className="block min-w-0 flex-1 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-medium" />
          <button type="button" onClick={uploadDocument} disabled={uploading || !file}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-yellow-400 px-5 py-3 text-sm font-bold text-slate-900 disabled:opacity-50">
            {uploading ? <Loader2 size={17} className="animate-spin" /> : <Upload size={17} />}
            {uploading ? "Uploading..." : "Upload document"}
          </button>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-semibold text-slate-900">Uploaded documents</h3>
        {loading ? (
          <div className="flex items-center gap-2 py-5 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" /> Loading documents...</div>
        ) : documents.length === 0 ? (
          <p className="py-5 text-sm text-slate-500">No legal documents uploaded yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {documents.map((document) => (
              <li key={document.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{document.title}</p>
                  <p className="mt-1 text-xs text-slate-500">{documentTypes.find((item) => item.value === document.type)?.label ?? document.type} · {document.isVerified ? "Verified" : "Awaiting verification"}</p>
                </div>
                <a href={document.fileUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-slate-700 underline">View file</a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
