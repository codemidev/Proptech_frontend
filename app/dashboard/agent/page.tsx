"use client";

import "./agent-workspace.css";

import { AgentClearanceStatusCard } from "@/components/agent/AgentClearanceStatusCard";
import { AgentVerificationIdCard } from "@/components/agent/AgentVerificationIdCard";
import { AgentNinKycPrompt } from "@/components/agent/AgentNinKycPrompt";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth, useUser, UserButton } from "@clerk/nextjs";
import { apiFetch, resolveMediaUrl } from "@/lib/api";
import { PlusCircle, UsersRound, Building2, ClipboardCheck, UserPlus, Wallet, ShieldCheck, KeyRound, UserRound, Plane, MapPinned } from "lucide-react";

type InspectionStatus =
  | "PENDING"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED"
  | "MISSED"
  | "REJECTED";

type LandVaultStatus =
  | "DRAFT"
  | "PAYMENT_PENDING"
  | "PAYMENT_CONFIRMED"
  | "OWNER_COMPLETION_REQUIRED"
  | "OWNER_COMPLETED"
  | "DUE_DILIGENCE_PENDING"
  | "UNDER_DUE_DILIGENCE"
  | "AGENT_APPROVED"
  | "AGENT_REJECTED"
  | "ADMIN_REVIEW"
  | "ADMIN_APPROVED"
  | "ADMIN_REJECTED"
  | "BLOCKCHAIN_PENDING"
  | "BLOCKCHAIN_ANCHORED"
  | "CERTIFIED"
  | "SUSPENDED"
  | "ARCHIVED";

type Inspection = {
  id: string;
  createdAt: string;
  scheduledAt: string;
  status: InspectionStatus;
  remarks?: string | null;
  property: {
    id: string;
    title: string;
    address?: {
      addressLine1?: string | null;
    } | null;
  };
  booking?: {
    customer?: {
      firstName?: string | null;
      lastName?: string | null;
      email?: string | null;
    } | null;
  } | null;
};

type LandVaultEvent = {
  id: string;
  type: string;
  status: LandVaultStatus;
  description?: string | null;
  actorId: string;
  createdAt: string;
};

type LandVault = {
  id: string;
  vaultCode: string;
  status: LandVaultStatus;
  propertyId: string;
  paymentCompletedAt?: string | null;
  ownerCompletedAt?: string | null;
  ownerSubmittedAt?: string | null;
  agentSubmittedToAdminAt?: string | null;
  adminApprovedAt?: string | null;
  blockchainRequestedAt?: string | null;
  blockchainAnchoredAt?: string | null;
  certifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  property: {
    id: string;
    title?: string | null;
    propertyCode?: string | null;
    agentId?: string | null;
    address?: {
      addressLine1?: string | null;
      city?: string | null;
      state?: string | null;
    } | null;
  };
  verificationEvents?: LandVaultEvent[];
};

type InspectionsResponse = {
  success: boolean;
  data: Inspection[];
};

type LandVaultResponse = {
  success: boolean;
  data: LandVault[];
};

type AgentProfile = {
  id: string;
  clerkId: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phoneNumber?: string | null;
  avatar?: string | null;
  status: string;
  isVerified: boolean;
  isActive: boolean;
  organizationId: string;
  organization?: {
    id: string;
    name: string;
    slug: string;
    type: string;
    isActive: boolean;
  } | null;
  roles?: Array<{
    role: {
      name: string;
      description?: string | null;
    };
  }>;
};

type AgentProfileResponse = {
  success: boolean;
  data: AgentProfile;
};

type AgentProperty = {
  id: string;
  title: string;
  propertyCode?: string | null;
  listingType: string;
  status: string;
  price: number | string;
  currency?: string | null;
  owner?: {
    id: string;
    email?: string | null;
    firstName?: string | null;
    lastName?: string | null;
  } | null;
  propertyType?: {
    id: string;
    name?: string | null;
  } | null;
};

type AgentPropertiesResponse = {
  success: boolean;
  data: AgentProperty[];
};

type AgentPayoutBankDetails = {
  bankCode: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
};

type AgentPayoutBankResponse = {
  success: boolean;
  data: {
    bankCode: string | null;
    bankName: string | null;
    accountName: string | null;
    accountNumber: string | null;
  };
};

type AgentPayoutBankOption = {
  id: number;
  code: string;
  name: string;
};

type AgentPayoutEarning = {
  id: string;
  amount: string;
  percentage: string | null;
  currency: string;
  createdAt: string;
  paymentReference: string;
  source?: string;
};

type AgentPayoutEarnings = {
  commissions: AgentPayoutEarning[];
  referralRewards: AgentPayoutEarning[];
};

type AgentPayoutEarningsResponse = {
  success: boolean;
  data: AgentPayoutEarnings;
};

type AgentPropertyDetail = AgentProperty & {
  description?: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  toilets?: number | null;
  kitchens?: number | null;
  parkingSpaces?: number | null;
  verified?: boolean;
  featured?: boolean;
  owner?: AgentProperty["owner"] & {
    phoneNumber?: string | null;
    isActive?: boolean;
    status?: string | null;
  };
  address?: {
    addressLine1?: string | null;
    addressLine2?: string | null;
    landmark?: string | null;
    postalCode?: string | null;
    country?: { name?: string | null } | null;
    state?: { name?: string | null } | null;
    localGovernment?: { name?: string | null } | null;
    city?: { name?: string | null } | null;
    district?: { name?: string | null } | null;
    estate?: { name?: string | null } | null;
    building?: { name?: string | null } | null;
    unit?: {
      unitNumber?: string | null;
      name?: string | null;
    } | null;
  } | null;
  amenities?: Array<{
    id: string;
    amenity?: {
      id: string;
      name?: string | null;
      description?: string | null;
    } | null;
  }>;
};

type AgentPropertyDetailResponse = {
  success: boolean;
  data?: AgentPropertyDetail;
  message?: string;
};


type AgentClient = {
  id: string;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phoneNumber?: string | null;
  isVerified?: boolean;
};

type AgentClientsResponse = {
  success: boolean;
  data: AgentClient[];
};

type AgentPropertyType = {
  id: string;
  name: string;
};

type AgentPropertyTypesResponse = {
  success: boolean;
  data: AgentPropertyType[];
};

type CreateAgentPropertyResponse = {
  success: boolean;
  message?: string;
  data?: AgentProperty;
};



type AgentLandVaultTransition =
  | "UNDER_DUE_DILIGENCE"
  | "AGENT_APPROVED"
  | "AGENT_REJECTED"
  | "DUE_DILIGENCE_PENDING"
  | "ADMIN_REVIEW";

const LAND_VAULT_STATUSES: LandVaultStatus[] = [
  "DRAFT",
  "PAYMENT_PENDING",
  "PAYMENT_CONFIRMED",
  "OWNER_COMPLETION_REQUIRED",
  "OWNER_COMPLETED",
  "DUE_DILIGENCE_PENDING",
  "UNDER_DUE_DILIGENCE",
  "AGENT_APPROVED",
  "AGENT_REJECTED",
  "ADMIN_REVIEW",
  "ADMIN_APPROVED",
  "ADMIN_REJECTED",
  "BLOCKCHAIN_PENDING",
  "BLOCKCHAIN_ANCHORED",
  "CERTIFIED",
  "SUSPENDED",
  "ARCHIVED",
];

