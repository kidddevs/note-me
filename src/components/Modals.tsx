import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Briefcase,
  Check,
  ChevronRight,
  Columns2,
  Database,
  Download,
  Eye,
  FileText,
  Folder,
  FolderPlus,
  Heart,
  Info,
  Keyboard,
  Lightbulb,
  Moon,
  Monitor,
  PenLine,
  Ruler,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Tag,
  X,
} from "lucide-react";
import packageJson from "../../package.json";
import type { EditorMode, Theme } from "../lib/types";
import { MEASUREMENT_UNITS } from "../lib/measurements";
import { api } from "../lib/api";
import { noteMarkdownExportFiles } from "../lib/noteMarkdownExport";
import { openExternal } from "../lib/openExternal";
import { useTheme } from "../store/theme";
import { useNotes } from "../store/notes";
import { notify } from "../store/toast";
import { useDialogFocus } from "./useDialogFocus";

const COLORS = [
  "#a56b3e", // Books Studio accent
  "#5856d6", // System Indigo
  "#af52de", // System Purple
  "#ff2d55", // System Pink
  "#ff3b30", // System Red
  "#ff9500", // System Orange
  "#ffcc00", // System Yellow
  "#34c759", // System Green
  "#00c7be", // System Mint / Teal
  "#8e8e93", // System Gray
];

const ICONS: Record<string, React.ReactNode> = {
  Folder: <Folder size={15} />,
  Book: <BookOpen size={15} />,
  Briefcase: <Briefcase size={15} />,
  Heart: <Heart size={15} />,
  Lightbulb: <Lightbulb size={15} />,
  Sparkles: <Sparkles size={15} />,
  Star: <Star size={15} />,
  Tag: <Tag size={15} />,
};

