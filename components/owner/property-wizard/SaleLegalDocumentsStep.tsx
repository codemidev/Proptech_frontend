"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FileCheck2, FileText, Loader2, UploadCloud } from "lucide-react";
import { apiFetch, resolveMediaUrl, type GetToken } from "@/lib/api";
import type { PropertyWizardData } from "./types";

type DocumentType =
  | "C_OF_O" | "GOVERNORS_CONSENT" | "DEED_OF_ASSIGNMENT"
  | "SURVEY_PLAN" | "BUILDING_APPROVAL" | "GAZETTE" | "EXCISION"
  | "VALUATION_REPORT" | "LEGAL_OPINION" | "PROPERTY_AGREEMENT"
  | "RECEIPT" | "INVOICE" | "OTHER";

type PropertyDocument = {
  id: string;
  type: DocumentType;
  title: string;
  fileUrl: string;
  isVerified: boolean;
  createdAt: string;
};

type Props = {
  propertyId: string | null;
  value: PropertyWizardData;
  getToken: GetToken;
};

type DocumentOption = {
  type: DocumentType;
  label: string;
  required?: boolean;
  hint?: string;
};

const titleTypes: DocumentType[] = [
  "C_OF_O", "DEED_OF_ASSIGNMENT", "GAZETTE", "EXCISION", "OTHER",
];

function documentsForState(state: string): DocumentOption[] {
  const common: DocumentOption[] = [
    { type: "C_OF_O", label: "Certificate of Occupancy (C of O)", hint: "Upload if the property is covered by a C of O." },
    { type: "DEED_OF_ASSIGNMENT", label: "Deed of Assignment / Conveyance", hint: "Include the current owner's acquisition deed and available prior title chain." },
    { type: "SURVEY_PLAN", label: "Registered / chartable Survey Plan", required: true, hint: "Include survey number, beacon details and charting or lodgment evidence where available." },
    { type: "GOVERNORS_CONSENT", label: "Governor's Consent", hint: "Upload existing consent or evidence of the applicable consent status." },
    { type: "GAZETTE", label: "Gazette", hint: "For land claimed under a government gazette." },
    { type: "EXCISION", label: "Excision / excision confirmation", hint: "For land claimed under an excision." },
    { type: "BUILDING_APPROVAL", label: "Approved building / planning permit", hint: "For developed properties, where applicable." },
    { type: "PROPERTY_AGREEMENT", label: "Allocation letter / purchase agreement", hint: "Include allocation or acquisition evidence where relevant." },
    { type: "RECEIPT", label: "Ground rent / land charge receipts", hint: "Upload current receipts where applicable." },
    { type: "LEGAL_OPINION", label: "Lawyer's title search / legal report", hint: "Optional supporting due-diligence report." },
    { type: "OTHER", label: "Other title evidence", hint: "Use for probate, letters of administration, family consent, court orders, mortgage discharge or state-specific records." },
  ];
  if (state.toLowerCase().includes("river")) {
    return [
      ...common,
      { type: "OTHER", label: "RIVLANDS Certificate of Deposit / Surveyor-General approval", hint: "For relevant RIVLANDS charting, deposit or survey approval records." },
    ];
  }
  if (state.toLowerCase().includes("lagos")) {
    return [
      ...common,
      { type: "OTHER", label: "Lagos Form 1C / government scheme clearance", hint: "Where applicable to the title and transaction; include scheme clearance for relevant government schemes." },
    ];
  }
  return common;
}

