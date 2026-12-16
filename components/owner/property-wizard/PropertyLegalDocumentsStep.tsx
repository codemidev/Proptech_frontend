"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, FileText, Loader2, Upload } from "lucide-react";
import { apiFetch, type GetToken } from "@/lib/api";

type LegalDocument = {
  id: string;
  type: string;
  title: string;
  fileUrl: string;
  version: number;
  isVerified: boolean;
  createdAt: string;
};
type ApiResponse<T> = { success: boolean; data: T; message?: string };

const documentTypes = [
  { value: "C_OF_O", label: "Certificate of Occupancy (C of O)" },
  { value: "GOVERNORS_CONSENT", label: "Governor's Consent" },
  { value: "DEED_OF_ASSIGNMENT", label: "Registered Deed of Assignment / Transfer" },
  { value: "SURVEY_PLAN", label: "Registered Survey Plan" },
  { value: "BUILDING_APPROVAL", label: "Approved Building / Planning Documents" },
  { value: "GAZETTE", label: "Gazette" },
  { value: "EXCISION", label: "Excision Evidence" },
  { value: "VALUATION_REPORT", label: "Property Valuation Report" },
  { value: "LEGAL_OPINION", label: "Solicitor's Title / Search Report" },
  { value: "PROPERTY_AGREEMENT", label: "Sale and Purchase Agreement" },
  { value: "RECEIPT", label: "Purchase / Government Payment Receipt" },
  { value: "INVOICE", label: "Invoice / Demand Notice" },
  { value: "OTHER", label: "Other Supporting / Ownership Document" },
];

const titleEvidenceTypes = ["C_OF_O", "DEED_OF_ASSIGNMENT", "OTHER"];

const bankAndPerfectionItems = [
  { type: "GOVERNORS_CONSENT", label: "Governor's Consent (where required for the title or transfer)" },
  { type: "LEGAL_OPINION", label: "Independent land-registry search, title authentication or charting report" },
  { type: "VALUATION_REPORT", label: "Valuation report from a bank-approved estate surveyor and valuer" },
  { type: "BUILDING_APPROVAL", label: "Approved building plan / planning approval (for developed property, where applicable)" },
  { type: "PROPERTY_AGREEMENT", label: "Offer letter or executed sale and purchase agreement" },
  { type: "RECEIPT", label: "Evidence of purchase, consent, stamp-duty or land-charge payments, where applicable" },
];

