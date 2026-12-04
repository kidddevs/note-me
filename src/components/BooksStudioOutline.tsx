import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock3,
  Eye,
  EyeOff,
  GripVertical,
  LayoutList,
  LayoutTemplate,
  MoreHorizontal,
  Plus,
  Ruler,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { ManuscriptDestination } from "../lib/bookManuscriptNavigation";
import type { Book, Chapter, ChapterKind } from "../lib/types";
import { buildBookToc, orderBookChapters, type TocEntry } from "../lib/bookToc";
import { hasSectionPageLayoutOverride } from "../lib/bookLayout";
import { trimSizeLabel } from "../lib/measurements";
import { useBooks } from "../store/books";
import { useTheme } from "../store/theme";
import { notify } from "../store/toast";
import {
  CHAPTER_KIND_OPTIONS,
  chapterGroup,
  chapterKindLabel,
  tocTitle,
  wordCount,
  hasManuscriptContent,
} from "../lib/bookPublishing";
import { handleMenuKeyDown, useConfirmationDialog } from "./BooksStudio";
import { ChapterWorkflowBadge } from "./BookWorkflowControls";
import type { MatterFocus } from "./BooksStudio";
import { suggestedBookTemplateSections, type BookTemplateSection } from "../lib/bookTemplates";

const SECTION_GROUP_LABELS: Record<"front" | "story" | "back", string> = {
  front: "Opening pages",
  story: "Story & features",
  back: "Closing pages",
};