export function SaleLegalDocumentsStep({ propertyId, value, getToken }: Props) {
  const [documents, setDocuments] = useState<PropertyDocument[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState<DocumentType | null>(null);
  const [error, setError] = useState("");

  const options = useMemo(() => documentsForState(value.stateName), [value.stateName]);
  const isSupportedState = /lagos|rivers/i.test(value.stateName);

  const loadDocuments = useCallback(async () => {
    if (!propertyId) return;
    setLoading(true);
    try {
      const response = await apiFetch<{ success: boolean; data: PropertyDocument[] }>(
        `/api/v1/properties/${propertyId}/documents`, getToken, { cache: "no-store" },
      );
      setDocuments(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load legal documents.");
    } finally {
      setLoading(false);
    }
  }, [propertyId, getToken]);

  useEffect(() => { void loadDocuments(); }, [loadDocuments]);

  const hasTitleEvidence = documents.some((doc) => titleTypes.includes(doc.type));
  const hasSurvey = documents.some((doc) => doc.type === "SURVEY_PLAN");

  async function upload(type: DocumentType, file?: File) {
    if (!file || !propertyId) return;
    if (file.size > 25 * 1024 * 1024) {
      setError("Each legal document must be 25 MB or smaller.");
      return;
    }
    const allowed = ["application/pdf", "image/jpeg", "image/png", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (!allowed.includes(file.type)) {
      setError("Use PDF, JPG, PNG or Word documents.");
      return;
    }
    setUploading(type);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("type", type);
      form.append("title", file.name);
      await apiFetch(`/api/v1/properties/${propertyId}/documents`, getToken, { method: "POST", body: form });
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document upload failed.");
    } finally {
      setUploading(null);
    }
  }

  if (value.listingType !== "SALE") return null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-yellow-100 p-2 text-slate-900"><FileCheck2 size={20} /></div>
        <div>
          <h3 className="text-base font-bold text-slate-900">Legal title documents</h3>
          <p className="mt-1 text-sm text-slate-600">
            {value.stateName || "Nigeria"} · Upload the available title and survey evidence for due diligence.
          </p>
        </div>
      </div>

      {!propertyId ? (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Save the property draft before uploading legal documents.</p>
      ) : (
        <>
          {!isSupportedState && (
            <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
              The general Nigerian title-document checklist is shown. State-specific guidance is currently configured for Lagos and Rivers.
            </p>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className={`rounded-xl border p-3 ${hasTitleEvidence ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
              <p className="text-sm font-semibold text-slate-900">Title evidence</p>
              <p className="mt-1 text-xs text-slate-600">{hasTitleEvidence ? "Uploaded — pending human verification" : "At least one root-of-title document is required."}</p>
            </div>
            <div className={`rounded-xl border p-3 ${hasSurvey ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
              <p className="text-sm font-semibold text-slate-900">Survey plan</p>
              <p className="mt-1 text-xs text-slate-600">{hasSurvey ? "Uploaded — pending charting and verification" : "Survey plan upload is required."}</p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {options.map((option, index) => {
              const matching = documents.filter((doc) => doc.type === option.type);
              return (
                <div key={`${option.type}-${index}`} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{option.label}{option.required && <span className="ml-2 text-xs text-amber-700">Required</span>}</p>
                      {option.hint && <p className="mt-1 text-xs leading-5 text-slate-500">{option.hint}</p>}
                      {matching.map((doc) => (
                        <div key={doc.id} className="mt-2 flex items-center gap-2 text-xs">
                          <FileText size={14} className="shrink-0 text-slate-400" />
                          <a href={resolveMediaUrl(doc.fileUrl)} target="_blank" rel="noreferrer" className="truncate font-medium text-slate-700 underline">{doc.title}</a>
                          <span className={doc.isVerified ? "text-emerald-700" : "text-amber-700"}>{doc.isVerified ? "Verified" : "Pending review"}</span>
                        </div>
                      ))}
                    </div>
                    <label className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700">
                      {uploading === option.type ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                      Upload
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" className="hidden" disabled={Boolean(uploading)} onChange={(event) => { void upload(option.type, event.target.files?.[0]); event.currentTarget.value = ""; }} />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500">
            Uploading does not certify ownership. Documents remain unverified until reviewed by Aviritech's authorized verification team and, where needed, the relevant Lands Registry or a qualified property lawyer.
          </p>
          {loading && <p className="mt-3 text-xs text-slate-500">Refreshing document list…</p>}
          {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
        </>
      )}
    </section>
  );
}