function formatStatus(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function statusClass(status: string) {
  switch (status) {
    case "CERTIFIED":
    case "ADMIN_APPROVED":
    case "AGENT_APPROVED":
    case "BLOCKCHAIN_ANCHORED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";

    case "AGENT_REJECTED":
    case "ADMIN_REJECTED":
    case "SUSPENDED":
      return "bg-red-50 text-red-700 border-red-200";

    case "UNDER_DUE_DILIGENCE":
    case "ADMIN_REVIEW":
    case "BLOCKCHAIN_PENDING":
      return "bg-amber-50 text-amber-700 border-amber-200";

    default:
      return "bg-slate-50 text-slate-600 border-slate-200";
  }
}

function formatDate(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getCustomerName(inspection: Inspection) {
  const customer = inspection.booking?.customer;

  if (!customer) return "Customer";

  const name = [customer.firstName, customer.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

  return name || customer.email || "Customer";
}

function getLandVaultStage(vault: LandVault) {
  if (vault.certifiedAt || vault.status === "CERTIFIED") {
    return "Certified";
  }

  if (
    vault.blockchainAnchoredAt ||
    vault.status === "BLOCKCHAIN_ANCHORED"
  ) {
    return "Blockchain anchored";
  }

  if (
    vault.adminApprovedAt ||
    vault.status === "ADMIN_APPROVED"
  ) {
    return "Admin approved";
  }

  if (
    vault.agentSubmittedToAdminAt ||
    vault.status === "ADMIN_REVIEW"
  ) {
    return "Submitted to admin";
  }

  if (vault.status === "AGENT_APPROVED") {
    return "Agent approved";
  }

  if (vault.status === "AGENT_REJECTED") {
    return "Agent rejected";
  }

  if (vault.status === "UNDER_DUE_DILIGENCE") {
    return "Under due diligence";
  }

  if (
    vault.ownerSubmittedAt ||
    vault.status === "DUE_DILIGENCE_PENDING"
  ) {
    return "Awaiting verification";
  }

  if (vault.status === "OWNER_COMPLETED") {
    return "Owner completed";
  }

  return formatStatus(vault.status);
}

export default function AgentDashboard() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { user } = useUser();

  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [agentAlerts, setAgentAlerts] = useState<Array<{id:string;title:string;message:string;createdAt:number}>>([]);
  const [soundAlertsEnabled, setSoundAlertsEnabled] = useState(false);
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState(false);
  const alertBaselineReady = useRef(false);
  const alertSnapshot = useRef({ inspections: new Map<string,string>(), landVaults: new Map<string,string>(), properties: new Set<string>(), moveIns: new Set<string>() });
  const [inspectionPage, setInspectionPage] = useState(1);
  const inspectionsPerPage = 10;
  const [landVaults, setLandVaults] = useState<LandVault[]>([]);
  const [agentProfile, setAgentProfile] = useState<AgentProfile | null>(null);
  const [fieldIdRequired, setFieldIdRequired] = useState(false);
  const [fieldIdCheckComplete, setFieldIdCheckComplete] = useState(false);
  const [fieldIdCheckError, setFieldIdCheckError] = useState("");
  const [agentProperties, setAgentProperties] = useState<AgentProperty[]>([]);
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [referralError, setReferralError] = useState("");
  const [payoutBank, setPayoutBank] = useState<AgentPayoutBankDetails>({
    bankCode: "",
    bankName: "",
    accountName: "",
    accountNumber: "",
  });
  const [payoutBanks, setPayoutBanks] = useState<AgentPayoutBankOption[]>([]);
  const [payoutBankSearch, setPayoutBankSearch] = useState("");
  const [payoutEarnings, setPayoutEarnings] = useState<AgentPayoutEarnings>({
    commissions: [],
    referralRewards: [],
  });
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [payoutSaving, setPayoutSaving] = useState(false);
  const [payoutError, setPayoutError] = useState("");
  const [payoutNotice, setPayoutNotice] = useState("");
  const [shareLoadingId, setShareLoadingId] = useState<string | null>(null);
  const [shareMessage, setShareMessage] = useState("");
  const [selectedProperty, setSelectedProperty] =
    useState<AgentPropertyDetail | null>(null);
  const [propertyDetailLoading, setPropertyDetailLoading] = useState(false);
  const [propertyDetailError, setPropertyDetailError] = useState("");
  const [propertyDetailId, setPropertyDetailId] = useState<string | null>(null);
  const [propertyEditMode, setPropertyEditMode] = useState(false);
  const [propertySaving, setPropertySaving] = useState(false);
  const [propertyEditError, setPropertyEditError] = useState("");
  const [propertyEdit, setPropertyEdit] = useState({title:"",description:"",listingType:"RENT",price:"",bedrooms:"",bathrooms:""});
  const [propertyMedia, setPropertyMedia] = useState<Array<{id:string;url:string;type?:string;caption?:string|null}>>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [mediaUploading, setMediaUploading] = useState(false);
  const [landlords, setLandlords] = useState<AgentClient[]>([]);
  const [propertyOwnerOptions, setPropertyOwnerOptions] = useState<AgentClient[]>([]);
  const [propertyOwnerOptionsLoading, setPropertyOwnerOptionsLoading] = useState(false);
  const [propertyOwnerSearch, setPropertyOwnerSearch] = useState("");
  const [tenants, setTenants] = useState<AgentClient[]>([]);
  const [activeTenancies, setActiveTenancies] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updatingInspection, setUpdatingInspection] = useState<string | null>(
    null,
  );
  const [updatingLandVault, setUpdatingLandVault] = useState<string | null>(
    null,
  );
  const [error, setError] = useState("");

  const [showAddProperty, setShowAddProperty] = useState(false);
  const [propertyTypes, setPropertyTypes] = useState<AgentPropertyType[]>([]);
  const [propertyTypesLoading, setPropertyTypesLoading] = useState(false);
  const [propertyTypesError, setPropertyTypesError] = useState("");
  const [creatingProperty, setCreatingProperty] = useState(false);
  const [createPropertyError, setCreatePropertyError] = useState("");
  const [createPropertySuccess, setCreatePropertySuccess] = useState("");

  const [showCreateOwner, setShowCreateOwner] = useState(false);
  const [creatingOwner, setCreatingOwner] = useState(false);
  const [createOwnerError, setCreateOwnerError] = useState("");
  const [createOwnerSuccess, setCreateOwnerSuccess] = useState("");

  const [newOwner, setNewOwner] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
  });

  const [newProperty, setNewProperty] = useState({
    title: "",
    listingType: "RENT",
    propertyTypeId: "",
    ownerId: "",
    description: "",
    price: "",
    currency: "NGN",
    bedrooms: "",
    bathrooms: "",
  });


  function pushAgentAlert(title:string,message:string) {
    const alert={id:Date.now().toString()+"-"+Math.random().toString(36).slice(2,8),title,message,createdAt:Date.now()};
    setAgentAlerts(current=>[alert,...current].slice(0,8));
    if(soundAlertsEnabled && typeof window!=="undefined"){try{const audio=new window.AudioContext();const oscillator=audio.createOscillator();const gain=audio.createGain();oscillator.type="sine";oscillator.frequency.value=880;gain.gain.setValueAtTime(0.0001,audio.currentTime);gain.gain.exponentialRampToValueAtTime(0.12,audio.currentTime+0.02);gain.gain.exponentialRampToValueAtTime(0.0001,audio.currentTime+0.28);oscillator.connect(gain);gain.connect(audio.destination);oscillator.start();oscillator.stop(audio.currentTime+0.3);window.setTimeout(()=>void audio.close(),500);}catch{/* In-dashboard alert remains visible. */}}
    if(browserAlertsEnabled && typeof window!=="undefined" && "Notification" in window && Notification.permission==="granted"){try{new Notification(title,{body:message,tag:alert.id});}catch{/* Keep the in-dashboard alert. */}}
  }

  async function enableAgentAlerts(){
    setSoundAlertsEnabled(true);
    if(typeof window!=="undefined" && "Notification" in window){try{const permission=await Notification.requestPermission();setBrowserAlertsEnabled(permission==="granted");}catch{setBrowserAlertsEnabled(false);}}
    pushAgentAlert("Agent alerts enabled","Important updates will appear here. Sound and browser alerts are enabled where supported.");
  }

  useEffect(()=>{
    if(!isLoaded || !isSignedIn)return;
    let active=true;
    const pollAgentEvents=async()=>{
      const [ir,vr,pr,mr]=await Promise.allSettled([apiFetch<InspectionsResponse>("/api/v1/inspections/assigned",getToken),apiFetch<LandVaultResponse>("/api/v1/land-vaults/agent/assigned",getToken),apiFetch<AgentPropertiesResponse>("/api/v1/agents/me/properties",getToken),apiFetch<{success:boolean;data:Array<{id?:string;status?:string}>}>("/api/v1/move-in/agent/assigned",getToken)]);
      if(!active)return;
      const ins=ir.status==="fulfilled"?(ir.value.data??[]):null;const vaults=vr.status==="fulfilled"?(vr.value.data??[]):null;const props=pr.status==="fulfilled"?(pr.value.data??[]):null;const moves=mr.status==="fulfilled"?(mr.value.data??[]):null;
      if(!alertBaselineReady.current){if(ins)alertSnapshot.current.inspections=new Map(ins.map(x=>[x.id,x.status+"|"+x.scheduledAt]));if(vaults)alertSnapshot.current.landVaults=new Map(vaults.map(x=>[x.id,x.status]));if(props)alertSnapshot.current.properties=new Set(props.map(x=>x.id));if(moves)alertSnapshot.current.moveIns=new Set(moves.map((x,i)=>x.id||"move-"+i));alertBaselineReady.current=true;return;}
      if(ins){for(const x of ins){const prev=alertSnapshot.current.inspections.get(x.id);const now=x.status+"|"+x.scheduledAt;if(!prev)pushAgentAlert("New inspection assigned",(x.property?.title||"A property")+" · "+formatDateTime(x.scheduledAt));else if(prev!==now){const parts=prev.split("|");if(parts[0]!==x.status)pushAgentAlert("Inspection updated",(x.property?.title||"Property")+": "+formatStatus(parts[0])+" → "+formatStatus(x.status));else pushAgentAlert("Inspection rescheduled",(x.property?.title||"Property")+" · "+formatDateTime(x.scheduledAt));}}alertSnapshot.current.inspections=new Map(ins.map(x=>[x.id,x.status+"|"+x.scheduledAt]));}
      if(vaults){for(const x of vaults){const prev=alertSnapshot.current.landVaults.get(x.id);if(!prev)pushAgentAlert("LandVault assigned",(x.property?.title||x.vaultCode||"A land asset")+" needs your attention.");else if(prev!==x.status)pushAgentAlert("LandVault status changed",x.vaultCode+": "+formatStatus(prev)+" → "+formatStatus(x.status));}alertSnapshot.current.landVaults=new Map(vaults.map(x=>[x.id,x.status]));}
      if(props){for(const x of props)if(!alertSnapshot.current.properties.has(x.id))pushAgentAlert("Property assigned",(x.title||"A property")+" is now in your property network.");alertSnapshot.current.properties=new Set(props.map(x=>x.id));}
      if(moves){for(const [i,x] of moves.entries()){const id=x.id||"move-"+i;if(!alertSnapshot.current.moveIns.has(id))pushAgentAlert("Move-in / handover task","A new handover task has been assigned.");}alertSnapshot.current.moveIns=new Set(moves.map((x,i)=>x.id||"move-"+i));}
    };
    void pollAgentEvents();const interval=window.setInterval(()=>void pollAgentEvents(),45000);
    return()=>{active=false;window.clearInterval(interval);};
  },[isLoaded,isSignedIn,getToken,soundAlertsEnabled,browserAlertsEnabled]);

  async function loadPropertyDetails(propertyId: string) {
    setPropertyDetailId(propertyId);
    setSelectedProperty(null);
    setPropertyDetailError("");
    setPropertyDetailLoading(true);

    try {
      const response = await apiFetch<AgentPropertyDetailResponse>(
        `/api/v1/agents/me/properties/${propertyId}`,
        getToken,
      );

      if (!response.success || !response.data) {
        throw new Error(
          response.message || "Unable to load property details",
        );
      }

      setSelectedProperty(response.data);
      setPropertyEdit({title:response.data.title||"",description:response.data.description||"",listingType:response.data.listingType||"RENT",price:String(response.data.price??""),bedrooms:response.data.bedrooms==null?"":String(response.data.bedrooms),bathrooms:response.data.bathrooms==null?"":String(response.data.bathrooms)});
      setPropertyEditMode(false); setPropertyEditError("");
      void loadPropertyMedia(propertyId);
    } catch (err) {
      setPropertyDetailError(
        err instanceof Error
          ? err.message
          : "Unable to load property details",
      );
    } finally {
      setPropertyDetailLoading(false);
    }
  }

  async function loadPropertyMedia(propertyId:string) {
    setMediaLoading(true); setMediaError("");
    try {
      const response=await apiFetch<{success:boolean;data:Array<{id:string;url:string;type?:string;caption?:string|null}>}>(`/api/v1/agents/me/properties/${encodeURIComponent(propertyId)}/media`,getToken);
      setPropertyMedia(Array.isArray(response.data)?response.data:[]);
    } catch(err) { setMediaError(err instanceof Error?err.message:"Unable to load photos."); }
    finally { setMediaLoading(false); }
  }

  async function savePropertyChanges() {
    if(!selectedProperty||propertySaving)return;
    setPropertyEditError("");
    const title=propertyEdit.title.trim(), price=Number(propertyEdit.price);
    if(title.length<3){setPropertyEditError("Title must be at least 3 characters.");return;}
    if(!Number.isFinite(price)||price<=0){setPropertyEditError("Enter a valid price.");return;}
    const parseCount=(v:string,label:string)=>{if(!v.trim())return undefined;const n=Number(v);if(!Number.isInteger(n)||n<0)throw new Error(label+" must be a non-negative whole number.");return n;};
    let bedrooms:number|undefined,bathrooms:number|undefined;
    try{bedrooms=parseCount(propertyEdit.bedrooms,"Bedrooms");bathrooms=parseCount(propertyEdit.bathrooms,"Bathrooms");}
    catch(err){setPropertyEditError(err instanceof Error?err.message:"Invalid room count.");return;}
    setPropertySaving(true);
    try{
      const response=await apiFetch<AgentPropertyDetailResponse>(`/api/v1/agents/me/properties/${encodeURIComponent(selectedProperty.id)}`,getToken,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({title,description:propertyEdit.description.trim(),listingType:propertyEdit.listingType,price,...(bedrooms!==undefined?{bedrooms}:{}),...(bathrooms!==undefined?{bathrooms}:{})})});
      if(!response.success)throw new Error(response.message||"Unable to update property.");
      setPropertyEditMode(false); await loadPropertyDetails(selectedProperty.id); await loadDashboard();
    }catch(err){setPropertyEditError(err instanceof Error?err.message:"Unable to save changes.");}
    finally{setPropertySaving(false);}
  }

  async function uploadPropertyMedia(file:File) {
    if(!selectedProperty||mediaUploading)return;
    setMediaUploading(true);setMediaError("");
    try{
      const body=new FormData();body.append("file",file);body.append("type","IMAGE");
      const response=await apiFetch<{success:boolean;message?:string}>(`/api/v1/agents/me/properties/${encodeURIComponent(selectedProperty.id)}/media`,getToken,{method:"POST",body});
      if(!response.success)throw new Error(response.message||"Upload failed.");
      await loadPropertyMedia(selectedProperty.id);
    }catch(err){setMediaError(err instanceof Error?err.message:"Unable to upload photo.");}
    finally{setMediaUploading(false);}
  }

  async function removePropertyMedia(mediaId:string) {
    if(!selectedProperty)return;
    try{
      await apiFetch(`/api/v1/agents/me/properties/${encodeURIComponent(selectedProperty.id)}/media/${encodeURIComponent(mediaId)}`,getToken,{method:"DELETE"});
      setPropertyMedia(items=>items.filter(item=>item.id!==mediaId));
    }catch(err){setMediaError(err instanceof Error?err.message:"Unable to remove photo.");}
  }

  function closePropertyDetails() {
    setPropertyEditMode(false);setPropertyMedia([]);setMediaError("");
    setSelectedProperty(null);
    setPropertyDetailError("");
    setPropertyDetailLoading(false);
    setPropertyDetailId(null);
  }


  async function loadPropertyTypes() {
    if (!isLoaded || !isSignedIn) return;

    setPropertyTypesLoading(true);
    setPropertyTypesError("");

    try {
      const response = await apiFetch<AgentPropertyTypesResponse>(
        "/api/v1/property-types",
        getToken,
      );

      setPropertyTypes(response.data ?? []);
    } catch (err) {
      setPropertyTypesError(
        err instanceof Error
          ? err.message
          : "Unable to load property types",
      );
    } finally {
      setPropertyTypesLoading(false);
    }
  }

  async function openAddProperty() {
    setCreatePropertyError("");
    setCreatePropertySuccess("");

    setPropertyOwnerOptionsLoading(true);
    let availableOwners = propertyOwnerOptions;
    try {
      const response = await apiFetch<AgentClientsResponse>(
        "/api/v1/agents/me/property-owner-directory",
        getToken,
      );
      availableOwners = response.data ?? [];
      setPropertyOwnerOptions(availableOwners);
    } catch (err) {
      setCreatePropertyError(
        err instanceof Error ? err.message : "Unable to load existing property owners.",
      );
      availableOwners = [];
      setPropertyOwnerOptions([]);
    } finally {
      setPropertyOwnerOptionsLoading(false);
    }

    setNewProperty({
      title: "",
      listingType: "RENT",
      propertyTypeId: propertyTypes[0]?.id ?? "",
      ownerId: availableOwners[0]?.id ?? landlords[0]?.id ?? "",
      description: "",
      price: "",
      currency: "NGN",
      bedrooms: "",
      bathrooms: "",
    });

    setShowAddProperty(true);
  }

  function closeAddProperty() {
    if (creatingProperty) return;

    setShowAddProperty(false);
    setCreatePropertyError("");
    setCreatePropertySuccess("");
  }

  function openCreateOwner() {
    setCreateOwnerError("");
    setCreateOwnerSuccess("");
    setNewOwner({
      firstName: "",
      lastName: "",
      email: "",
      phoneNumber: "",
    });
    setShowCreateOwner(true);
  }

  function closeCreateOwner() {
    if (creatingOwner) return;

    setShowCreateOwner(false);
    setCreateOwnerError("");
    setCreateOwnerSuccess("");
  }

  async function createPropertyOwner() {
    setCreateOwnerError("");
    setCreateOwnerSuccess("");

    const firstName = newOwner.firstName.trim();
    const lastName = newOwner.lastName.trim();
    const email = newOwner.email.trim().toLowerCase();
    const phoneNumber = newOwner.phoneNumber.trim();

    if (!firstName || firstName.length < 1) {
      setCreateOwnerError("First name is required.");
      return;
    }

    if (!lastName || lastName.length < 1) {
      setCreateOwnerError("Last name is required.");
      return;
    }

    if (!email || !email.includes("@")) {
      setCreateOwnerError("Enter a valid email address.");
      return;
    }

    setCreatingOwner(true);

    try {
      const response = await apiFetch<{
        success: boolean;
        message?: string;
        data?: AgentClient & {
          phoneNumber?: string | null;
          organizationId?: string | null;
        };
      }>(
        "/api/v1/agents/me/property-owners",
        getToken,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            firstName,
            lastName,
            email,
            ...(phoneNumber ? { phoneNumber } : {}),
          }),
        },
      );

      if (!response?.data?.id) {
        throw new Error(
          response?.message || "Property owner account could not be created.",
        );
      }

      const createdOwner = response.data;

      setLandlords((current) => {
        const withoutDuplicate = current.filter(
          (owner) => owner.id !== createdOwner.id,
        );
        return [createdOwner, ...withoutDuplicate];
      });
      setPropertyOwnerOptions((current) => [
        createdOwner,
        ...current.filter((owner) => owner.id !== createdOwner.id),
      ]);

      setNewProperty((current) => ({
        ...current,
        ownerId: createdOwner.id,
      }));

      setCreateOwnerSuccess(
        `${firstName} ${lastName} has been created and selected as the property owner.`,
      );

      window.setTimeout(() => {
        setShowCreateOwner(false);
        setCreateOwnerSuccess("");
      }, 900);
    } catch (error) {
      setCreateOwnerError(
        error instanceof Error
          ? error.message
          : "Unable to create the property owner.",
      );
    } finally {
      setCreatingOwner(false);
    }
  }

  async function createAgentProperty() {
    setCreatePropertyError("");
    setCreatePropertySuccess("");

    const title = newProperty.title.trim();
    const price = Number(newProperty.price);

    if (!title || title.length < 3) {
      setCreatePropertyError("Property title must be at least 3 characters.");
      return;
    }

    if (!newProperty.propertyTypeId) {
      setCreatePropertyError("Select a property type.");
      return;
    }

    if (!newProperty.ownerId) {
      setCreatePropertyError("Select the property owner.");
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      setCreatePropertyError("Enter a property price greater than zero.");
      return;
    }

    setCreatingProperty(true);

    try {
      const payload: Record<string, unknown> = {
        title,
        listingType: newProperty.listingType,
        propertyTypeId: newProperty.propertyTypeId,
        ownerId: newProperty.ownerId,
        price,
        currency: newProperty.currency,
      };

      if (newProperty.description.trim()) {
        payload.description = newProperty.description.trim();
      }

      if (newProperty.bedrooms !== "") {
        const bedrooms = Number(newProperty.bedrooms);

        if (!Number.isInteger(bedrooms) || bedrooms < 0) {
          throw new Error("Bedrooms must be a non-negative whole number.");
        }

        payload.bedrooms = bedrooms;
      }

      if (newProperty.bathrooms !== "") {
        const bathrooms = Number(newProperty.bathrooms);

        if (!Number.isInteger(bathrooms) || bathrooms < 0) {
          throw new Error("Bathrooms must be a non-negative whole number.");
        }

        payload.bathrooms = bathrooms;
      }

      const response = await apiFetch<CreateAgentPropertyResponse>(
        "/api/v1/agents/me/properties",
        getToken,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      if (!response.success) {
        throw new Error(response.message || "Unable to create property");
      }

      setCreatePropertySuccess(
        response.message || "Property created successfully.",
      );

      await loadDashboard();

      window.setTimeout(() => {
        setShowAddProperty(false);
        setCreatePropertySuccess("");
        if (response.data?.id) void loadPropertyDetails(response.data.id);
      }, 900);
    } catch (err) {
      setCreatePropertyError(
        err instanceof Error
          ? err.message
          : "Unable to create property",
      );
    } finally {
      setCreatingProperty(false);
    }
  }


  async function copyAgentReferralLink() {
    if (!referralCode) return;

    const url = new URL("/sign-up", window.location.origin);
    url.searchParams.set("ref", referralCode);
    const link = url.toString();

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link);
      } else {
        const input = document.createElement("textarea");
        input.value = link;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand("copy");
        document.body.removeChild(input);
        if (!copied) throw new Error("Clipboard access is unavailable");
      }
      setShareMessage("Agent invitation link copied.");
    } catch {
      setShareMessage("Unable to copy the invitation link. Please copy it from the address field or check browser permissions.");
    }
  }

  async function copyPropertyShareLink(propertyId: string) {
    setShareLoadingId(propertyId);
    setShareMessage("");

    try {
      const response = await apiFetch<{
        success: boolean;
        data: { path: string };
      }>(
        `/api/v1/agents/me/properties/${encodeURIComponent(propertyId)}/share`,
        getToken,
      );

      const url = new URL(response.data.path, window.location.origin);
      await navigator.clipboard.writeText(url.toString());
      setShareMessage("Property share link copied.");
    } catch (err) {
      setShareMessage(
        err instanceof Error ? err.message : "Unable to create the property share link.",
      );
    } finally {
      setShareLoadingId(null);
    }
  }

  async function loadPayoutInfo() {
    if (!isLoaded || !isSignedIn) return;

    setPayoutLoading(true);
    setPayoutError("");

    const [bankResult, earningsResult, bankDirectoryResult] = await Promise.allSettled([
      apiFetch<AgentPayoutBankResponse>(
        "/api/v1/agents/me/payout/bank-details",
        getToken,
      ),
      apiFetch<AgentPayoutEarningsResponse>(
        "/api/v1/agents/me/payout/earnings",
        getToken,
      ),
      apiFetch<{ success: boolean; data: AgentPayoutBankOption[] }>(
        "/api/v1/agents/me/payout/banks",
        getToken,
      ),
    ]);

    const errors: string[] = [];

    if (bankResult.status === "fulfilled") {
      const bank = bankResult.value.data;
      setPayoutBank({
        bankCode: bank?.bankCode ?? "",
        bankName: bank?.bankName ?? "",
        accountName: bank?.accountName ?? "",
        accountNumber: bank?.accountNumber ?? "",
      });
    } else {
      errors.push(
        bankResult.reason instanceof Error
          ? bankResult.reason.message
          : "Unable to load bank details.",
      );
    }

    if (bankDirectoryResult.status === "fulfilled") {
      setPayoutBanks(bankDirectoryResult.value.data ?? []);
    } else {
      errors.push(
        bankDirectoryResult.reason instanceof Error
          ? bankDirectoryResult.reason.message
          : "Unable to load the bank directory.",
      );
    }

    if (earningsResult.status === "fulfilled") {
      setPayoutEarnings({
        commissions: earningsResult.value.data?.commissions ?? [],
        referralRewards: earningsResult.value.data?.referralRewards ?? [],
      });
    } else {
      errors.push(
        earningsResult.reason instanceof Error
          ? earningsResult.reason.message
          : "Unable to load eligible earnings.",
      );
    }

    setPayoutError(errors.join(" "));
    setPayoutLoading(false);
  }

  async function savePayoutBankDetails(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPayoutError("");
    setPayoutNotice("");

    const selectedBank = payoutBanks.find((bank) => bank.code === payoutBank.bankCode);
    const details = {
      bankCode: selectedBank?.code ?? "",
      bankName: selectedBank?.name ?? "",
      accountName: payoutBank.accountName.trim(),
      accountNumber: payoutBank.accountNumber.trim(),
    };

    if (
      !details.bankCode ||
      !details.bankName ||
      !details.accountName ||
      !/^\d{10}$/.test(details.accountNumber)
    ) {
      setPayoutError(
        "Select a bank, enter the account name and provide a valid 10-digit account number.",
      );
      return;
    }

    setPayoutSaving(true);

    try {
      const response = await apiFetch<{ success: boolean; message?: string }>(
        "/api/v1/agents/me/payout/bank-details",
        getToken,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(details),
        },
      );

      if (!response.success) {
        throw new Error(response.message || "Unable to save bank details.");
      }

      setPayoutNotice(response.message || "Payout bank details saved.");
      await loadPayoutInfo();
    } catch (err) {
      setPayoutError(
        err instanceof Error ? err.message : "Unable to save bank details.",
      );
    } finally {
      setPayoutSaving(false);
    }
  }

  async function loadDashboard() {
    if (!isLoaded || !isSignedIn) return;

    setLoading(true);
    setError("");

    setReferralError("");
    const referralRequest = apiFetch<{
      success: boolean;
      data: { referralCode: string };
    }>("/api/v1/agents/me/referral", getToken)
      .then((response) => {
        const code = response.data?.referralCode ?? null;
        if (!code) {
          setReferralError("Your referral code is not available yet. Confirm that your agent account is active and verified.");
        }
        return code;
      })
      .catch((err) => {
        setReferralError(
          err instanceof Error
            ? err.message
            : "Unable to load your Agent invitation link.",
        );
        return null;
      });

    void referralRequest.then(setReferralCode);

    try {
      const [
        inspectionResponse,
        landVaultResponse,
        agentResponse,
        agentPropertiesResponse,
        landlordsResponse,
        tenantsResponse,
        moveInsResponse,
      ] = await Promise.allSettled([
        apiFetch<InspectionsResponse>(
          "/api/v1/inspections/assigned",
          getToken,
        ),
        apiFetch<LandVaultResponse>(
          "/api/v1/land-vaults/agent/assigned",
          getToken,
        ),
        apiFetch<AgentProfileResponse>(
          "/api/v1/agents/me",
          getToken,
        ),
        apiFetch<AgentPropertiesResponse>(
          "/api/v1/agents/me/properties",
          getToken,
        ),
        apiFetch<AgentClientsResponse>(
          "/api/v1/agents/me/landlords",
          getToken,
        ),
        apiFetch<AgentClientsResponse>(
          "/api/v1/agents/me/tenants",
          getToken,
        ),
        apiFetch<{
          success: boolean;
          data: Array<{ lease?: { status?: string | null } | null }>;
        }>(
          "/api/v1/move-in/agent/assigned",
          getToken,
        ),
      ]);

      const errors: string[] = [];

      if (inspectionResponse.status === "fulfilled") {
        setInspections(inspectionResponse.value.data ?? []);
      } else {
        errors.push("Unable to load inspections");
        setInspections([]);
      }

      if (landVaultResponse.status === "fulfilled") {
        setLandVaults(landVaultResponse.value.data ?? []);
      } else {
        errors.push("Unable to load LandVault assignments");
        setLandVaults([]);
      }

      if (agentResponse.status === "fulfilled") {
        setAgentProfile(agentResponse.value.data ?? null);
      } else {
        errors.push("Unable to load agent account");
        setAgentProfile(null);
      }

      if (agentPropertiesResponse.status === "fulfilled") {
        setAgentProperties(agentPropertiesResponse.value.data ?? []);
      } else {
        errors.push("Unable to load assigned properties");
        setAgentProperties([]);
      }

      if (landlordsResponse.status === "fulfilled") {
        setLandlords(landlordsResponse.value.data ?? []);
      } else {
        errors.push("Unable to load landlords");
        setLandlords([]);
      }

      if (tenantsResponse.status === "fulfilled") {
        setTenants(tenantsResponse.value.data ?? []);
      } else {
        errors.push("Unable to load tenants");
        setTenants([]);
      }

      if (moveInsResponse.status === "fulfilled") {
        setActiveTenancies(
          (moveInsResponse.value.data ?? []).filter(
            (record) => record.lease?.status === "ACTIVE",
          ).length,
        );
      } else {
        errors.push("Unable to load active tenancies");
        setActiveTenancies(0);
      }

      if (errors.length > 0) {
        setError(errors.join(" • "));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load agent dashboard",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let active = true;
    apiFetch<{
      success: boolean;
      data: { credentialCode?: string | null; credentialRevoked?: boolean };
    }>("/api/v1/agents/me/site-identity", getToken)
      .then((response) => {
        if (!active) return;
        const hasActiveFieldId = Boolean(response.data?.credentialCode?.trim()) && !response.data?.credentialRevoked;
        setFieldIdRequired(!hasActiveFieldId);
        setFieldIdCheckError(response.data?.credentialRevoked
          ? "Your Field ID has been revoked. Contact an Aviritech administrator."
          : "");
      })
      .catch((cause) => {
        if (!active) return;
        setFieldIdRequired(true);
        setFieldIdCheckError(cause instanceof Error ? cause.message : "Unable to verify your Field ID registration.");
      })
      .finally(() => {
        if (active) setFieldIdCheckComplete(true);
      });
    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    void loadPayoutInfo();
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    void loadPropertyTypes();
  }, [isLoaded, isSignedIn, getToken]);


  async function updateInspection(
    id: string,
    status: InspectionStatus,
    remarks?: string,
  ) {
    setUpdatingInspection(id);
    setError("");

    try {
      await apiFetch(`/api/v1/inspections/${id}`, getToken, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          ...(remarks ? { remarks } : {}),
        }),
      });

      setInspections((current) =>
        current.map((inspection) =>
          inspection.id === id
            ? {
                ...inspection,
                status,
                ...(remarks !== undefined ? { remarks } : {}),
              }
            : inspection,
        ),
      );
      const changedInspection=inspections.find(item=>item.id===id);
      pushAgentAlert("Inspection action saved",(changedInspection?.property?.title||"Inspection")+" marked "+formatStatus(status)+".");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update inspection",
      );
    } finally {
      setUpdatingInspection(null);
    }
  }

  // LANDVAULT_AGENT_ACTIONS_V1
  async function transitionLandVault(
    id: string,
    toStatus: AgentLandVaultTransition,
  ) {
    setUpdatingLandVault(id);
    setError("");

    const details: Record<
      AgentLandVaultTransition,
      { description: string; action: string }
    > = {
      UNDER_DUE_DILIGENCE: {
        description: "Agent started LandVault due diligence verification.",
        action: "start-due-diligence",
      },
      AGENT_APPROVED: {
        description:
          "Agent approved LandVault and submitted it for admin review.",
        action: "approve-and-submit-to-admin",
      },
      AGENT_REJECTED: {
        description: "Agent rejected LandVault during due diligence.",
        action: "reject",
      },
      DUE_DILIGENCE_PENDING: {
        description:
          "Agent returned LandVault to due diligence for further verification.",
        action: "return-to-due-diligence",
      },
      ADMIN_REVIEW: {
        description: "Agent submitted approved LandVault for admin review.",
        action: "submit-to-admin-review",
      },
    };

    try {
      await apiFetch(
        `/api/v1/land-vaults/${id}/transition`,
        getToken,
        {
          method: "POST",
          body: JSON.stringify({
            toStatus,
            description: details[toStatus].description,
            metadata: {
              source: "agent-land-vault-dashboard",
              action: details[toStatus].action,
            },
          }),
        },
      );

      setLandVaults((current) =>
        current.map((vault) =>
          vault.id === id
            ? {
                ...vault,
                status:
                  toStatus === "AGENT_APPROVED"
                    ? "ADMIN_REVIEW"
                    : toStatus,
                updatedAt: new Date().toISOString(),
              }
            : vault,
        ),
      );
      const changedVault=landVaults.find(item=>item.id===id);
      pushAgentAlert("LandVault action saved",(changedVault?.vaultCode||"LandVault")+": "+formatStatus(toStatus)+".");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update LandVault",
      );
    } finally {
      setUpdatingLandVault(null);
    }
  }

  const stats = useMemo(() => {
    const upcomingInspections = inspections.filter(
      (item) =>
        item.status === "PENDING" || item.status === "CONFIRMED",
    ).length;

    const completedInspections = inspections.filter(
      (item) => item.status === "COMPLETED",
    ).length;

    const awaitingVerification = landVaults.filter(
      (item) => item.status === "DUE_DILIGENCE_PENDING",
    ).length;

    const underDueDiligence = landVaults.filter(
      (item) => item.status === "UNDER_DUE_DILIGENCE",
    ).length;

    const agentApproved = landVaults.filter(
      (item) => item.status === "AGENT_APPROVED",
    ).length;

    const agentRejected = landVaults.filter(
      (item) => item.status === "AGENT_REJECTED",
    ).length;

    const adminReview = landVaults.filter(
      (item) => item.status === "ADMIN_REVIEW",
    ).length;

    const adminApproved = landVaults.filter(
      (item) => item.status === "ADMIN_APPROVED",
    ).length;

    const adminRejected = landVaults.filter(
      (item) => item.status === "ADMIN_REJECTED",
    ).length;

    const blockchainAnchored = landVaults.filter(
      (item) =>
        item.status === "BLOCKCHAIN_ANCHORED" ||
        Boolean(item.blockchainAnchoredAt),
    ).length;

    const certified = landVaults.filter(
      (item) =>
        item.status === "CERTIFIED" || Boolean(item.certifiedAt),
    ).length;

    return {
      upcomingInspections,
      completedInspections,
      awaitingVerification,
      underDueDiligence,
      agentApproved,
      agentRejected,
      adminReview,
      adminApproved,
      adminRejected,
      blockchainAnchored,
      certified,
    };
  }, [inspections, landVaults]);

  const recentLandVaults = useMemo(
    () =>
      [...landVaults]
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() -
            new Date(a.updatedAt).getTime(),
        )
        .slice(0, 6),
    [landVaults],
  );

  const upcomingInspections = useMemo(
    () =>
      [...inspections]
        .filter(
          (item) =>
            item.status === "PENDING" ||
            item.status === "CONFIRMED",
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime(),
        ),
    [inspections],
  );

  const inspectionTotalPages = Math.max(
    1,
    Math.ceil(upcomingInspections.length / inspectionsPerPage),
  );

  const paginatedUpcomingInspections = upcomingInspections.slice(
    (inspectionPage - 1) * inspectionsPerPage,
    inspectionPage * inspectionsPerPage,
  );

  const firstName =
    user?.firstName ||
    user?.username ||
    "Agent";

  if (!isLoaded || loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f7f7f5]">

        {/* AGENT_TIER_GOVERNANCE_CARD_V2 */}

        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
          <p className="mt-4 text-sm font-medium text-slate-600">
            Loading your agent command center...
          </p>
        </div>
      </main>
    );
  }

