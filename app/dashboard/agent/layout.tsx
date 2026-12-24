import type { ReactNode } from "react";
import "./agent-workspace.css";
import { AgentWorkspaceNavigation } from "@/components/agent/AgentWorkspaceNavigation";

export default function AgentWorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="agent-workspace-shell">
      {children}
      <AgentWorkspaceNavigation />
    </div>
  );
}
