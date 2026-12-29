"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Truck, BriefcaseBusiness, ShieldCheck } from "lucide-react";

const items = [
  { href: "/dashboard/vendor", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/vendor/operations", label: "Warehouse", icon: Truck },
  { href: "/dashboard/vendor/services", label: "Services", icon: BriefcaseBusiness },
  { href: "/dashboard/vendor/verification", label: "Verify", icon: ShieldCheck },
];

export default function VendorMobileNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Vendor navigation" className="fixed inset-x-0 bottom-0 z-[800] w-full max-w-[100vw] overflow-hidden border-t border-slate-200 bg-white px-1 pt-1.5 pb-[max(env(safe-area-inset-bottom),6px)] lg:hidden">
      <div className="grid w-full min-w-0 grid-cols-4 gap-0.5">
        {items.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 w-full min-h-14 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg px-0.5 text-[9px] leading-tight font-semibold transition-colors ${active ? "bg-[#FFF7D6] text-[#171717]" : "text-slate-500 hover:bg-slate-50"}`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
              <span className="block w-full truncate text-center whitespace-nowrap">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