export function SectionsRail({ book, chapters, activeChapterId, onSelect, onNewChapter, onOpenContents }: { book: Book; chapters: Chapter[]; activeChapterId: number | null; onSelect: (id: number) => void; onNewChapter: (kind: ChapterKind, templateSection?: BookTemplateSection) => void; onOpenContents?: () => void }) {
  const updateChapter = useBooks((state) => state.updateChapter);
  const deleteChapter = useBooks((state) => state.deleteChapter);
  const reorderChapters = useBooks((state) => state.reorderChapters);
  const [addOpen, setAddOpen] = useState(false);
  const [menuChapterId, setMenuChapterId] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dragChapterId, setDragChapterId] = useState<number | null>(null);
  const [dragOverChapterId, setDragOverChapterId] = useState<number | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<"front" | "story" | "back", boolean>>({ front: false, story: false, back: false });
  const [railOpen, setRailOpen] = useState(true);
  const [addMenuStyle, setAddMenuStyle] = useState<CSSProperties | null>(null);
  const [contextMenuStyle, setContextMenuStyle] = useState<CSSProperties | null>(null);
  const railRef = useRef<HTMLElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const menuTriggerRef = useRef<HTMLElement | null>(null);
  const confirmation = useConfirmationDialog();

  const restoreMenuFocus = () => requestAnimationFrame(() => {
    if (menuTriggerRef.current?.isConnected) menuTriggerRef.current.focus();
  });

  const closeAddMenu = (restoreFocus = false) => {
    setAddOpen(false);
    setAddMenuStyle(null);
    if (restoreFocus) restoreMenuFocus();
  };

  const closeContextMenu = (restoreFocus = false) => {
    setMenuChapterId(null);
    setContextMenuStyle(null);
    if (restoreFocus) restoreMenuFocus();
  };

  const popoverStyle = (anchor: HTMLElement, height: number): CSSProperties => {
    const rail = railRef.current?.getBoundingClientRect();
    if (!rail) return {};
    const target = anchor.getBoundingClientRect();
    const opensAbove = target.bottom + height > window.innerHeight - 12;
    return {
      top: opensAbove ? target.top - rail.top - 5 : target.bottom - rail.top + 5,
      left: "auto",
      right: 4,
      transform: opensAbove ? "translateY(-100%)" : undefined,
    };
  };

  const openContextMenu = (event: React.MouseEvent<HTMLElement>, chapterId: number) => {
    event.preventDefault();
    menuTriggerRef.current = event.currentTarget;
    closeAddMenu();
    setMenuChapterId(chapterId);
    setContextMenuStyle(popoverStyle(event.currentTarget, 430));
  };

  useEffect(() => {
    if (addOpen) requestAnimationFrame(() => addMenuRef.current?.querySelector<HTMLButtonElement>("[role='menuitem']:not([disabled])")?.focus());
    if (menuChapterId !== null) requestAnimationFrame(() => contextMenuRef.current?.querySelector<HTMLButtonElement>("[role='menuitem']:not([disabled])")?.focus());
  }, [addOpen, menuChapterId]);

  useEffect(() => {
    const closeMenus = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) {
        closeAddMenu();
        closeContextMenu();
        return;
      }
      if (addMenuRef.current?.contains(target) || contextMenuRef.current?.contains(target)) return;
      if (target.closest(".books-section-add-button, .books-section-more, .books-sections-empty")) return;
      closeAddMenu();
      closeContextMenu();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (addOpen) closeAddMenu(true);
        if (menuChapterId !== null) closeContextMenu(true);
      }
    };
    window.addEventListener("pointerdown", closeMenus);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", closeMenus);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [addOpen, menuChapterId]);

  const changeKind = async (chapter: Chapter, kind: ChapterKind) => {
    try {
      await updateChapter(chapter.id, chapter.title, chapter.content, kind, chapter.toc_include, chapter.toc_heading_exclusions);
      closeContextMenu();
    } catch (error) {
      notify("error", "Section type could not be saved", String(error));
    }
  };

  const toggleContents = async (chapter: Chapter) => {
    try {
      await updateChapter(chapter.id, chapter.title, chapter.content, chapter.chapter_kind, !chapter.toc_include, chapter.toc_heading_exclusions);
    } catch (error) {
      notify("error", "Contents setting could not be saved", String(error));
    }
  };

  const move = async (index: number, direction: -1 | 1) => {
    const orderedChapters = orderBookChapters(chapters);
    const destination = index + direction;
    if (destination < 0 || destination >= orderedChapters.length || chapterGroup(orderedChapters[index].chapter_kind) !== chapterGroup(orderedChapters[destination].chapter_kind)) return;
    const next = [...orderedChapters];
    [next[index], next[destination]] = [next[destination], next[index]];
    try {
      await reorderChapters(next.map((chapter) => chapter.id));
      closeContextMenu();
    } catch (error) {
      notify("error", "Section order could not be saved", String(error));
    }
  };

  const removeChapter = (chapter: Chapter, restoreFocus?: HTMLElement | null) => {
    closeContextMenu();
    confirmation.ask({
      title: `Delete “${chapter.title || "Untitled section"}”?`,
      description: "This section and its writing will be permanently removed from the manuscript. This cannot be undone.",
      confirmLabel: "Delete section",
      onConfirm: async () => {
        await deleteChapter(chapter.id);
        notify("success", "Section deleted", chapter.title || "Untitled section");
      },
    }, restoreFocus);
  };

  const dropChapter = async (targetId: number) => {
    if (dragChapterId === null || dragChapterId === targetId) return;
    const orderedChapters = orderBookChapters(chapters);
    const from = orderedChapters.findIndex((chapter) => chapter.id === dragChapterId);
    const to = orderedChapters.findIndex((chapter) => chapter.id === targetId);
    if (from === -1 || to === -1) return;
    if (chapterGroup(orderedChapters[from].chapter_kind) !== chapterGroup(orderedChapters[to].chapter_kind)) return;
    const next = [...orderedChapters];
    const [dragged] = next.splice(from, 1);
    next.splice(to, 0, dragged);
    try {
      await reorderChapters(next.map((chapter) => chapter.id));
    } catch (error) {
      notify("error", "Section order could not be saved", String(error));
    } finally {
      setDragChapterId(null);
      setDragOverChapterId(null);
    }
  };

  const orderedChapters = orderBookChapters(chapters);
  const starterSuggestions = useMemo(() => {
    const plan = suggestedBookTemplateSections(book, chapters);
    return plan ? plan.sections.filter((section) => section.optional) : [];
  }, [book, chapters]);
  const filteredChapters = orderedChapters
    .map((chapter, index) => ({ chapter, index }))
    .filter(({ chapter }) => !searchQuery.trim() || `${chapter.title} ${chapterKindLabel(chapter.chapter_kind)}`.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase()));
  const menuChapter = menuChapterId === null ? null : chapters.find((chapter) => chapter.id === menuChapterId) ?? null;
  const menuChapterIndex = menuChapter ? orderedChapters.indexOf(menuChapter) : -1;
  const canMoveMenuChapter = (direction: -1 | 1) => {
    const destination = menuChapterIndex + direction;
    return menuChapterIndex >= 0 && destination >= 0 && destination < orderedChapters.length && chapterGroup(orderedChapters[menuChapterIndex].chapter_kind) === chapterGroup(orderedChapters[destination].chapter_kind);
  };

  return (
    <>
    <section ref={railRef} className={`books-sections-rail ${railOpen ? "" : "collapsed"}`} aria-labelledby="books-sections-heading">
      <div className="books-sections-heading">
        <button className="books-sections-toggle" onClick={() => setRailOpen((open) => !open)} aria-expanded={railOpen} title={railOpen ? "Collapse sections" : "Expand sections"}>
          <span id="books-sections-heading">Sections</span>
          <small>{chapters.length}</small>
          {railOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
        {railOpen && <div className="books-sections-heading-actions">
          {onOpenContents && <button className="books-section-add-button" onClick={onOpenContents} aria-label="Customize generated contents" title="Customize generated contents"><LayoutList size={13} /></button>}
           {chapters.length > 4 && <button className="books-section-add-button" onClick={() => { setAddOpen(false); closeContextMenu(); setSearchOpen((open) => !open); }} aria-label="Search sections" aria-expanded={searchOpen} title="Search sections"><Search size={13} /></button>}
           <button className="books-section-add-button" onClick={(event) => { menuTriggerRef.current = event.currentTarget; closeContextMenu(); setSearchOpen(false); if (addOpen) closeAddMenu(true); else { setAddOpen(true); setAddMenuStyle(popoverStyle(event.currentTarget, 430)); } }} aria-label="Add section" aria-expanded={addOpen} aria-haspopup="menu" title="Add section"><Plus size={14} /></button>
         </div>}
       </div>
       {railOpen && <>
       {searchOpen && <div className="books-section-search"><Search size={12} /><input autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") { setSearchQuery(""); setSearchOpen(false); } }} placeholder="Filter sections" aria-label="Filter sections" />{searchQuery && <button onClick={() => setSearchQuery("")} aria-label="Clear section search"><X size={12} /></button>}</div>}
       {addOpen && (
         <div ref={addMenuRef} className="books-section-add-menu" role="menu" aria-label="Add section" style={addMenuStyle ?? undefined} onKeyDown={(event) => handleMenuKeyDown(event, () => closeAddMenu(true))}>
          <span className="books-section-menu-kicker">Add to manuscript</span>
          {starterSuggestions.length > 0 && <div className="books-section-suggestions">
            <small><Sparkles size={11} /> Starter sections</small>
            {starterSuggestions.map((section) => <button key={section.id} role="menuitem" onClick={() => { setAddOpen(false); setAddMenuStyle(null); onNewChapter(section.kind, section); }}><span>{section.title}</span><em>{section.optional ? "Optional" : "Core"}</em></button>)}
          </div>}
          {starterSuggestions.length > 0 && <div className="books-section-menu-divider" />}
          {(["front", "story", "back"] as const).map((group) => (
            <div key={group} className="books-section-option-group">
              <small>{SECTION_GROUP_LABELS[group]}</small>
              {CHAPTER_KIND_OPTIONS.filter((option) => option.group === group).map((option) => (
                <button key={option.value} role="menuitem" onClick={() => { setAddOpen(false); setAddMenuStyle(null); onNewChapter(option.value); }}>{option.label}</button>
              ))}
            </div>
          ))}
        </div>
      )}
      {chapters.length === 0 ? (
        <button className="books-sections-empty" onClick={(event) => { menuTriggerRef.current = event.currentTarget; setAddOpen(true); setAddMenuStyle(popoverStyle(event.currentTarget, 430)); }} aria-haspopup="menu" aria-expanded={addOpen}>
          <Plus size={14} />
          <span>Add the first section</span>
        </button>
      ) : filteredChapters.length === 0 ? (
        <div className="books-sections-no-results"><Search size={13} /><span>No matching sections</span></div>
      ) : (
        <div className="books-section-list" role="list">
          {filteredChapters.map(({ chapter, index }, visibleIndex) => {
            const group = chapterGroup(chapter.chapter_kind);
            const previousGroup = visibleIndex > 0 ? chapterGroup(filteredChapters[visibleIndex - 1].chapter.chapter_kind) : null;
            const showGroup = previousGroup !== group;
            const groupCount = chapters.filter((item) => chapterGroup(item.chapter_kind) === group).length;
            return (
              <Fragment key={chapter.id}>
                {showGroup && <button className={`books-section-group ${collapsedGroups[group] ? "collapsed" : ""}`} onClick={() => setCollapsedGroups((current) => ({ ...current, [group]: !current[group] }))} aria-expanded={!collapsedGroups[group]}><span><strong>{SECTION_GROUP_LABELS[group]}</strong><small>{groupCount}</small></span><ChevronRight size={12} /></button>}
                {!collapsedGroups[group] && <div
                  role="listitem"
                  draggable
                  className={`books-section-row ${chapter.id === activeChapterId ? "active" : ""} ${dragChapterId === chapter.id ? "dragging" : ""} ${dragOverChapterId === chapter.id ? "drop-target" : ""}`}
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest("button")) return;
                    closeContextMenu();
                    onSelect(chapter.id);
                  }}
                  onContextMenu={(event) => openContextMenu(event, chapter.id)}
                  onDragStart={(event) => { setDragChapterId(chapter.id); setDragOverChapterId(null); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", String(chapter.id)); }}
                  onDragEnd={() => { setDragChapterId(null); setDragOverChapterId(null); }}
                   onDragOver={(event) => { const draggedChapter = chapters.find((item) => item.id === dragChapterId); if (draggedChapter && dragChapterId !== chapter.id && chapterGroup(draggedChapter.chapter_kind) === group) { event.preventDefault(); setDragOverChapterId(chapter.id); } }}
                  onDrop={(event) => { event.preventDefault(); void dropChapter(chapter.id); }}
                >
                  <button
                    className="books-section-main"
                    onClick={() => { closeContextMenu(); onSelect(chapter.id); }}
                    onKeyDown={(event) => {
                      if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
                      event.preventDefault();
                      const navigable = filteredChapters.filter(({ chapter: item }) => !collapsedGroups[chapterGroup(item.chapter_kind)]);
                      const currentIndex = navigable.findIndex(({ chapter: item }) => item.id === chapter.id);
                      const destination = event.key === "Home" ? 0 : event.key === "End" ? navigable.length - 1 : currentIndex + (event.key === "ArrowUp" ? -1 : 1);
                      const next = navigable[destination]?.chapter;
                      if (next) onSelect(next.id);
                    }}
                    aria-current={chapter.id === activeChapterId ? "page" : undefined}
                  >
                    <GripVertical className="books-section-grip" size={13} aria-hidden="true" />
                    <span className="books-section-index">{String(index + 1).padStart(2, "0")}</span>
                    <span className="books-section-name"><span className="books-section-title-line"><strong>{chapter.title || "Untitled section"}</strong>{hasSectionPageLayoutOverride(chapter.layout_json) && <span className="books-section-page-indicator" title="This section uses a custom page master"><LayoutTemplate size={11} /></span>}</span><small>{chapterKindLabel(chapter.chapter_kind)} · {wordCount(chapter.content).toLocaleString()} words</small></span>
                  </button>
                  <button className={`books-section-toc-toggle ${chapter.toc_include ? "included" : "excluded"}`} onClick={() => void toggleContents(chapter)} title={chapter.toc_include ? "Included in contents" : "Excluded from contents"} aria-label={chapter.toc_include ? "Exclude section from contents" : "Include section in contents"}>
                    {chapter.toc_include ? <Eye size={13} /> : <EyeOff size={13} />}
                  </button>
                  <button className="books-section-more" onClick={(event) => { if (menuChapterId === chapter.id) closeContextMenu(true); else openContextMenu(event, chapter.id); }} aria-label={`Options for ${chapter.title || "untitled section"}`} aria-expanded={menuChapterId === chapter.id} aria-haspopup="menu"><MoreHorizontal size={14} /></button>
                </div>}
              </Fragment>
            );
          })}
        </div>
      )}
      </>}
      {menuChapter && <div ref={contextMenuRef} className="books-section-context" role="menu" aria-label={`Options for ${menuChapter.title || "untitled section"}`} style={contextMenuStyle ?? undefined} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => handleMenuKeyDown(event, () => closeContextMenu(true))}>
        <button role="menuitem" onClick={() => { closeContextMenu(); onSelect(menuChapter.id); }}><BookOpen size={13} /> Open section</button>
        <div className="books-section-menu-divider" />
        <span className="books-section-menu-kicker">Section type</span>
        {CHAPTER_KIND_OPTIONS.map((option) => (
          <button key={option.value} role="menuitem" className={menuChapter.chapter_kind === option.value ? "selected" : ""} onClick={() => void changeKind(menuChapter, option.value)}>
            <span>{option.label}</span>{menuChapter.chapter_kind === option.value && <Check size={12} />}
          </button>
        ))}
        <div className="books-section-menu-divider" />
        <button role="menuitem" onClick={() => void move(menuChapterIndex, -1)} disabled={!canMoveMenuChapter(-1)}><ArrowUp size={13} /> Move earlier</button>
        <button role="menuitem" onClick={() => void move(menuChapterIndex, 1)} disabled={!canMoveMenuChapter(1)}><ArrowDown size={13} /> Move later</button>
        <button role="menuitem" onClick={() => { closeContextMenu(); void toggleContents(menuChapter); }}>{menuChapter.toc_include ? <EyeOff size={13} /> : <Eye size={13} />}{menuChapter.toc_include ? "Hide from contents" : "Include in contents"}</button>
        <button role="menuitem" className="danger" onClick={() => void removeChapter(menuChapter, menuTriggerRef.current)}><Trash2 size={13} /> Delete section</button>
      </div>}
    </section>
    {confirmation.dialog}
    </>
  );
}
export function OutlineScreen({ book, chapters, onNewChapter, onOpenMatter, onOpenChapter, onOpenContents, onOpenEditorialAudit, onOpenChapterOpener }: { book: Book; chapters: Chapter[]; onNewChapter: (kind?: ChapterKind) => void; onOpenMatter: (focus: MatterFocus) => void; onOpenChapter: (id: number, destination?: ManuscriptDestination) => void; onOpenContents?: () => void; onOpenEditorialAudit?: () => void; onOpenChapterOpener?: () => void }) {
  const measurementUnit = useTheme((state) => state.measurementUnit);
  const reorderChapters = useBooks((state) => state.reorderChapters);
  const deleteChapter = useBooks((state) => state.deleteChapter);
  const updateChapter = useBooks((state) => state.updateChapter);
  const orderedChapters = orderBookChapters(chapters);
  const toc = useMemo(() => buildBookToc(book, chapters, { includeExcludedHeadings: true }), [book, chapters]);
  const visibleTocCount = toc.filter((entry) => entry.included !== false).length;
  const confirmation = useConfirmationDialog();
  const [dragChapterId, setDragChapterId] = useState<number | null>(null);
  const [dragOverChapterId, setDragOverChapterId] = useState<number | null>(null);
  const [dragOverAfter, setDragOverAfter] = useState(false);
  const totalWords = chapters.reduce((total, chapter) => total + wordCount(chapter.content), 0);
  const storyChapters = orderedChapters.filter((chapter) => chapterGroup(chapter.chapter_kind) === "story");
  const hiddenSections = chapters.filter((chapter) => !chapter.toc_include).length;
  const emptySections = chapters.filter((chapter) => wordCount(chapter.content) === 0).length;
  const readTime = Math.max(1, Math.ceil(totalWords / 250));
  const resumeChapter = storyChapters.find((chapter) => wordCount(chapter.content) > 0) ?? storyChapters[0] ?? orderedChapters[0];
  const move = async (index: number, direction: -1 | 1) => {
    const next = [...orderedChapters];
    const destination = index + direction;
    if (destination < 0 || destination >= next.length || chapterGroup(next[index].chapter_kind) !== chapterGroup(next[destination].chapter_kind)) return;
    [next[index], next[destination]] = [next[destination], next[index]];
    try {
     await reorderChapters(next.map((chapter) => chapter.id));
    } catch (error) {
      notify("error", "Section order could not be saved", String(error));
    }
  };
  const dropChapter = async (targetId: number, after: boolean) => {
    if (dragChapterId === null || dragChapterId === targetId) return;
    const from = orderedChapters.findIndex((chapter) => chapter.id === dragChapterId);
    const to = orderedChapters.findIndex((chapter) => chapter.id === targetId);
    if (from === -1 || to === -1 || chapterGroup(orderedChapters[from].chapter_kind) !== chapterGroup(orderedChapters[to].chapter_kind)) return;
    const next = [...orderedChapters];
    const [moved] = next.splice(from, 1);
    const insertAt = from < to ? (after ? to : to - 1) : (after ? to + 1 : to);
    next.splice(insertAt, 0, moved);
    try {
      await reorderChapters(next.map((chapter) => chapter.id));
    } catch (error) {
      notify("error", "Section order could not be saved", String(error));
    } finally {
      setDragChapterId(null);
      setDragOverChapterId(null);
      setDragOverAfter(false);
    }
  };
  const removeChapter = (chapter: Chapter, restoreFocus?: HTMLElement | null) => {
    confirmation.ask({
      title: `Delete “${chapter.title || "Untitled section"}”?`,
      description: "This section and its writing will be permanently removed from the manuscript. This cannot be undone.",
      confirmLabel: "Delete section",
      onConfirm: async () => {
        await deleteChapter(chapter.id);
        notify("success", "Section deleted", chapter.title || "Untitled section");
      },
    }, restoreFocus);
  };
  const toggleHeading = async (entry: TocEntry) => {
    if (entry.chapterId === undefined || entry.headingKey === undefined) return;
    const chapter = chapters.find((item) => item.id === entry.chapterId);
    if (!chapter) return;
    const exclusions = new Set(chapter.toc_heading_exclusions ?? []);
    if (exclusions.has(entry.headingKey)) {
      exclusions.delete(entry.headingKey);
    } else {
      exclusions.add(entry.headingKey);
    }
    try {
      await updateChapter(chapter.id, chapter.title, chapter.content, chapter.chapter_kind, chapter.toc_include, Array.from(exclusions).sort());
    } catch (error) {
      notify("error", "Heading visibility could not be saved", String(error));
    }
  };
  const frontMatter = [
    { title: "Dedication", content: book.dedication },
    { title: "Epigraph", content: book.epigraph },
    { title: "Copyright", content: book.copyright_text },
  ];
  const backMatter = [{ title: "Acknowledgements", content: book.acknowledgements }];
  const matterRow = (section: { title: string; content: string }, focus: MatterFocus) => (
    <button className="books-outline-matter" key={section.title} onClick={() => onOpenMatter(focus)}>
      <span className="books-outline-matter-mark" aria-hidden="true">Aa</span>
      <span><strong>{section.title}</strong><small>{hasManuscriptContent(section.content) ? `${wordCount(section.content).toLocaleString()} words` : "Not written yet"}</small></span><ChevronRight size={14} />
    </button>
  );
  const maxStoryWords = Math.max(1, ...storyChapters.map((chapter) => wordCount(chapter.content)));
  return (
    <>
    <div className="books-screen books-outline-screen">
      <div className="books-screen-heading books-outline-heading">
        <div><span className="books-eyebrow"><LayoutList size={13} /> Structure</span><h1>Outline</h1><p>Shape the reading order, see the weight of each section, and curate the contents map.</p></div>
        <div className="books-outline-actions">
          <button className="books-outline-secondary" onClick={() => resumeChapter && onOpenChapter(resumeChapter.id)} disabled={!resumeChapter}><BookOpen size={14} /> Resume writing</button>
          {onOpenContents && <button className="books-outline-secondary" onClick={onOpenContents}><LayoutList size={14} /> Customize contents</button>}
          {onOpenEditorialAudit && <button className="books-outline-secondary" onClick={onOpenEditorialAudit}><Search size={14} /> Editorial audit</button>}
          {onOpenChapterOpener && <button className="books-outline-secondary" onClick={onOpenChapterOpener}><Sparkles size={14} /> Chapter opener</button>}
          <button className="books-primary-action" onClick={() => onNewChapter("chapter")}><Plus size={15} /> Add chapter</button>
        </div>
      </div>
      <div className="books-outline-stats">
        <div className="books-outline-stat"><span>Sections</span><strong>{chapters.length}</strong><small>{storyChapters.length} story · {chapters.length - storyChapters.length} matter</small></div>
        <div className="books-outline-stat"><span>Total words</span><strong>{totalWords.toLocaleString()}</strong><small>Across the manuscript</small></div>
        <div className="books-outline-stat"><span>Estimated read</span><strong>{readTime} min</strong><small>At 250 words per minute</small></div>
        <div className="books-outline-stat"><span>Contents</span><strong>{visibleTocCount}</strong><small>{toc.length - visibleTocCount ? `${toc.length - visibleTocCount} hidden entries` : "All entries visible"}</small></div>
      </div>
      <div className="books-outline-workbench">
        <div className="books-outline-structure">
          <section className="books-outline-panel">
            <div className="books-outline-panel-heading"><span><BookOpen size={14} /> Front matter</span><small>Before the story</small></div>
            <div className="books-outline-matter-list">{frontMatter.map((section) => matterRow(section, "front"))}</div>
          </section>
          <section className="books-outline-panel books-outline-story-panel">
            <div className="books-outline-panel-heading"><span><LayoutList size={14} /> Manuscript order</span><small>{chapters.length} {chapters.length === 1 ? "section" : "sections"} · drag to reorder</small></div>
            {chapters.length === 0 && <div className="books-outline-empty">No story sections yet. Add the first beat of your manuscript.</div>}
            <div className="books-outline-story-list">
              {orderedChapters.map((chapter, index) => {
                const words = wordCount(chapter.content);
                const group = chapterGroup(chapter.chapter_kind);
                const previousGroup = index > 0 ? chapterGroup(orderedChapters[index - 1].chapter_kind) : null;
                return (
                  <Fragment key={chapter.id}>
                    {previousGroup !== group && <div className={`books-outline-band-label ${group}`}><span>{group === "front" ? "Opening pages" : group === "story" ? "Story & features" : "Closing pages"}</span><span>{chapters.filter((item) => chapterGroup(item.chapter_kind) === group).length}</span></div>}
                    <div
                      className={`books-outline-row ${dragChapterId === chapter.id ? "dragging" : ""} ${dragOverChapterId === chapter.id ? `drop-target ${dragOverAfter ? "drop-after" : "drop-before"}` : ""}`}
                      draggable
                      onDragStart={(event) => { setDragChapterId(chapter.id); setDragOverChapterId(null); setDragOverAfter(false); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", String(chapter.id)); }}
                      onDragEnd={() => { setDragChapterId(null); setDragOverChapterId(null); setDragOverAfter(false); }}
                      onDragOver={(event) => { const dragged = chapters.find((item) => item.id === dragChapterId); if (dragged && dragChapterId !== chapter.id && chapterGroup(dragged.chapter_kind) === group) { event.preventDefault(); const bounds = event.currentTarget.getBoundingClientRect(); setDragOverChapterId(chapter.id); setDragOverAfter(event.clientY > bounds.top + bounds.height / 2); } }}
                      onDrop={(event) => { event.preventDefault(); void dropChapter(chapter.id, dragOverAfter); }}
                    >
                      <span className="books-outline-grip" aria-hidden="true"><GripVertical size={13} /></span>
                      <span className="outline-index">{String(index + 1).padStart(2, "0")}</span>
                      <button className="books-outline-main" onClick={() => onOpenChapter(chapter.id)}>
                        <span className="books-outline-copy">
                          <strong>{chapter.title || "Untitled section"}</strong>
                          <ChapterWorkflowBadge chapter={chapter} />
                          <span className="books-outline-meta">{chapterKindLabel(chapter.chapter_kind)} <i /> {words.toLocaleString()} words <i /> {Math.max(1, Math.ceil(words / 250))} min</span>
                          <span className="books-outline-progress" aria-hidden="true"><span style={{ width: `${Math.max(3, Math.round((words / maxStoryWords) * 100))}%` }} /></span>
                        </span>
                        <ChevronRight size={15} />
                      </button>
                      <div className="books-outline-controls">
                        <button onClick={() => void move(index, -1)} disabled={index === 0 || chapterGroup(orderedChapters[index - 1].chapter_kind) !== group} title="Move up" aria-label={`Move ${chapter.title || "untitled section"} up`}><ArrowUp size={14} /></button>
                        <button onClick={() => void move(index, 1)} disabled={index === orderedChapters.length - 1 || chapterGroup(orderedChapters[index + 1]?.chapter_kind ?? chapter.chapter_kind) !== group} title="Move down" aria-label={`Move ${chapter.title || "untitled section"} down`}><ArrowDown size={14} /></button>
                        <button className="danger" onClick={(event) => void removeChapter(chapter, event.currentTarget)} title="Delete section" aria-label={`Delete ${chapter.title || "untitled section"}`}><Trash2 size={14} /></button>
                      </div>
                    </div>
                  </Fragment>
                );
              })}
            </div>
          </section>
          <section className="books-outline-panel">
            <div className="books-outline-panel-heading"><span><Sparkles size={14} /> Back matter</span><small>After the story</small></div>
            <div className="books-outline-matter-list">{backMatter.map((section) => matterRow(section, "back"))}</div>
          </section>
        </div>
        <aside className="books-outline-aside">
          <section className="books-outline-card books-outline-toc-card" aria-labelledby="generated-toc-heading">
            <div className="books-outline-card-heading"><div><span className="books-eyebrow"><LayoutList size={13} /> Generated contents</span><strong id="generated-toc-heading">{tocTitle(book)}</strong></div><div className="books-outline-card-actions"><span>{visibleTocCount === toc.length ? `${toc.length} entries` : `${visibleTocCount} of ${toc.length} visible`}</span>{onOpenContents && <button onClick={onOpenContents} aria-label="Customize generated contents" title="Customize generated contents"><LayoutList size={12} /></button>}</div></div>
            {toc.length === 0 ? <p className="books-generated-toc-empty">Enable contents in Book settings, then add headings to a section to build this map.</p> : <div className="books-generated-toc-list">{toc.map((entry) => <div key={entry.id} className={`books-generated-toc-item ${entry.included === false ? "hidden" : ""}`} style={{ paddingLeft: `${Math.max(0, entry.level - 1) * 18}px` }}><button className={`books-generated-toc-entry ${entry.source === "heading" ? "heading" : "section"}`} onClick={() => entry.chapterId !== undefined && onOpenChapter(entry.chapterId, entry.source === "heading" && entry.headingKey ? { kind: "heading", key: entry.headingKey } : { kind: "title" })}><span>{entry.label}</span>{entry.source === "heading" && <small>H{entry.headingLevel}</small>}</button>{entry.source === "heading" && entry.chapterId !== undefined && <button className="books-generated-toc-toggle" onClick={(event) => { event.stopPropagation(); void toggleHeading(entry); }} aria-label={entry.included === false ? `Include ${entry.label} in contents` : `Hide ${entry.label} from contents`} aria-pressed={entry.included !== false} title={entry.included === false ? "Include heading in contents" : "Hide heading from contents"}>{entry.included === false ? <EyeOff size={13} /> : <Eye size={13} />}</button>}</div>)}</div>}
            <p className="books-outline-card-note">Section visibility is controlled from the eye toggle in the sections rail. Heading visibility is curated here.</p>
          </section>
          <section className="books-outline-card books-outline-health">
            <div className="books-outline-card-heading"><div><span className="books-eyebrow"><Sparkles size={13} /> Manuscript health</span><strong>Structure at a glance</strong></div></div>
            <div className="books-outline-health-list">
              <div><span><BookOpen size={13} /> Sections</span><strong>{chapters.length}</strong></div>
              <div><span><Ruler size={13} /> Page size</span><strong>{trimSizeLabel(book.trim_size, measurementUnit)}</strong></div>
              <div><span><Clock3 size={13} /> Read time</span><strong>{readTime} min</strong></div>
              <div><span><EyeOff size={13} /> Hidden sections</span><strong>{hiddenSections}</strong></div>
              <div><span><LayoutList size={13} /> Empty sections</span><strong className={emptySections ? "attention" : ""}>{emptySections}</strong></div>
            </div>
            {hiddenSections > 0 && <p className="books-outline-health-note">{hiddenSections} {hiddenSections === 1 ? "section is" : "sections are"} hidden from the generated contents.</p>}
          </section>
          <p className="books-outline-hint"><GripVertical size={12} /> Drag a section to change its place in the manuscript.</p>
        </aside>
      </div>
    </div>
    {confirmation.dialog}
    </>
  );
}
