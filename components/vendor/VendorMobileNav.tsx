"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Package, Truck, BriefcaseBusiness, ShieldCheck } from "lucide-react";

const items = [
  { href: "/dashboard/vendor", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/vendor/operations", label: "Warehouse", icon: Truck },
  { href: "/dashboard/vendor/services", label: "Services", icon: BriefcaseBusiness },
  { href: "/dashboard/vendor/verification", label: "Verification", icon: ShieldCheck },
];

export default function VendorMobileNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Vendor navigation" className="fixed inset-x-0 bottom-0 z-[800] border-t border-slate-200 bg-white/95 px-2 pt-2 pb-[max(env(safe-area-inset-bottom),8px)] backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-xl grid-cols-4 gap-1">
        {items.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold transition-colors ${active ? "bg-[#FFF7D6] text-[#171717]" : "text-slate-500 hover:bg-slate-50"}`}>
            <Icon size={19} strokeWidth={active ? 2.4 : 1.9} />
            <span>{label}</span>
          </Link>;
        })}
      </div>
    </nav>
  );
}