export function Modal({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const dialog = useDialogFocus(onClose);
  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" {...dialog} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} title="Close (Esc)" aria-label="Close">
            <X size={14} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function CategoryModal({
  onClose,
  onCreate,
  initial,
}: {
  onClose: () => void;
  onCreate: (name: string, color: string, icon: string) => Promise<void> | void;
  initial?: { id: number; name: string; color: string; icon: string };
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState(initial?.color ?? COLORS[0]);
  const [icon, setIcon] = useState(initial?.icon ?? "Folder");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (initial) {
        await api.updateCategory(initial.id, name.trim(), color, icon);
        await useNotes.getState().refresh();
        notify("success", "Category updated", name.trim());
      } else {
        await onCreate(name.trim(), color, icon);
      }
      onClose();
    } catch (e) {
      notify("error", "Failed to save category", String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={initial ? "Edit Category" : "New Category"}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn primary"
            onClick={save}
            disabled={saving || !name.trim()}
          >
            <FolderPlus size={14} /> {initial ? "Save Changes" : "Create Category"}
          </button>
        </>
      }
    >
      <div className="form-row">
        <label>Name</label>
        <input
          className="input"
          autoFocus
          value={name}
          placeholder="e.g. Work, Ideas, Personal"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
        />
      </div>
      <div className="form-row">
        <label>Color</label>
        <div className="color-swatches">
          {COLORS.map((c) => (
            <button
              key={c}
              className={`swatch ${color === c ? "selected" : ""}`}
              style={{ background: c }}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
      </div>
      <div className="form-row">
        <label>Icon</label>
        <div className="icon-picker">
          {Object.entries(ICONS).map(([k, iconNode]) => (
            <button
              key={k}
              className={icon === k ? "selected" : ""}
              onClick={() => setIcon(k)}
              title={k}
            >
              {iconNode}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}

export function TagPickerModal({
  noteId,
  onClose,
}: {
  noteId: number;
  onClose: () => void;
}) {
  const tags = useNotes((s) => s.tags);
  const note = useNotes((s) => s.notes.find((n) => n.id === noteId));
  const [selected, setSelected] = useState<Set<number>>(
    new Set(note?.tags.map((t) => t.id) ?? [])
  );

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = async () => {
    await api.setNoteTags(noteId, [...selected]);
    await useNotes.getState().refresh();
    notify("success", "Tags updated");
    onClose();
  };

  return (
    <Modal
      title="Manage Note Tags"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" onClick={save}>
            Apply Tags
          </button>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {tags.map((t) => (
          <label
            key={t.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              padding: "7px 10px",
              borderRadius: 6,
              cursor: "pointer",
              background: selected.has(t.id) ? "var(--surface-hover)" : "transparent",
            }}
          >
            <input
              type="checkbox"
              checked={selected.has(t.id)}
              onChange={() => toggle(t.id)}
              style={{ accentColor: "var(--accent)" }}
            />
            <span style={{ fontWeight: selected.has(t.id) ? 550 : 450 }}>{t.name}</span>
          </label>
        ))}
        {tags.length === 0 && (
          <div style={{ color: "var(--text-3)", padding: 12, textAlign: "center" }}>
            No tags exist yet. Create a tag using the + button in the sidebar.
          </div>
        )}
      </div>
    </Modal>
  );
}

type PreferenceTab = "general" | "writing" | "books" | "data" | "about";

const PREFERENCE_TABS: { id: PreferenceTab; label: string; kicker: string; title: string; description: string; keywords: string; icon: React.ReactNode }[] = [
  { id: "general", label: "Appearance", kicker: "Your workspace", title: "Make yourself at home.", description: "Set the light, the sound, and the feel of NoteMe.", keywords: "general theme system auto light dark sound comfort", icon: <SlidersHorizontal size={17} /> },
  { id: "writing", label: "Notes editor", kicker: "Writing preferences", title: "A little room to think.", description: "Choose a writing view and a comfortable text size.", keywords: "writing markdown rich text split preview font size small medium large spell check shortcuts", icon: <PenLine size={17} /> },
  { id: "books", label: "Books Studio", kicker: "Manuscript preferences", title: "Measure it your way.", description: "Choose the units you use across your book projects.", keywords: "measurement units inches centimeters pixels page margins ruler trim", icon: <BookOpen size={17} /> },
  { id: "data", label: "Data & exports", kicker: "Local ownership", title: "Your words. Your files.", description: "Keep your library close and take your notes with you.", keywords: "backup export markdown storage privacy local library database", icon: <Database size={17} /> },
  { id: "about", label: "About NoteMe", kicker: "Independent by design", title: "Made for your words.", description: "A local-first home for notes and manuscripts.", keywords: "version license keyboard shortcuts app", icon: <Info size={17} /> },
];

function PreferenceSwitch({ checked }: { checked: boolean }) {
  return <span className={`preferences-switch ${checked ? "on" : ""}`} aria-hidden="true"><span /></span>;
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const theme = useTheme((s) => s.theme);
  const setTheme = useTheme((s) => s.setTheme);
  const editorMode = useTheme((s) => s.editorMode);
  const setEditorMode = useTheme((s) => s.setEditorMode);
  const fontSize = useTheme((s) => s.fontSize);
  const setFontSize = useTheme((s) => s.setFontSize);
  const spellcheck = useTheme((s) => s.spellcheck);
  const setSpellcheck = useTheme((s) => s.setSpellcheck);
  const soundEffects = useTheme((s) => s.soundEffects);
  const setSoundEffects = useTheme((s) => s.setSoundEffects);
  const measurementUnit = useTheme((s) => s.measurementUnit);
  const setMeasurementUnit = useTheme((s) => s.setMeasurementUnit);
  const [tab, setTab] = useState<PreferenceTab>("general");
  const [query, setQuery] = useState("");
  const [exporting, setExporting] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const dialog = useDialogFocus(onClose);

  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [tab]);

  const exportAll = async () => {
    setExporting(true);
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const { writeTextFile } = await import("@tauri-apps/plugin-fs");
      const dir = await open({ directory: true, title: "Choose export folder" });
      if (typeof dir === "string" && dir) {
        const [notes, archived] = await Promise.all([api.listNotes(), api.listArchived()]);
        const files = noteMarkdownExportFiles([...notes, ...archived]);
        let count = 0;
        let failed = 0;
        for (const file of files) {
          try {
            await writeTextFile(`${dir}/${file.filename}`, file.content, { createNew: true });
            count++;
          } catch {
            failed++;
          }
        }
        notify(failed ? "error" : "success", `Exported ${count} of ${files.length} notes`, failed ? `${failed} files could not be written. Choose an empty folder; existing files are kept.` : dir);
      }
    } catch {
      notify("error", "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const THEMES: { key: Theme; label: string; detail: string; icon: React.ReactNode }[] = [
    { key: "system", label: "System", detail: "Follow your device", icon: <Monitor size={15} /> },
    { key: "light", label: "Light", detail: "Paper and daylight", icon: <Sun size={15} /> },
    { key: "dark", label: "Dark", detail: "Low-light writing", icon: <Moon size={15} /> },
  ];
  const EDITOR_MODES: { key: EditorMode; label: string; detail: string; icon: React.ReactNode }[] = [
    { key: "edit", label: "Write", detail: "Markdown source", icon: <PenLine size={16} /> },
    { key: "rich", label: "Rich text", detail: "Formatting on the page", icon: <FileText size={16} /> },
    { key: "split", label: "Split", detail: "Source and preview", icon: <Columns2 size={16} /> },
    { key: "preview", label: "Preview", detail: "Reader-facing view", icon: <Eye size={16} /> },
  ];
  const activeTab = PREFERENCE_TABS.find((item) => item.id === tab) ?? PREFERENCE_TABS[0];
  const matches = PREFERENCE_TABS.filter((item) => query.trim().toLowerCase().split(/\s+/).every((word) => `${item.label} ${item.keywords}`.toLowerCase().includes(word)));

  return (
    <div className="preferences-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div {...dialog} className="preferences-modal" role="dialog" aria-modal="true" aria-labelledby="preferences-label" aria-describedby="preferences-description">
        <aside className="preferences-rail">
          <div className="preferences-brand">
            <span className="preferences-app-icon"><img src="/note-me.png" alt="" /></span>
            <div><strong id="preferences-label">Settings</strong><small>NoteMe</small></div>
          </div>
          <label className="preferences-search"><Search size={15} aria-hidden="true" /><input data-autofocus aria-label="Find a setting" placeholder="Find a setting…" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && matches[0]) setTab(matches[0].id); }} /></label>
          <nav className="preferences-nav" aria-label="Preferences sections">
            {matches.map((item) => (
              <button key={item.id} title={item.label} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)} aria-current={tab === item.id ? "page" : undefined}>
                <span className="preferences-nav-icon">{item.icon}</span>
                <span>{item.label}</span>
                {tab === item.id && <ChevronRight size={13} />}
              </button>
            ))}
            {matches.length === 0 && <p className="preferences-search-empty" role="status">No matching settings. Try “theme”, “text” or “units”.</p>}
          </nav>
          <div className="preferences-rail-footer">
            <span className="preferences-local-badge"><ShieldCheck size={11} /> Local-first</span>
            <small>v{packageJson.version}</small>
          </div>
        </aside>

        <section className="preferences-panel">
          <header className="preferences-header">
            <div>
              <span className="preferences-kicker">{activeTab.kicker}</span>
              <h2 id="preferences-title">{activeTab.title}</h2>
              <p id="preferences-description">{activeTab.description}</p>
            </div>
            <button className="preferences-close" onClick={onClose} aria-label="Close preferences"><X size={15} /></button>
          </header>

          <div ref={bodyRef} className="preferences-body">
            {tab === "general" && <>
              <section className="preferences-section">
                <div className="preferences-section-head"><span className="preferences-section-icon"><Monitor size={15} /></span><div><h3>Appearance</h3><p>Choose how NoteMe follows your desktop.</p></div></div>
                <div className="preferences-theme-grid">
                  {THEMES.map((option) => (
                    <button key={option.key} aria-pressed={theme === option.key} className={`preferences-theme-card ${theme === option.key ? "active" : ""}`} onClick={() => setTheme(option.key)}>
                      <span className={`preferences-theme-preview ${option.key}`} aria-hidden="true"><span /><span /><span /></span>
                      <span className="preferences-theme-copy"><strong>{option.label}</strong><small>{option.detail}</small></span>
                      {theme === option.key && <Check size={14} className="preferences-check" />}
                    </button>
                  ))}
                </div>
              </section>
              <section className="preferences-section">
                <div className="preferences-section-head"><span className="preferences-section-icon"><Sparkles size={15} /></span><div><h3>Workspace sounds</h3><p>A little feedback as you work.</p></div></div>
                <div className="preferences-toggle-list">
                  <button className="preferences-toggle-row" role="switch" aria-label="Sound effects" aria-checked={soundEffects} onClick={() => setSoundEffects(!soundEffects)}>
                    <span><strong>Sound effects</strong><small>Task complete, save, and trash sounds</small></span>
                    <PreferenceSwitch checked={soundEffects} />
                  </button>
                </div>
              </section>
            </>}

            {tab === "writing" && <>
              <section className="preferences-section">
                <div className="preferences-section-head"><span className="preferences-section-icon"><FileText size={15} /></span><div><h3>Default editor layout</h3><p>Open new notes in the view you reach for most.</p></div></div>
                <div className="preferences-mode-grid">
                  {EDITOR_MODES.map((option) => (
                    <button key={option.key} aria-pressed={editorMode === option.key} className={`preferences-mode-card ${editorMode === option.key ? "active" : ""}`} onClick={() => setEditorMode(option.key)}>
                      <span className="preferences-mode-icon">{option.icon}</span>
                      <span><strong>{option.label}</strong><small>{option.detail}</small></span>
                      {editorMode === option.key && <Check size={13} className="preferences-check" />}
                    </button>
                  ))}
                </div>
              </section>
              <section className="preferences-section">
                <div className="preferences-section-head"><span className="preferences-section-icon"><PenLine size={15} /></span><div><h3>Editor text size</h3><p>Choose a comfortable reading scale for long writing sessions.</p></div></div>
                <div className="preferences-font-grid">
                  {([{ key: "sm", label: "Small", size: "14 px" }, { key: "md", label: "Medium", size: "16 px" }, { key: "lg", label: "Large", size: "18 px" }] as const).map((option) => (
                    <button key={option.key} aria-pressed={fontSize === option.key} className={`preferences-font-card ${fontSize === option.key ? "active" : ""}`} onClick={() => setFontSize(option.key)}>
                      <span style={{ fontSize: option.key === "sm" ? 15 : option.key === "md" ? 18 : 22 }}>Aa</span>
                      <span><strong>{option.label}</strong><small>{option.size}</small></span>
                    </button>
                  ))}
                </div>
                <div className="preferences-writing-preview" style={{ fontSize: fontSize === "sm" ? 14 : fontSize === "lg" ? 18 : 16 }}><span>TEXT PREVIEW</span><p>A new thought, a blank page.<br />Let the next sentence find its way.</p></div>
              </section>
              <section className="preferences-section"><div className="preferences-toggle-list"><button className="preferences-toggle-row" role="switch" aria-label="Spell check" aria-checked={spellcheck} onClick={() => setSpellcheck(!spellcheck)}><span><strong>Spell check</strong><small>Underline misspellings while writing</small></span><PreferenceSwitch checked={spellcheck} /></button></div></section>
              <section className="preferences-section preferences-callout">
                <span className="preferences-section-icon"><Keyboard size={15} /></span>
                <div><h3>Keyboard-first by design</h3><p>Quick Capture, clipboard history, tabs, and the command palette all have shortcuts.</p><button className="btn small" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent("open-shortcuts")); }}><Keyboard size={13} /> View all shortcuts</button></div>
              </section>
            </>}

            {tab === "books" && <>
              <section className="preferences-section">
                <div className="preferences-section-head"><span className="preferences-section-icon"><Ruler size={15} /></span><div><h3>Measurement unit</h3><p>Applied to page size, margins, rulers, and pattern spacing throughout Books Studio.</p></div></div>
                <div className="preferences-unit-grid">
                  {MEASUREMENT_UNITS.map((option) => (
                    <button key={option.value} aria-pressed={measurementUnit === option.value} className={`preferences-unit-card ${measurementUnit === option.value ? "active" : ""}`} onClick={() => setMeasurementUnit(option.value)}>
                      <span className="preferences-unit-glyph">{option.short}</span>
                      <span><strong>{option.label}</strong><small>{option.description}</small></span>
                      {measurementUnit === option.value && <Check size={13} className="preferences-check" />}
                    </button>
                  ))}
                </div>
                <p className="preferences-note">1 in = 2.54 cm = 96 px. Changing the display unit keeps your manuscript's physical trim size the same.</p>
              </section>
              <section className="preferences-section">
                <div className="preferences-section-head"><span className="preferences-section-icon"><BookOpen size={15} /></span><div><h3>Page systems</h3><p>Paper presets, full-bleed placement, and print-ready trim sizes live in Book settings.</p></div></div>
                <div className="preferences-info-card"><strong>Every manuscript has its own page settings</strong><span>Set trim size and margins in Book settings. Choose blank, ruled, dot grid, graph, or planner pages in Page appearance.</span></div>
              </section>
            </>}

            {tab === "data" && <>
              <section className="preferences-section">
                <div className="preferences-section-head"><span className="preferences-section-icon"><Database size={15} /></span><div><h3>Local library</h3><p>No account, cloud sync, or telemetry. Everything is stored in SQLite on this machine.</p></div></div>
                <div className="preferences-info-card"><strong>On this device</strong><span>Notes, manuscripts and their history are saved in the app's local data folder. Keep a device backup to protect your whole library.</span></div>
              </section>
              <section className="preferences-section">
                <div className="preferences-section-head"><span className="preferences-section-icon"><Download size={15} /></span><div><h3>Export your notes</h3><p>Save active and archived notes as individual Markdown files. Notes in Trash are excluded.</p></div></div>
                <button className="btn" onClick={exportAll} disabled={exporting}><Download size={14} /> {exporting ? "Exporting…" : "Export all notes as Markdown"}</button>
                <p className="preferences-note">Choose an empty folder. Existing files are kept. This exports note text; use Books Studio's Export studio for manuscripts.</p>
              </section>
            </>}

            {tab === "about" && <>
              <section className="preferences-about-card">
                <span className="preferences-about-icon"><img src="/note-me.png" alt="" /></span>
                <div><span className="preferences-kicker">NoteMe v{packageJson.version}</span><h3>A quiet, local-first home for your notes and manuscripts.</h3><p>Built with Tauri, React, and SQLite. Your words stay on your machine.</p></div>
              </section>
              <div className="preferences-about-actions">
                <button className="btn small" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent("open-about")); }}><Info size={13} /> About &amp; updates</button>
                <button className="btn small" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent("open-shortcuts")); }}><Keyboard size={13} /> Keyboard shortcuts</button>
                <span className="preferences-local-badge"><ShieldCheck size={11} /> MIT licensed</span>
              </div>
              <div className="about-developer"><div><span className="preferences-kicker">Designed &amp; developed by</span><strong>Dakidarts®</strong></div><a href="https://dakidarts.com/noteme/" onClick={(event) => { event.preventDefault(); void openExternal("https://dakidarts.com/noteme/"); }}>Visit NoteMe website <ChevronRight size={14} aria-hidden="true" /></a></div>
            </>}
          </div>
          <footer className="preferences-panel-footer"><Check size={13} aria-hidden="true" /><span>Changes apply immediately</span><span className="preferences-escape">Esc to close</span></footer>
        </section>
      </div>
    </div>
  );
}
