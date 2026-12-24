"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import {
  Home,
  Building2,
  ClipboardCheck,
  Users,
  MoreHorizontal,
  Wallet,
  MapPinned,
  Plane,
  UserRound,
  UserPlus,
  MonitorPlay,
  X,
} from "lucide-react";

const primaryItems = [
  { href: "/dashboard/agent", label: "Home", icon: Home, section: "home" },
  { href: "/dashboard/agent#property-network", label: "Properties", icon: Building2, section: "property-network" },
  { href: "/dashboard/agent#inspections", label: "Inspections", icon: ClipboardCheck, section: "inspections" },
  { href: "/dashboard/agent/leads", label: "Leads", icon: Users, section: "leads" },
];

const moreItems = [
  { href: "/dashboard/agent#referrals", label: "Invite agents", icon: UserPlus },
  { href: "/dashboard/agent#payouts", label: "Payments & commissions", icon: Wallet },
  { href: "/dashboard/agent/move-in", label: "Move-in & handover", icon: MapPinned },
  { href: "/dashboard/agent/land-vaults", label: "LandVaultX", icon: Building2 },
  { href: "/dashboard/agent/aero", label: "Aero operations", icon: Plane },
  { href: "/dashboard/agent/aero/simulator", label: "Aero mission simulator", icon: MonitorPlay },
  { href: "/dashboard/agent#account", label: "Agent profile", icon: UserRound },
];

export function AgentWorkspaceNavigation() {
  const pathname = usePathname();
  const { isLoaded, isSignedIn } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("home");

  useEffect(() => {
    const syncActiveSection = () => {
      const hash = window.location.hash.replace("#", "");
      const route = pathname.replace("/dashboard/agent", "").replace("/", "");
      setActiveSection(hash || route || "home");
    };

    syncActiveSection();
    window.addEventListener("hashchange", syncActiveSection);
    setMoreOpen(false);

    return () => window.removeEventListener("hashchange", syncActiveSection);
  }, [pathname]);

  const isMoreActive = moreItems.some((item) => {
    if (item.href.includes("#")) return activeSection === item.href.split("#")[1];
    return pathname === item.href || pathname.startsWith(item.href + "/");
  });

  if (!isLoaded || !isSignedIn) return null;

  return (
    <nav className="agent-mobile-navigation" aria-label="Agent workspace navigation">
      <div className="agent-mobile-navigation__bar">
        {primaryItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.section;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`agent-mobile-navigation__item ${active ? "is-active" : ""}`}
              onClick={() => setActiveSection(item.section)}
            >
              <Icon size={21} strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={`agent-mobile-navigation__item ${moreOpen || isMoreActive ? "is-active" : ""}`}
          aria-expanded={moreOpen}
          aria-controls="agent-mobile-more-menu"
          onClick={() => setMoreOpen((open) => !open)}
        >
          {moreOpen ? <X size={21} /> : <MoreHorizontal size={21} />}
          <span>More</span>
        </button>
      </div>
      {moreOpen && (
        <div id="agent-mobile-more-menu" className="agent-mobile-navigation__menu">
          {moreItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => {
                  const hash = item.href.split("#")[1];
                  const route = item.href.replace("/dashboard/agent", "").replace(/^\/+/, "");
                  setActiveSection(hash || route || "home");
                  setMoreOpen(false);
                }}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </nav>
  );
}