export function PropertyLegalDocumentsStep({
  propertyId,
  getToken,
  onDocumentsChange,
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
        `/api/v1/properties/${propertyId}/documents`,
        getToken,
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

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  async function uploadDocument() {
    if (!propertyId) {
      setError("Save the property details before uploading documents.");
      return;
    }
    if (!file) {
      setError("Choose a document to upload.");
      return;
    }
    if (file.size <= 0 || file.size > 100 * 1024 * 1024) {
      setError("Choose a non-empty file no larger than 100 MB.");
      return;
    }

    const allowed = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (!allowed.includes(file.type)) {
      setError("Upload a PDF, JPG, PNG or Word document.");
      return;
    }

    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", type);
      if (title.trim()) formData.append("title", title.trim());

      await apiFetch(`/api/v1/properties/${propertyId}/documents`, getToken, {
        method: "POST",
        body: formData,
      });

      setFile(null);
      setTitle("");
      if (inputRef.current) inputRef.current.value = "";
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to upload property document");
    } finally {
      setUploading(false);
    }
  }

  const uploadedTypes = new Set(documents.map((item) => item.type));
  const hasSurveyPlan = uploadedTypes.has("SURVEY_PLAN");
  const hasTitleEvidence = titleEvidenceTypes.some((item) => uploadedTypes.has(item));
  const mandatoryComplete = hasSurveyPlan && hasTitleEvidence;
  const bankPackCount = bankAndPerfectionItems.filter((item) => uploadedTypes.has(item.type)).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Sale Legal & Ownership Documents</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Provide the documents that establish the seller's interest and identify the property. Add the supporting records normally requested for title perfection, buyer due diligence and mortgage assessment.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="font-semibold text-slate-900">Required to continue</h3>
          <span className={mandatoryComplete ? "text-xs font-semibold text-green-700" : "text-xs font-semibold text-amber-700"}>
            {mandatoryComplete ? "Core documents uploaded" : "2 document checks"}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={`rounded-xl border p-4 ${hasSurveyPlan ? "border-green-200 bg-green-50" : "border-amber-200 bg-amber-50"}`}>
            <div className="flex items-center gap-2">
              {hasSurveyPlan ? <CheckCircle2 size={17} className="text-green-700" /> : <FileText size={17} className="text-amber-700" />}
              <p className="text-sm font-semibold text-slate-900">Survey plan</p>
            </div>
            <p className="mt-1 text-xs text-slate-600">A survey plan identifying the land, boundaries and location.</p>
            <p className="mt-2 text-xs font-semibold text-slate-700">{hasSurveyPlan ? "Uploaded" : "Required"}</p>
          </div>
          <div className={`rounded-xl border p-4 ${hasTitleEvidence ? "border-green-200 bg-green-50" : "border-amber-200 bg-amber-50"}`}>
            <div className="flex items-center gap-2">
              {hasTitleEvidence ? <CheckCircle2 size={17} className="text-green-700" /> : <FileText size={17} className="text-amber-700" />}
              <p className="text-sm font-semibold text-slate-900">Root-of-title evidence</p>
            </div>
            <p className="mt-1 text-xs text-slate-600">C of O, registered deed, or another document evidencing the seller's interest.</p>
            <p className="mt-2 text-xs font-semibold text-slate-700">{hasTitleEvidence ? "Uploaded" : "Required"}</p>
          </div>
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-500">
          A Gazette or Excision record supports investigation of the land status, but does not by itself prove that the seller owns or can transfer the property. Upload the related title or ownership evidence as well.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-slate-900">Government, registry and bank documents</h3>
            <p className="mt-1 text-xs text-slate-500">Add the items that apply to this property and transaction.</p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{bankPackCount}/{bankAndPerfectionItems.length}</span>
        </div>
        <ul className="space-y-3">
          {bankAndPerfectionItems.map((item) => {
            const uploaded = uploadedTypes.has(item.type);
            return (
              <li key={item.type} className="flex items-start gap-3">
                {uploaded ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-green-700" /> : <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border border-slate-300" />}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{item.label}</p>
                  <p className={`mt-0.5 text-xs ${uploaded ? "text-green-700" : "text-slate-500"}`}>{uploaded ? "Uploaded" : "Not uploaded"}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
          Banks may also request the seller's identification, CAC records and board resolution for a company seller, probate or letters of administration for an estate, written authority or power of attorney for an agent, evidence of discharge of an existing mortgage, tax clearance and current land charges. Upload these under “Other Supporting / Ownership Document” and name each file clearly.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-xl bg-yellow-100 p-2"><FileText size={20} /></div>
          <div>
            <h3 className="font-semibold text-slate-900">Upload property document</h3>
            <p className="text-xs text-slate-500">PDF, JPG, PNG or Word · Maximum 100 MB per file</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">Document category
            <select value={type} onChange={(event) => setType(event.target.value)} disabled={uploading}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm">
              {documentTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Document name
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={180}
              placeholder="e.g. Lagos C of O, title number..." disabled={uploading}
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
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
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
                  <p className="mt-1 text-xs text-slate-500">
                    {documentTypes.find((item) => item.value === document.type)?.label ?? document.type}
                    {" · "}{document.isVerified ? "Verified" : "Awaiting verification"}
                    {" · "}{new Date(document.createdAt).toLocaleDateString("en-NG")}
                  </p>
                </div>
                <a href={document.fileUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-slate-700 underline">View file</a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs leading-5 text-slate-500">
        Requirements differ by state, land title, property type and lender. Uploading a document does not mean it has been legally verified or that a bank has approved the property. The buyer's independent solicitor and lender must complete their own searches and checks.
      </p>
    </div>
  );
}
