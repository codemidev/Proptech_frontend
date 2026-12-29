"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

export default function ServicePaymentCallbackPage() {
  const { getToken, isLoaded } = useAuth();
  const [message, setMessage] = useState("Verifying your payment with Flutterwave…");
  const [state, setState] = useState<"loading"|"success"|"pending"|"failed">("loading");
  useEffect(() => {
    if (!isLoaded) return;
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("tx_ref") || params.get("reference") || "";
    const transactionId = params.get("transaction_id") || params.get("id") || "";
    if (!reference) { setMessage("Payment reference was not returned. Check your service requests before retrying."); setState("failed"); return; }
    let cancelled = false;
    void apiFetch<{success:boolean;data:{status:string}}>("/api/v1/payments/verify?reference="+encodeURIComponent(reference)+"&transactionId="+encodeURIComponent(transactionId),getToken)
      .then(result => {
        if(cancelled)return;
        if(result.data.status==="SUCCESS"){setMessage("Payment confirmed. Your paid service request has been sent to the verified vendor.");setState("success");}
        else if(result.data.status==="PENDING"){setMessage("Flutterwave is still confirming this payment. Check your service requests again shortly.");setState("pending");}
        else {setMessage("Payment was not successful. Your service request has not been released to the vendor.");setState("failed");}
      })
      .catch(error=>{if(cancelled)return;setMessage(error instanceof Error?error.message:"We could not verify the payment. Please check your service requests.");setState("failed");});
    return()=>{cancelled=true;};
  },[getToken,isLoaded]);
  return <main className="grid min-h-screen place-items-center bg-[#F7F7F5] p-4"><section className="w-full max-w-lg rounded-3xl border bg-white p-8 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-yellow-100 text-2xl">{state==="success"?"✓":state==="loading"?"…":"!"}</div><h1 className="mt-5 text-2xl font-black">{state==="success"?"Payment confirmed":state==="pending"?"Payment pending":"Payment status"}</h1><p className="mt-3 text-sm text-slate-600">{message}</p><Link href="/marketplace/services" className="mt-6 inline-flex rounded-xl bg-[#FACC15] px-5 py-3 text-sm font-black">View my service requests</Link></section></main>;
}