if (!isSignedIn) {
    return null;
  }

  const filteredPropertyOwnerOptions = propertyOwnerOptions.filter((owner) => {
    const name = [owner.firstName, owner.lastName].filter(Boolean).join(" ");
    const query = propertyOwnerSearch.trim().toLocaleLowerCase();
    return !query || name.toLocaleLowerCase().includes(query) || (owner.email ?? "").toLocaleLowerCase().includes(query);
  });

  return (
    <main className="agent-dashboard min-h-screen bg-[#f7f7f5] text-slate-900">
      <AgentNinKycPrompt />

        {fieldIdCheckComplete && fieldIdRequired && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="agent-field-id-title"
          >
            <section className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
              <header className="bg-[#111111] border-b border-[#FACC15]/40 px-6 py-5 text-white">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#FACC15]">Aviritech Agent Network</p>
                <h2 id="agent-field-id-title" className="mt-2 text-xl font-bold">Register your Agent Field ID</h2>
                <p className="mt-1 text-sm text-white/80">Every field agent must have an active, unique Aviritech Field ID before accessing field operations.</p>
              </header>
              <div className="space-y-4 p-6">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-900">Secure live selfie registration</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">Capture your site identity selfie using your device camera. Aviritech will issue your permanent Field ID and QR identity card after registration.</p>
                </div>
                {fieldIdCheckError && (
                  <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    {fieldIdCheckError}
                  </p>
                )}
                {fieldIdCheckError.includes("revoked") ? (
                  <p className="rounded-xl bg-slate-100 px-4 py-3 text-center text-sm font-semibold text-slate-700">
                    Your Field ID is disabled. Contact your Aviritech administrator to review it.
                  </p>
                ) : (
                  <Link
                    href="/agent/site-identity"
                    className="block w-full rounded-xl bg-[#FACC15] px-4 py-3 text-center text-sm font-bold text-[#111111] hover:bg-[#eabf0b]"
                  >
                    Register my Field ID
                  </Link>
                )}
                <p className="text-center text-xs text-slate-500">Field ID registration is mandatory. This prompt will clear after your identity has been registered successfully.</p>
              </div>
            </section>
          </div>
        )}

        {showCreateOwner && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Create property owner"
            onClick={closeCreateOwner}
          >
            <div
              className="w-full max-w-lg rounded-2xl bg-white shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#b28b00]">
                    Agent Network
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">
                    Create Property Owner
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Create the owner account and attach it to the property you are about to create.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeCreateOwner}
                  disabled={creatingOwner}
                  className="rounded-full px-3 py-2 text-xl font-bold text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Close create owner"
                >
                  ×
                </button>
              </div>

              <div className="space-y-4 p-5">
                {createOwnerError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                    {createOwnerError}
                  </div>
                )}

                {createOwnerSuccess && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
                    {createOwnerSuccess}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label>
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      First Name *
                    </span>
                    <input
                      type="text"
                      value={newOwner.firstName}
                      onChange={(event) =>
                        setNewOwner((current) => ({
                          ...current,
                          firstName: event.target.value,
                        }))
                      }
                      placeholder="e.g. Chinedu"
                      disabled={creatingOwner}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20 disabled:bg-slate-50"
                    />
                  </label>

                  <label>
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Last Name *
                    </span>
                    <input
                      type="text"
                      value={newOwner.lastName}
                      onChange={(event) =>
                        setNewOwner((current) => ({
                          ...current,
                          lastName: event.target.value,
                        }))
                      }
                      placeholder="e.g. Okafor"
                      disabled={creatingOwner}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20 disabled:bg-slate-50"
                    />
                  </label>

                  <label className="sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Email Address *
                    </span>
                    <input
                      type="email"
                      value={newOwner.email}
                      onChange={(event) =>
                        setNewOwner((current) => ({
                          ...current,
                          email: event.target.value,
                        }))
                      }
                      placeholder="owner@example.com"
                      disabled={creatingOwner}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20 disabled:bg-slate-50"
                    />
                  </label>

                  <label className="sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Phone Number
                    </span>
                    <input
                      type="tel"
                      value={newOwner.phoneNumber}
                      onChange={(event) =>
                        setNewOwner((current) => ({
                          ...current,
                          phoneNumber: event.target.value,
                        }))
                      }
                      placeholder="+234..."
                      disabled={creatingOwner}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20 disabled:bg-slate-50"
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                  <p className="text-[11px] font-semibold text-slate-500">
                    The new account will be created as a <span className="font-bold text-slate-700">PROPERTY_OWNER</span> in your organization. After creation, the owner will be automatically selected in the property form.
                  </p>
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeCreateOwner}
                    disabled={creatingOwner}
                    className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={createPropertyOwner}
                    disabled={
                      creatingOwner ||
                      !newOwner.firstName.trim() ||
                      !newOwner.lastName.trim() ||
                      !newOwner.email.trim()
                    }
                    className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {creatingOwner ? "Creating Owner..." : "Create & Select Owner"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {showAddProperty && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Add property"
            onClick={closeAddProperty}
          >
            <div
              className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#b28b00]">
                    Agent Property Network
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">
                    Add Property
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Create a draft property under your authorized agent account.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeAddProperty}
                  disabled={creatingProperty}
                  className="rounded-full px-3 py-2 text-xl font-bold text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Close add property"
                >
                  ×
                </button>
              </div>

              <div className="space-y-5 p-5">
                {createPropertyError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                    {createPropertyError}
                  </div>
                )}

                {createPropertySuccess && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                    {createPropertySuccess}
                  </div>
                )}

                {propertyTypesError && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-700">
                    {propertyTypesError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Property Title *
                    </span>
                    <input
                      type="text"
                      value={newProperty.title}
                      onChange={(event) =>
                        setNewProperty((current) => ({
                          ...current,
                          title: event.target.value,
                        }))
                      }
                      placeholder="e.g. 4 Bedroom Detached Duplex"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20"
                    />
                  </label>

                  <label>
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Property Owner *
                    </span>
                    <input
                      type="search"
                      value={propertyOwnerSearch}
                      onChange={(event) => setPropertyOwnerSearch(event.target.value)}
                      placeholder="Search owner by name or email"
                      aria-label="Search property owners"
                      className="mb-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20"
                    />
                    <select
                      value={newProperty.ownerId}
                      onChange={(event) =>
                        setNewProperty((current) => ({
                          ...current,
                          ownerId: event.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20"
                    >
                      <option value="">Select owner</option>
                      {filteredPropertyOwnerOptions.map((landlord) => {
                        const name =
                          [landlord.firstName, landlord.lastName]
                            .filter(Boolean)
                            .join(" ") ||
                          landlord.email ||
                          "Property Owner";

                        return (
                          <option key={landlord.id} value={landlord.id}>
                            {name}
                            {landlord.email ? ` — ${landlord.email}` : ""}
                          </option>
                        );
                      })}
                    </select>
                    {propertyOwnerOptions.length > 0 && filteredPropertyOwnerOptions.length === 0 && (
                      <p className="mt-2 text-[11px] text-slate-500">No owners match your search.</p>
                    )}

                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      {propertyOwnerOptions.length === 0 ? (
                        <p className="text-[11px] text-amber-600">
                          {propertyOwnerOptionsLoading
                            ? "Loading existing property owners..."
                            : "No existing property owner accounts are available in your organization."}
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-400">
                          Select an existing property owner in Aviritech or create a new owner account.
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={openCreateOwner}
                        disabled={creatingProperty}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-slate-700 transition hover:border-[#facc15] hover:bg-[#facc15]/10 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span className="text-sm leading-none">+</span>
                        Create New Owner
                      </button>
                    </div>
                  </label>

                  <label>
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Property Type *
                    </span>
                    <select
                      value={newProperty.propertyTypeId}
                      onChange={(event) =>
                        setNewProperty((current) => ({
                          ...current,
                          propertyTypeId: event.target.value,
                        }))
                      }
                      disabled={propertyTypesLoading}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20 disabled:bg-slate-50"
                    >
                      <option value="">
                        {propertyTypesLoading
                          ? "Loading property types..."
                          : "Select property type"}
                      </option>
                      {propertyTypes.map((propertyType) => (
                        <option
                          key={propertyType.id}
                          value={propertyType.id}
                        >
                          {propertyType.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Listing Type *
                    </span>
                    <select
                      value={newProperty.listingType}
                      onChange={(event) =>
                        setNewProperty((current) => ({
                          ...current,
                          listingType: event.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20"
                    >
                      <option value="SALE">Sale</option>
                      <option value="RENT">Rent</option>
                      <option value="SHORTLET">Shortlet</option>
                      <option value="LEASE">Lease</option>
                    </select>
                  </label>

                  <label>
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Currency
                    </span>
                    <select
                      value={newProperty.currency}
                      onChange={(event) =>
                        setNewProperty((current) => ({
                          ...current,
                          currency: event.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20"
                    >
                      <option value="NGN">NGN</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                      <option value="BTC">BTC</option>
                      <option value="ETH">ETH</option>
                      <option value="USDT">USDT</option>
                    </select>
                  </label>

                  <label>
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Price *
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={newProperty.price}
                      onChange={(event) =>
                        setNewProperty((current) => ({
                          ...current,
                          price: event.target.value,
                        }))
                      }
                      placeholder="0"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20"
                    />
                  </label>

                  <label>
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Bedrooms
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={newProperty.bedrooms}
                      onChange={(event) =>
                        setNewProperty((current) => ({
                          ...current,
                          bedrooms: event.target.value,
                        }))
                      }
                      placeholder="Optional"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20"
                    />
                  </label>

                  <label>
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Bathrooms
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={newProperty.bathrooms}
                      onChange={(event) =>
                        setNewProperty((current) => ({
                          ...current,
                          bathrooms: event.target.value,
                        }))
                      }
                      placeholder="Optional"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20"
                    />
                  </label>

                  <label className="sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-bold text-slate-600">
                      Description
                    </span>
                    <textarea
                      rows={4}
                      value={newProperty.description}
                      onChange={(event) =>
                        setNewProperty((current) => ({
                          ...current,
                          description: event.target.value,
                        }))
                      }
                      placeholder="Describe the property..."
                      className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/20"
                    />
                  </label>
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeAddProperty}
                    disabled={creatingProperty}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={() => void createAgentProperty()}
                    disabled={
                      creatingProperty ||
                      propertyTypesLoading ||
                      !newProperty.ownerId
                    }
                    className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {creatingProperty
                      ? "Creating..."
                      : "Create Draft Property"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}


        {(selectedProperty || propertyDetailLoading || propertyDetailError) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Property details"
          onClick={closePropertyDetails}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                  Agent Property Network
                </p>
                <h2 className="truncate text-lg font-bold text-slate-900">{selectedProperty?.title || "Property Details"}</h2>
                {selectedProperty && <button type="button" onClick={()=>{setPropertyEditError("");setPropertyEditMode(v=>!v);}} className="mt-1 text-xs font-bold text-amber-700">{propertyEditMode?"Cancel editing":"Edit property"}</button>}
              </div>

              <button
                type="button"
                onClick={closePropertyDetails}
                className="rounded-full px-3 py-2 text-xl font-bold text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close property details"
              >
                ×
              </button>
            </div>

            <div className="p-5">
              {propertyDetailLoading && !selectedProperty ? (
                <div className="flex min-h-48 items-center justify-center text-sm font-semibold text-slate-500">
                  Loading property details...
                </div>
              ) : propertyDetailError ? (
                <div className="rounded-xl border border-red-100 bg-red-50 p-4">
                  <p className="text-sm font-bold text-red-700">
                    {propertyDetailError}
                  </p>

                  {propertyDetailId && (
                    <button
                      type="button"
                      onClick={() => loadPropertyDetails(propertyDetailId)}
                      className="mt-3 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                    >
                      Retry
                    </button>
                  )}
                </div>
              ) : selectedProperty ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold uppercase text-slate-600">
                      {selectedProperty.status}
                    </span>

                    <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold uppercase text-slate-600">
                      {selectedProperty.listingType}
                    </span>

                    {selectedProperty.verified && (
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold uppercase text-emerald-700">
                        Verified
                      </span>
                    )}

                    {selectedProperty.propertyCode && (
                      <span className="rounded-full bg-slate-50 px-3 py-1 text-[10px] font-bold text-slate-500">
                        {selectedProperty.propertyCode}
                      </span>
                    )}
                  </div>

                  {propertyEditMode && <section className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                    <h3 className="text-sm font-bold text-slate-900">Edit property details</h3>
                    {propertyEditError && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">{propertyEditError}</p>}
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <label className="sm:col-span-2 text-xs font-semibold">Title<input value={propertyEdit.title} onChange={e=>setPropertyEdit(v=>({...v,title:e.target.value}))} maxLength={200} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm font-normal"/></label>
                      <label className="text-xs font-semibold">Listing type<select value={propertyEdit.listingType} onChange={e=>setPropertyEdit(v=>({...v,listingType:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm font-normal"><option value="SALE">Sale</option><option value="RENT">Rent</option><option value="SHORTLET">Shortlet</option><option value="LEASE">Lease</option></select></label>
                      <label className="text-xs font-semibold">Price<input type="number" min="0" step="any" value={propertyEdit.price} onChange={e=>setPropertyEdit(v=>({...v,price:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm font-normal"/></label>
                      <label className="text-xs font-semibold">Bedrooms<input type="number" min="0" step="1" value={propertyEdit.bedrooms} onChange={e=>setPropertyEdit(v=>({...v,bedrooms:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm font-normal"/></label>
                      <label className="text-xs font-semibold">Bathrooms<input type="number" min="0" step="1" value={propertyEdit.bathrooms} onChange={e=>setPropertyEdit(v=>({...v,bathrooms:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm font-normal"/></label>
                      <label className="sm:col-span-2 text-xs font-semibold">Description<textarea rows={3} maxLength={5000} value={propertyEdit.description} onChange={e=>setPropertyEdit(v=>({...v,description:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm font-normal"/></label>
                    </div>
                    <div className="mt-3 flex justify-end"><button type="button" onClick={()=>void savePropertyChanges()} disabled={propertySaving} className="rounded-lg bg-[#FACC15] px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-50">{propertySaving?"Saving...":"Save changes"}</button></div>
                  </section>}
                  <section className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold text-slate-900">Property photos</h3><label className="cursor-pointer rounded-lg bg-[#FACC15] px-3 py-2 text-xs font-bold text-slate-950">{mediaUploading?"Uploading...":"Upload photos"}<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={mediaUploading} className="hidden" onChange={async e=>{const files=Array.from(e.target.files||[]);for(const file of files)await uploadPropertyMedia(file);e.target.value="";}}/></label></div>
                    <p className="mt-1 text-xs text-slate-500">JPEG, PNG or WebP images.</p>
                    {mediaError&&<p role="alert" className="mt-2 text-xs text-red-700">{mediaError}</p>}
                    {mediaLoading?<p className="mt-3 text-xs text-slate-500">Loading photos...</p>:propertyMedia.length?<div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">{propertyMedia.map(media=><div key={media.id} className="overflow-hidden rounded-lg border"><img src={resolveMediaUrl(media.url)} alt={media.caption||"Property photo"} className="h-28 w-full object-cover"/><div className="flex items-center justify-between p-2"><span className="truncate text-[10px] text-slate-500">{media.type||"IMAGE"}</span><button type="button" onClick={()=>void removePropertyMedia(media.id)} className="text-[10px] font-bold text-red-600">Remove</button></div></div>)}</div>:<p className="mt-3 text-xs text-slate-500">No photos uploaded.</p>}
                  </section>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Property Type
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-800">
                        {selectedProperty.propertyType?.name || "—"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Price
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-800">
                        {selectedProperty.currency || "NGN"}{" "}
                        {Number(selectedProperty.price).toLocaleString()}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Bedrooms
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-800">
                        {selectedProperty.bedrooms ?? "—"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Bathrooms
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-800">
                        {selectedProperty.bathrooms ?? "—"}
                      </p>
                    </div>
                  </div>

                  {selectedProperty.address && (
                    <section>
                      <h3 className="text-sm font-bold text-slate-900">
                        Location
                      </h3>

                      <p className="mt-2 text-sm leading-6 text-slate-600">
                        {[
                          selectedProperty.address.addressLine1,
                          selectedProperty.address.addressLine2,
                          selectedProperty.address.city?.name,
                          selectedProperty.address.state?.name,
                          selectedProperty.address.country?.name,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </section>
                  )}

                  {selectedProperty.description && (
                    <section>
                      <h3 className="text-sm font-bold text-slate-900">
                        Description
                      </h3>

                      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                        {selectedProperty.description}
                      </p>
                    </section>
                  )}

                  {selectedProperty.amenities &&
                    selectedProperty.amenities.length > 0 && (
                      <section>
                        <h3 className="text-sm font-bold text-slate-900">
                          Amenities
                        </h3>

                        <div className="mt-2 flex flex-wrap gap-2">
                          {selectedProperty.amenities.map((item) => (
                            <span
                              key={item.id}
                              className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
                            >
                              {item.amenity?.name || "Amenity"}
                            </span>
                          ))}
                        </div>
                      </section>
                    )}

                  <section className="rounded-xl border border-slate-100 bg-[#fafaf8] p-4">
                    <h3 className="text-sm font-bold text-slate-900">
                      Property Owner
                    </h3>

                    <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                      <p>
                        <span className="font-semibold text-slate-400">
                          Name:
                        </span>{" "}
                        {[
                          selectedProperty.owner?.firstName,
                          selectedProperty.owner?.lastName,
                        ]
                          .filter(Boolean)
                          .join(" ") ||
                          selectedProperty.owner?.email ||
                          "—"}
                      </p>

                      <p>
                        <span className="font-semibold text-slate-400">
                          Email:
                        </span>{" "}
                        {selectedProperty.owner?.email || "—"}
                      </p>

                      <p>
                        <span className="font-semibold text-slate-400">
                          Phone:
                        </span>{" "}
                        {selectedProperty.owner?.phoneNumber || "—"}
                      </p>

                      <p>
                        <span className="font-semibold text-slate-400">
                          Account:
                        </span>{" "}
                        {selectedProperty.owner?.isActive
                          ? "Active"
                          : "Inactive"}
                      </p>
                    </div>
                  </section>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {agentAlerts.length>0 && (
        <aside aria-live="assertive" aria-label="Agent notifications" className="fixed right-3 top-20 z-[120] flex w-[min(92vw,380px)] flex-col gap-2">
          {agentAlerts.slice(0,4).map(alert=>(<div key={alert.id} role="alert" className="flex items-start gap-3 rounded-2xl border border-[#FACC15]/50 bg-[#111111] p-4 text-white shadow-2xl">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FACC15] text-sm font-black text-black">!</span>
            <div className="min-w-0 flex-1"><p className="text-sm font-bold">{alert.title}</p><p className="mt-1 text-xs leading-5 text-white/75">{alert.message}</p><p className="mt-1 text-[10px] text-white/45">{new Intl.DateTimeFormat("en-NG",{hour:"2-digit",minute:"2-digit"}).format(alert.createdAt)}</p></div>
            <button type="button" aria-label="Dismiss notification" onClick={()=>setAgentAlerts(current=>current.filter(item=>item.id!==alert.id))} className="rounded-lg px-2 py-1 text-lg leading-none text-white/60 hover:bg-white/10 hover:text-white">×</button>
          </div>))}
          <button type="button" onClick={()=>setAgentAlerts([])} className="self-end rounded-lg bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 shadow">Clear alerts</button>
        </aside>
      )}
      <div className="mx-auto max-w-7xl px-4 pb-8 pt-5 sm:px-6 lg:px-8">

        {/* Agent Network header */}
        <header className="mb-4 overflow-hidden rounded-3xl border border-slate-800 bg-[#111111] shadow-xl">
          <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#FACC15] px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-[#111827]">
                  Agent Network
                </span>
                {agentProfile?.organization?.name && (
                  <span className="truncate rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-semibold text-white/75">
                    {agentProfile.organization.name}
                  </span>
                )}
              </div>

              <h1 className="mt-3 truncate text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Welcome, {firstName}
              </h1>

              <p className="mt-1 text-sm text-white/65">
                Properties · Leads · Inspections · Earnings
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button type="button" onClick={() => void enableAgentAlerts()} className="rounded-xl border border-[#FACC15]/60 bg-[#FACC15] px-3 py-2.5 text-xs font-bold text-[#111111] transition hover:bg-[#eabf0b]">
                {soundAlertsEnabled ? "Alerts enabled" : "Enable alerts"}
              </button>
              <button
                type="button"
                onClick={loadDashboard}
                className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
              >
                Refresh
              </button>
              <UserButton />
            </div>
          </div>

          <nav className="dashboard-section-navigation flex gap-1 overflow-x-auto border-t border-white/10 bg-[#191919] px-3 py-2">
            {[
              ["Overview", "#overview"],
              ["Leads", "/dashboard/agent/leads"],
              ["Property Network", "#property-network"],
              ["Invite Agents", "#referrals"],
              ["Payouts", "#payouts"],
              ["LandVaultX", "#landvault"],
              ["Inspections", "#inspections"],
              ["Move-in / Handover", "/dashboard/agent/move-in"],
              ["Account", "#account"],
              ["My Site ID", "/agent/passport"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                {label}
              </a>
            ))}
          </nav>
        </header>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Agent Network overview */}
        <section id="overview" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
          <StatCard
            label="Awaiting Verification"
            value={stats.awaitingVerification}
            detail="Ready for agent review"
          />

          <StatCard
            label="Due Diligence"
            value={stats.underDueDiligence}
            detail="Currently being verified"
          />

          <StatCard
            label="Agent Approved"
            value={stats.agentApproved}
            detail="Approved by your review"
          />

          <StatCard
            label="Admin Review"
            value={stats.adminReview}
            detail="Submitted to administration"
          />

          <StatCard
            label="Inspections"
            value={upcomingInspections.length}
            detail={`${stats.completedInspections} completed`}
          />
        </section>

        <section aria-label="Agent workspace modules" className="agent-module-launcher mt-4">
          <div className="agent-module-launcher__heading">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9a7600]">Workspace</p>
              <h2 className="mt-1 text-base font-bold text-slate-900">Your tools</h2>
            </div>
            <span className="text-xs font-medium text-slate-400">Choose a workspace</span>
          </div>
          <div className="agent-module-launcher__grid">
            <button type="button" onClick={openAddProperty} className="agent-module-tile agent-module-tile--featured">
              <span className="agent-module-tile__icon"><PlusCircle size={22} /></span><span className="agent-module-tile__label">Add property</span>
            </button>
            <Link href="/dashboard/agent#property-network" className="agent-module-tile">
              <span className="agent-module-tile__icon"><Building2 size={22} /></span><span className="agent-module-tile__label">Properties</span>
            </Link>
            <Link href="/dashboard/agent/leads" className="agent-module-tile">
              <span className="agent-module-tile__icon"><UsersRound size={22} /></span><span className="agent-module-tile__label">Leads</span>
            </Link>
            <Link href="/dashboard/agent#inspections" className="agent-module-tile">
              <span className="agent-module-tile__icon"><ClipboardCheck size={22} /></span><span className="agent-module-tile__label">Inspections</span>
            </Link>
            <Link href="/dashboard/agent#referrals" className="agent-module-tile">
              <span className="agent-module-tile__icon"><UserPlus size={22} /></span><span className="agent-module-tile__label">Invite agents</span>
            </Link>
            <Link href="/dashboard/agent#payouts" className="agent-module-tile">
              <span className="agent-module-tile__icon"><Wallet size={22} /></span><span className="agent-module-tile__label">Earnings</span>
            </Link>
            <Link href="/dashboard/agent/land-vaults" className="agent-module-tile">
              <span className="agent-module-tile__icon"><ShieldCheck size={22} /></span><span className="agent-module-tile__label">LandVaultX</span>
            </Link>
            <Link href="/dashboard/agent/move-in" className="agent-module-tile">
              <span className="agent-module-tile__icon"><KeyRound size={22} /></span><span className="agent-module-tile__label">Move-in</span>
            </Link>
            <Link href="/agent/passport" className="agent-module-tile">
              <span className="agent-module-tile__icon"><UserRound size={22} /></span><span className="agent-module-tile__label">Agent ID</span>
            </Link>
            <Link href="/dashboard/agent/aero" className="agent-module-tile">
              <span className="agent-module-tile__icon"><Plane size={22} /></span><span className="agent-module-tile__label">Aero operations</span>
            </Link>
            <Link href="/dashboard/agent/move-in" className="agent-module-tile">
              <span className="agent-module-tile__icon"><MapPinned size={22} /></span><span className="agent-module-tile__label">Handover</span>
            </Link>
          </div>
        </section>

        <section
          id="referrals"
          className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b28b00]">
                Agent invitations
              </p>
              <h2 className="mt-1 text-lg font-bold text-slate-900">
                Grow your Agent network
              </h2>
              <p className="mt-1 max-w-xl text-sm text-slate-500">
                Share your invitation link with people who want to register as
                Aviritech Agents.
              </p>
              {referralCode && (
                <p className="mt-2 text-xs text-slate-500">
                  Your referral code:{" "}
                  <span className="font-bold tracking-wider text-slate-800">
                    {referralCode}
                  </span>
                </p>
              )}
              {referralError && (
                <p role="status" className="mt-2 max-w-xl text-xs font-medium text-amber-700">
                  {referralError}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={copyAgentReferralLink}
              disabled={!referralCode}
              className="shrink-0 rounded-xl bg-[#facc15] px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-[#eab308] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {referralCode ? "Copy Agent invitation link" : "Invitation link unavailable"}
            </button>
          </div>
          {shareMessage && (
            <p role="status" className="mt-3 text-xs font-medium text-slate-600">
              {shareMessage}
            </p>
          )}
        </section>

        <section
          id="payouts"
          className="mt-5 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b28b00]">
                Agent finance
              </p>
              <h2 className="mt-1 text-lg font-bold text-slate-900">
                Payout details and earnings
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Maintain your receiving bank account and review eligible unpaid earnings.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadPayoutInfo()}
              disabled={payoutLoading}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {payoutLoading ? "Refreshing..." : "Refresh earnings"}
            </button>
          </div>

          {payoutError && (
            <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {payoutError}
            </p>
          )}
          {payoutNotice && (
            <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              {payoutNotice}
            </p>
          )}

          <div className="mt-5 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
            <form
              onSubmit={savePayoutBankDetails}
              className="rounded-xl border border-slate-200 p-4"
            >
              <h3 className="font-bold text-slate-900">Receiving bank account</h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                These details belong to your agent account and will be used for manually processed payouts.
              </p>

              <div className="mt-4 space-y-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Bank
                  <input
                    type="search"
                    value={payoutBankSearch}
                    onChange={(event) => setPayoutBankSearch(event.target.value)}
                    placeholder="Search bank name..."
                    autoComplete="off"
                    disabled={payoutBanks.length === 0 || payoutLoading}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal"
                    aria-label="Search banks"
                  />
                  <select
                    value={payoutBank.bankCode}
                    onChange={(event) => {
                      const selected = payoutBanks.find((bank) => bank.code === event.target.value);
                      setPayoutBank((current) => ({
                        ...current,
                        bankCode: selected?.code ?? "",
                        bankName: selected?.name ?? "",
                      }));
                    }}
                    required
                    disabled={payoutBanks.length === 0 || payoutLoading}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal"
                  >
                    <option value="">{payoutBanks.length ? (payoutBanks.some((bank) => bank.name.toLowerCase().includes(payoutBankSearch.trim().toLowerCase())) ? "Select your bank" : "No matching banks") : "Loading banks..."}</option>
                    {payoutBanks
                      .filter((bank) => bank.name.toLowerCase().includes(payoutBankSearch.trim().toLowerCase()))
                      .map((bank) => (
                      <option key={String(bank.id) + "-" + bank.code} value={bank.code}>{bank.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Account name
                  <input
                    value={payoutBank.accountName}
                    onChange={(event) => setPayoutBank((current) => ({ ...current, accountName: event.target.value }))}
                    required
                    maxLength={150}
                    autoComplete="off"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal"
                    placeholder="Name registered with the bank"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  10-digit account number
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    value={payoutBank.accountNumber}
                    onChange={(event) => setPayoutBank((current) => ({
                      ...current,
                      accountNumber: event.target.value.replace(/\D/g, "").slice(0, 10),
                    }))}
                    required
                    autoComplete="off"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal"
                    placeholder="0123456789"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={payoutSaving || payoutLoading}
                className="mt-4 w-full rounded-xl bg-[#FACC15] px-4 py-3 text-sm font-bold text-slate-950 hover:bg-yellow-400 disabled:opacity-50"
              >
                {payoutSaving ? "Saving..." : "Save bank details"}
              </button>
            </form>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-bold text-slate-900">Eligible unpaid commissions</h3>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                    {payoutEarnings.commissions.length}
                  </span>
                </div>
                {payoutLoading ? (
                  <p className="mt-3 text-sm text-slate-500">Loading eligible commissions...</p>
                ) : payoutEarnings.commissions.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No eligible unpaid commissions recorded.</p>
                ) : (
                  <div className="mt-3 divide-y divide-slate-100">
                    {payoutEarnings.commissions.map((earning) => (
                      <div key={earning.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-800">
                            {(earning.source || "COMMISSION").replaceAll("_", " ")}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {earning.paymentReference} · {new Date(earning.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <p className="text-sm font-bold text-slate-900">
                          {new Intl.NumberFormat("en-NG", {
                            style: "currency",
                            currency: earning.currency,
                            maximumFractionDigits: 2,
                          }).format(Number(earning.amount))}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-bold text-slate-900">Referral rewards</h3>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                    {payoutEarnings.referralRewards.length}
                  </span>
                </div>
                {payoutLoading ? (
                  <p className="mt-3 text-sm text-slate-500">Loading referral rewards...</p>
                ) : payoutEarnings.referralRewards.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No eligible unpaid referral rewards recorded.</p>
                ) : (
                  <div className="mt-3 divide-y divide-slate-100">
                    {payoutEarnings.referralRewards.map((earning) => (
                      <div key={earning.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-800">
                            Referral reward · {earning.percentage ?? "—"}%
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {earning.paymentReference} · {new Date(earning.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <p className="text-sm font-bold text-slate-900">
                          {new Intl.NumberFormat("en-NG", {
                            style: "currency",
                            currency: earning.currency,
                            maximumFractionDigits: 2,
                          }).format(Number(earning.amount))}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <p className="text-xs leading-5 text-slate-500">
                These are eligible unpaid records, not a confirmed weekly payout. Payment is processed separately by Aviritech after review and independent transfer verification.
              </p>
            </div>
          </div>
        </section>

        {/* Network capability strip */}
        <section
          id="property-network"
          className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_0.85fr]"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#b28b00]">
                  Property Network
                </p>
                <h2 className="mt-1 text-lg font-bold">
                  Your agent workspace
                </h2>
                <p className="mt-1 max-w-xl text-sm leading-6 text-slate-500">
                  Your assigned properties, landlord relationships and tenant
                  relationships are connected directly to your Agent Network
                  workspace.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/dashboard/agent/leads"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#facc15] hover:bg-amber-50"
                >
                  Lead pipeline
                </Link>
                <button
                type="button"
                onClick={openAddProperty}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#facc15] px-4 py-2.5 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-[#f5c518] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="text-base leading-none">+</span>
                Add Property
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-slate-100 bg-[#fafaf8] p-4">
                <p className="text-xs font-semibold text-slate-400">
                  Assigned Properties
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-800">
                  {agentProperties.length}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Properties assigned to you
                </p>
              </div>

              <div className="rounded-xl border border-slate-100 bg-[#fafaf8] p-4">
                <p className="text-xs font-semibold text-slate-400">
                  Landlords
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-800">
                  {landlords.length}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Property owners in your network
                </p>
              </div>



              <div className="rounded-xl border border-slate-100 bg-[#fafaf8] p-4">
                <p className="text-xs font-semibold text-slate-400">
                  Active Tenancies
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-800">
                  {activeTenancies}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Leases currently marked active
                </p>
                <Link
                  href="/dashboard/agent/move-in"
                  className="mt-3 inline-flex text-xs font-semibold text-[#1A3C6E] hover:underline"
                >
                  View move-in records
                </Link>
              </div>
            </div>


            <div className="mt-5 rounded-xl border border-slate-100 bg-white p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#b28b00]">
                    Property Owners
                  </p>
                  <h3 className="mt-1 text-sm font-bold text-slate-800">
                    Landlords in your network
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Owners connected to properties assigned to your agent account.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                    {landlords.length}
                  </span>
                  <button
                    type="button"
                    onClick={openCreateOwner}
                    className="rounded-lg bg-[#facc15] px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-[#eab308]"
                  >
                    + Add owner
                  </button>
                </div>
              </div>

              {landlords.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                  <p className="text-sm font-semibold text-slate-600">
                    No property owners in your network yet.
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Owners will appear here when they are connected to your assigned properties.
                  </p>
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {landlords.map((landlord) => {
                    const landlordName =
                      [landlord.firstName, landlord.lastName]
                        .filter(Boolean)
                        .join(" ") ||
                      landlord.email ||
                      "Property Owner";

                    return (
                      <div
                        key={landlord.id}
                        className="rounded-xl border border-slate-100 bg-[#fafaf8] p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-800">
                              {landlordName}
                            </p>

                            {landlord.email && (
                              <p className="mt-1 truncate text-xs text-slate-500">
                                {landlord.email}
                              </p>
                            )}

                            {landlord.phoneNumber && (
                              <p className="mt-1 text-xs text-slate-500">
                                {landlord.phoneNumber}
                              </p>
                            )}
                          </div>

                          {landlord.isVerified && (
                            <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                              Verified
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>


            <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    Assigned Properties
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Properties currently assigned to your agent account.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-600">
                    {agentProperties.length}
                  </span>
                  <button
                    type="button"
                    onClick={openAddProperty}
                    className="rounded-lg bg-[#facc15] px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-[#eab308]"
                  >
                    + Add property
                  </button>
                </div>
              </div>

              {agentProperties.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { label: "Draft", value: agentProperties.filter((item) => item.status === "DRAFT").length },
                    { label: "Under review", value: agentProperties.filter((item) => ["PENDING_APPROVAL", "UNDER_REVIEW"].includes(item.status)).length },
                    { label: "Available", value: agentProperties.filter((item) => ["AVAILABLE", "ACTIVE"].includes(item.status)).length },
                    { label: "Occupied / closed", value: agentProperties.filter((item) => ["RENTED", "LEASED", "SOLD"].includes(item.status)).length },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-slate-200 bg-white px-3 py-3">
                      <p className="text-xl font-bold text-slate-900">{item.value}</p>
                      <p className="mt-1 text-[11px] font-medium text-slate-500">{item.label}</p>
                    </div>
                  ))}
                </div>
              )}

              {agentProperties.length === 0 ? (
                <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-white px-4 py-6 text-center">
                  <p className="text-sm font-semibold text-slate-600">
                    No properties assigned yet
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Properties assigned to you will appear here.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {agentProperties.slice(0, 8).map((property) => {
                    const ownerName =
                      [
                        property.owner?.firstName,
                        property.owner?.lastName,
                      ]
                        .filter(Boolean)
                        .join(" ") ||
                      property.owner?.email ||
                      "Property owner";

                    const numericPrice = Number(property.price);

                    const priceLabel = Number.isFinite(numericPrice)
                      ? `${property.currency || "NGN"} ${numericPrice.toLocaleString()}`
                      : `${property.currency || "NGN"} ${String(property.price)}`;

                    return (
                      <div
                        key={property.id}
                        className="rounded-xl border border-white bg-white p-4 shadow-sm"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-800">
                              {property.title}
                            </p>

                            <p className="mt-1 text-xs text-slate-400">
                              {property.propertyCode || property.id}
                            </p>
                          </div>

                          <span className="w-fit rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                            {property.status}
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-slate-500 sm:grid-cols-3">
                          <div>
                            <span className="font-semibold text-slate-400">
                              Listing
                            </span>
                            <p className="mt-0.5 font-semibold text-slate-700">
                              {property.listingType}
                            </p>
                          </div>

                          <div>
                            <span className="font-semibold text-slate-400">
                              Owner
                            </span>
                            <p className="mt-0.5 truncate font-semibold text-slate-700">
                              {ownerName}
                            </p>
                          </div>

                          <div>
                            <span className="font-semibold text-slate-400">
                              Price
                            </span>
                            <p className="mt-0.5 font-semibold text-slate-700">
                              {priceLabel}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => copyPropertyShareLink(property.id)}
                            disabled={shareLoadingId === property.id}
                            className="rounded-lg border border-[#e4bd18] bg-[#fff9dc] px-3 py-2 text-xs font-bold text-slate-800 transition hover:bg-[#fff1a8] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {shareLoadingId === property.id
                              ? "Preparing link..."
                              : "Copy Share Link"}
                          </button>
                          <button
                            type="button"
                            onClick={() => loadPropertyDetails(property.id)}
                            disabled={
                              propertyDetailLoading &&
                              propertyDetailId === property.id
                            }
                            className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {propertyDetailLoading &&
                            propertyDetailId === property.id
                              ? "Loading..."
                              : "View Details"}
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {agentProperties.length > 8 && (
                    <p className="pt-1 text-center text-xs text-slate-400">
                      Showing 8 of {agentProperties.length} assigned
                      properties.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Link href="/dashboard/agent/move-in" className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-[#facc15] hover:shadow-md">
                <div>
                  <p className="text-sm font-bold text-slate-900">Move-in & handover</p>
                  <p className="mt-1 text-xs text-slate-500">Manage tenant handovers</p>
                </div>
                <span className="text-lg text-slate-400 transition group-hover:translate-x-1 group-hover:text-slate-900">→</span>
              </Link>
              <Link href="/dashboard/agent/leads" className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-[#facc15] hover:shadow-md">
                <div>
                  <p className="text-sm font-bold text-slate-900">Lead pipeline</p>
                  <p className="mt-1 text-xs text-slate-500">Discover, save and follow up</p>
                </div>
                <span className="text-lg text-slate-400 transition group-hover:translate-x-1 group-hover:text-slate-900">→</span>
              </Link>
            </div>
          </div>

          <div
            id="account"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
                        {/* AGENT_TIER_GOVERNANCE_CARD_V1 */}
                        <AgentClearanceStatusCard />
            <AgentVerificationIdCard />
            <div className="mt-3 flex justify-end">
              <Link href="/agent/passport" className="inline-flex items-center rounded-lg border border-[#1A3C6E]/20 px-4 py-2 text-xs font-bold text-[#1A3C6E] hover:bg-slate-50">
                Open my Agent passport
              </Link>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-lg font-bold tracking-tight text-slate-950">
                  Agent Account
                </p>
                <h2 className="mt-1 text-lg font-bold">
                  Profile & verification
                </h2>
              </div>

              <span
                className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                  agentProfile?.isVerified
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                {agentProfile?.isVerified ? "Verified" : "Verification pending"}
              </span>
            </div>

            <div className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">Agent</span>
                <span className="font-semibold text-slate-700">
                  {[agentProfile?.firstName, agentProfile?.lastName]
                    .filter(Boolean)
                    .join(" ") || firstName}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">Organization</span>
                <span className="font-semibold text-slate-700">
                  {agentProfile?.organization?.name || "—"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">Account</span>
                <span className="font-semibold text-emerald-700">
                  {agentProfile?.isActive ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* LandVaultX summary */}
        <section id="landvault" className="mt-6 overflow-hidden rounded-2xl border border-black/5 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#b28b00]">
                LandVaultX
              </p>

              <h2 className="mt-1 text-lg font-bold leading-tight sm:text-xl">
                Verification workload
              </h2>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                Track every assigned land asset through verification,
                administration and blockchain certification.
              </p>
            </div>

            <div className="shrink-0 text-sm font-medium text-slate-500">
              {landVaults.length} assigned asset
              {landVaults.length === 1 ? "" : "s"}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 lg:grid-cols-4">
            <PipelineCard
              label="Awaiting verification"
              value={stats.awaitingVerification}
              tone="amber"
            />
            <PipelineCard
              label="Under due diligence"
              value={stats.underDueDiligence}
              tone="blue"
            />
            <PipelineCard
              label="Agent approved"
              value={stats.agentApproved}
              tone="green"
            />
            <PipelineCard
              label="Agent rejected"
              value={stats.agentRejected}
              tone="red"
            />
            <PipelineCard
              label="Submitted to admin"
              value={stats.adminReview}
              tone="amber"
            />
            <PipelineCard
              label="Admin approved"
              value={stats.adminApproved}
              tone="green"
            />
            <PipelineCard
              label="Blockchain anchored"
              value={stats.blockchainAnchored}
              tone="blue"
            />
            <PipelineCard
              label="Certified"
              value={stats.certified}
              tone="green"
            />
          </div>

          <a
            href="/dashboard/agent/land-vaults"
            className="mt-4 flex w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 sm:mt-5 sm:inline-flex sm:w-auto"
          >
            Open LandVault Dashboard
            <span className="ml-2" aria-hidden="true">
              →
            </span>
          </a>
          <a
            href="/dashboard/agent/aero"
            className="mt-3 flex w-full items-center justify-center rounded-xl border border-yellow-300 bg-yellow-50 px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-yellow-100 sm:mt-3 sm:inline-flex sm:w-auto sm:ml-2"
          >
            Open Aero Drone Workspace
            <span className="ml-2" aria-hidden="true">→</span>
          </a>
        </section>

        {/* Main two-column workspace */}
        <section className="mt-6 grid gap-6 xl:grid-cols-[1.45fr_1fr]">
          {/* LandVault portfolio */}
          <div className="rounded-2xl border border-black/5 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-950">LandVault portfolio</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Assigned verification and certification workload
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {recentLandVaults.length} shown
              </span>
            </div>

            {recentLandVaults.length === 0 ? (
              <EmptyState
                title="No LandVault assignments"
                description="Assigned LandVault verification work will appear here."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {recentLandVaults.map((vault) => (
                  <LandVaultRow
                    key={vault.id}
                    vault={vault}
                    onTransition={transitionLandVault}
                    updating={updatingLandVault === vault.id}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Upcoming inspections */}
          <div id="inspections" className="rounded-2xl border border-black/5 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-950">Upcoming inspections</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Your assigned property inspections
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {upcomingInspections.length}
              </span>
            </div>

            {upcomingInspections.length === 0 ? (
              <EmptyState
                title="No upcoming inspections"
                description="Assigned inspections will appear here."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {paginatedUpcomingInspections.map((inspection) => (
                  <div key={inspection.id} className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">
                          {inspection.property.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {inspection.property.address?.addressLine1 ||
                            "Address unavailable"}
                        </p>
                      </div>

                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusClass(
                          inspection.status,
                        )}`}
                      >
                        {formatStatus(inspection.status)}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="text-slate-400">Customer</p>
                        <p className="mt-1 font-medium text-slate-700">
                          {getCustomerName(inspection)}
                        </p>
                      </div>

                      <div>
                        <p className="text-slate-400">Scheduled</p>
                        <p className="mt-1 font-medium text-slate-700">
                          {formatDateTime(inspection.scheduledAt)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {inspection.status === "PENDING" && (
                        <>
                          <button
                            type="button"
                            disabled={updatingInspection === inspection.id}
                            onClick={() =>
                              updateInspection(inspection.id, "CONFIRMED")
                            }
                            className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {updatingInspection === inspection.id
                              ? "Processing..."
                              : "Accept inspection"}
                          </button>

                          <button
                            type="button"
                            disabled={updatingInspection === inspection.id}
                            onClick={() => {
                              const reason = window.prompt(
                                "Why are you rejecting this inspection?",
                              );
                              if (reason === null) return;

                              updateInspection(
                                inspection.id,
                                "REJECTED",
                                reason.trim() || "Rejected by assigned agent",
                              );
                            }}
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </>
                      )}

                      {inspection.status === "CONFIRMED" && (
                        <>
                          <button
                            type="button"
                            disabled={updatingInspection === inspection.id}
                            onClick={() =>
                              updateInspection(inspection.id, "COMPLETED")
                            }
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                          >
                            Complete
                          </button>

                          <button
                            type="button"
                            disabled={updatingInspection === inspection.id}
                            onClick={() =>
                              updateInspection(inspection.id, "CANCELLED")
                            }
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {inspectionTotalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
                <p className="text-xs text-slate-500">
                  Page {inspectionPage} of {inspectionTotalPages}
                  {" · "}
                  {upcomingInspections.length} inspections
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={inspectionPage <= 1}
                    onClick={() =>
                      setInspectionPage((page) => Math.max(1, page - 1))
                    }
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={inspectionPage >= inspectionTotalPages}
                    onClick={() =>
                      setInspectionPage((page) =>
                        Math.min(inspectionTotalPages, page + 1),
                      )
                    }
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Validation pipeline */}
        <section className="mt-6 rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#b28b00]">
              Validation pipeline
            </p>
            <h2 className="mt-1 text-xl font-bold">
              LandVault lifecycle
            </h2>
          </div>

          <div className="mt-5 grid gap-2 overflow-x-auto md:grid-cols-8">
            {[
              ["Owner submitted", stats.awaitingVerification],
              ["Agent validating", stats.underDueDiligence],
              ["Agent approved", stats.agentApproved],
              ["Admin review", stats.adminReview],
              ["Admin approved", stats.adminApproved],
              ["Blockchain", stats.blockchainAnchored],
              ["Certified", stats.certified],
            ].map(([label, value]) => (
              <div
                key={String(label)}
                className="min-w-[130px] rounded-xl border border-slate-100 bg-slate-50 p-4"
              >
                <p className="text-2xl font-bold text-slate-900">
                  {value}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Recent activity */}
        <section className="mt-6 rounded-2xl border border-black/5 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-lg font-bold tracking-tight text-slate-950">Recent LandVault activity</h2>
            <p className="mt-1 text-xs text-slate-500">
              Latest verification events from your assigned portfolio
            </p>
          </div>

          {landVaults.every(
            (vault) => !vault.verificationEvents?.length,
          ) ? (
            <EmptyState
              title="No verification events yet"
              description="LandVault activity will appear as verification progresses."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {landVaults
                .flatMap((vault) =>
                  (vault.verificationEvents ?? []).map((event) => ({
                    ...event,
                    vault,
                  })),
                )
                .sort(
                  (a, b) =>
                    new Date(b.createdAt).getTime() -
                    new Date(a.createdAt).getTime(),
                )
                .slice(0, 8)
                .map((event) => (
                  <div
                    key={`${event.vault.id}-${event.id}`}
                    className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {event.vault.vaultCode}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusClass(
                            event.status,
                          )}`}
                        >
                          {formatStatus(event.status)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {event.description ||
                          formatStatus(event.type)}
                      </p>
                    </div>

                    <p className="text-xs text-slate-400">
                      {formatDateTime(event.createdAt)}
                    </p>
                  </div>
                ))}
            </div>
          )}
        </section>

        {/* Footer summary */}
        <footer className="dashboard-shell-footer mt-6 grid gap-4 rounded-2xl border border-transparent p-4 pb-8 sm:grid-cols-3">
          <SummaryItem
            label="Assigned assets"
            value={landVaults.length}
          />
          <SummaryItem
            label="Rejected"
            value={stats.agentRejected + stats.adminRejected}
          />
          <SummaryItem
            label="Certified"
            value={stats.certified}
          />
        </footer>
      </div>
    </main>
  );
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{detail}</p>
    </div>
  );
}

function PipelineCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "amber" | "blue" | "green" | "red";
}) {
  const classes = {
    amber: "border-amber-100 bg-amber-50",
    blue: "border-blue-100 bg-blue-50",
    green: "border-emerald-100 bg-emerald-50",
    red: "border-red-100 bg-red-50",
  };

  return (
    <div className={`rounded-xl border p-4 ${classes[tone]}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="mt-1 text-xs font-medium text-slate-600">
        {label}
      </p>
    </div>
  );
}

function LandVaultRow({
  vault,
  onTransition,
  updating,
}: {
  vault: LandVault;
  onTransition: (
    id: string,
    toStatus: AgentLandVaultTransition,
  ) => Promise<void>;
  updating: boolean;
}) {
  const propertyName =
    vault.property.title ||
    vault.property.propertyCode ||
    "Land property";

  const location = [
    vault.property.address?.city,
    vault.property.address?.state,
  ]
    .filter(Boolean)
    .join(", ");

  let actionButtons: React.ReactNode = null;

  switch (vault.status) {
    case "DUE_DILIGENCE_PENDING":
      actionButtons = (
        <button
          type="button"
          disabled={updating}
          onClick={() =>
            onTransition(vault.id, "UNDER_DUE_DILIGENCE")
          }
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {updating ? "Updating..." : "Start due diligence"}
        </button>
      );
      break;

    case "UNDER_DUE_DILIGENCE":
      actionButtons = (
        <>
          <button
            type="button"
            disabled={updating}
            onClick={() =>
              onTransition(vault.id, "AGENT_APPROVED")
            }
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {updating ? "Submitting..." : "Approve & submit"}
          </button>

          <button
            type="button"
            disabled={updating}
            onClick={() =>
              onTransition(vault.id, "AGENT_REJECTED")
            }
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Reject
          </button>
        </>
      );
      break;

    case "AGENT_REJECTED":
      actionButtons = (
        <button
          type="button"
          disabled={updating}
          onClick={() =>
            onTransition(vault.id, "DUE_DILIGENCE_PENDING")
          }
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {updating ? "Updating..." : "Return to due diligence"}
        </button>
      );
      break;

    case "AGENT_APPROVED":
      /*
       * The backend treats AGENT_APPROVED as the audit milestone and
       * atomically advances the successful approval request to ADMIN_REVIEW.
       * Do not expose a second client-side submission action.
       */
      actionButtons = (
        <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700">
          Submitted to admin
        </span>
      );
      break;
  }

  return (
    <div className="p-5 transition hover:bg-slate-50/70">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{vault.vaultCode}</span>

            <span
              className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${statusClass(
                vault.status,
              )}`}
            >
              {formatStatus(vault.status)}
            </span>
          </div>

          <h3 className="mt-2 truncate font-medium text-slate-800">
            {propertyName}
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            {location || "Location unavailable"}
          </p>

          <p className="mt-2 text-xs text-slate-400">
            Stage:{" "}
            <span className="font-medium text-slate-600">
              {getLandVaultStage(vault)}
            </span>
            {" • "}
            Updated {formatDate(vault.updatedAt)}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actionButtons}

          <Link
            href={`/dashboard/agent/land-vaults/${vault.id}`}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Open verification
          </Link>
        </div>
      </div>
    </div>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="px-5 py-12 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-xl">
        —
      </div>
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
        {description}
      </p>
    </div>
  );
}

function SummaryItem({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}
