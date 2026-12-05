import { PanelLeftClose, PanelLeftOpen, Settings, type LucideIcon } from "lucide-react";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

export interface WorkspaceRailItem {
  id: string;
  label: string;
  Icon: LucideIcon;
  active: boolean;
  onClick: () => void;
}

export function WorkspaceRail({ label, items, collapsed, onToggle }: {
  label: string; items: WorkspaceRailItem[]; collapsed: boolean; onToggle: () => void;
}) {
  return <nav className="workspace-rail" aria-label={label}>
    <WorkspaceSwitcher compact />
    <div className="workspace-rail-items">{items.map(({ id, label: name, Icon, active, onClick }) => <button key={id} type="button" className={`workspace-rail-button ${active ? "active" : ""}`} aria-label={name} aria-pressed={active} title={name} onClick={onClick}>
      <Icon size={21} strokeWidth={1.7} aria-hidden="true" /><span className="workspace-rail-tooltip" aria-hidden="true">{name}</span>
    </button>)}</div>
    <div className="workspace-rail-footer">
      <button type="button" className={`workspace-rail-button workspace-panel-toggle ${collapsed ? "panel-collapsed" : ""}`} aria-label={collapsed ? "Expand navigation panel" : "Collapse navigation panel"} aria-expanded={!collapsed} title={collapsed ? "Expand navigation panel" : "Collapse navigation panel"} onClick={onToggle}>{collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}</button>
      <button type="button" className="workspace-rail-button" aria-label="Preferences" title="Preferences" onClick={() => window.dispatchEvent(new CustomEvent("open-settings"))}><Settings size={20} /><span className="workspace-rail-tooltip" aria-hidden="true">Preferences</span></button>
    </div>
  </nav>;
}
