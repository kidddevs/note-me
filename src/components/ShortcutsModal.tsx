import { Keyboard, Search, X } from "lucide-react";
import { useState } from "react";
import { useDialogFocus } from "./useDialogFocus";

interface ShortcutGroup {
  category: string;
  shortcuts: { keys: string[]; description: string }[];
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    category: "General & Navigation",
    shortcuts: [
      { keys: ["⌘", "N"], description: "New note" },
      { keys: ["⌘", "⌥", "N"], description: "New manuscript" },
      { keys: ["⌘", "T"], description: "New tab / Browse all" },
      { keys: ["⌘", "W"], description: "Close active tab" },
      { keys: ["⌘", "K"], description: "Command palette" },
      { keys: ["⌘", "⌃", "S"], description: "Toggle sidebar" },
      { keys: ["⌘", "⇧", "T"], description: "Toggle appearance (Dark/Light)" },
      { keys: ["⌘", "⇧", "}"], description: "Next tab" },
      { keys: ["⌘", "⇧", "{"], description: "Previous tab" },
      { keys: ["⌘", ","], description: "Preferences" },
      { keys: ["⌘", "/"], description: "Keyboard shortcuts cheatsheet" },
    ],
  },
  {
    category: "Editor & Formatting",
    shortcuts: [
      { keys: ["⌘", "B"], description: "Bold text (**text**)" },
      { keys: ["⌘", "I"], description: "Italic text (*text*)" },
      { keys: ["⌘", "1"], description: "Heading 1 (#)" },
      { keys: ["⌘", "2"], description: "Heading 2 (##)" },
      { keys: ["⌘", "K"], description: "Insert link ([title](url))" },
      { keys: ["⌘", "F"], description: "Find & replace in note" },
      { keys: ["⌘", "⇧", "D"], description: "Duplicate current note" },
      { keys: ["⌘", "P"], description: "Print note / PDF export" },
      { keys: ["⌘", "Z"], description: "Undo" },
      { keys: ["⌘", "⇧", "Z"], description: "Redo" },
    ],
  },
  {
    category: "System & Quick Tools",
    shortcuts: [
      { keys: ["⌘", "⇧", "N"], description: "Global Quick Capture (system-wide)" },
      { keys: ["⌘", "⇧", "V"], description: "Clipboard History Inspector" },
      { keys: ["⌘", "↵"], description: "Save & close Quick Capture" },
      { keys: ["Esc"], description: "Dismiss modal / palette" },
    ],
  },
  {
    category: "Books Studio",
    shortcuts: [
      { keys: ["⌘", "1"], description: "Open library" },
      { keys: ["⌘", "2"], description: "Open manuscript" },
      { keys: ["⌘", "3"], description: "Open outline" },
      { keys: ["⌘", "4"], description: "Open book settings" },
      { keys: ["⌘", "5"], description: "Open export studio" },
      { keys: ["⌘", "6"], description: "Open cover designer" },
      { keys: ["⌘", "7"], description: "Open section plan" },
      { keys: ["⌘", "8"], description: "Open import studio" },
      { keys: ["⌘", "K"], description: "Books command palette" },
      { keys: ["⌘", "F"], description: "Find in current section" },
      { keys: ["⌘", "⌥", "↑/↓"], description: "Previous / next section" },
      { keys: ["↑", "↓"], description: "Move through section rail" },
      { keys: ["⌘", "+ / −"], description: "Zoom canvas in / out" },
      { keys: ["⌘", "0"], description: "Reset canvas zoom" },
      { keys: ["Pinch"], description: "Trackpad pinch or ⌘-scroll to zoom" },
    ],
  },
];

export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const dialog = useDialogFocus(onClose);
  const words = query.trim().toLowerCase().split(/\s+/);
  const groups = SHORTCUT_GROUPS.map((group) => ({ ...group, shortcuts: group.shortcuts.filter((shortcut) => words.every((word) => `${group.category} ${shortcut.description} ${shortcut.keys.join(" ")}`.toLowerCase().includes(word))) })).filter((group) => group.shortcuts.length);
  return <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div {...dialog} className="modal shortcuts-modal" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
      <header className="modal-header"><Keyboard size={18} color="var(--accent)" /><h3 id="shortcuts-title">Keyboard shortcuts</h3><button className="icon-btn" aria-label="Close shortcuts" title="Close (Esc)" onClick={onClose}><X size={16} /></button></header>
      <label className="shortcuts-search"><Search size={16} aria-hidden="true" /><input data-autofocus aria-label="Find a shortcut" placeholder="Find a shortcut…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="modal-body shortcuts-body">
        {groups.map((group) => <section key={group.category} className="shortcuts-group"><h4>{group.category}</h4><dl>{group.shortcuts.map((shortcut) => <div key={shortcut.description}><dt>{shortcut.description}</dt><dd>{shortcut.keys.map((key, index) => <kbd key={index}>{key}</kbd>)}</dd></div>)}</dl></section>)}
        {groups.length === 0 && <p className="shortcuts-empty" role="status">No shortcuts found. Try “manuscript”, “save” or “tab”.</p>}
      </div>
      <footer className="modal-footer shortcuts-footer"><span><kbd>⌘/</kbd> opens this sheet</span><button className="btn" onClick={onClose}>Done</button></footer>
    </div>
  </div>;
}
