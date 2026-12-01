import {
  BOOK_PAPER_PRESETS,
  DEFAULT_BOOK_LAYOUT,
  paperPresetLayout,
  serializeBookLayout,
  type BookPaperPreset,
  type BookPublication,
} from "./bookLayout";
import { chapterGroup } from "./chapterKinds";
import type { Book, BookInput, ChapterKind } from "./types";

export type BookTemplateId = "novel" | "nonfiction" | "magazine" | "newsletter" | "photo-book" | "recipe-book";

export type BookTemplateIcon = "novel" | "nonfiction" | "magazine" | "newsletter" | "photo" | "recipe";

export type BookTemplateSectionGroup = "front" | "story" | "back";

export interface BookTemplateChapter {
  id?: string;
  kind: ChapterKind;
  title: string;
  content: string;
  pageMaster?: string;
  optional?: boolean;
  defaultEnabled?: boolean;
  description?: string;
  group?: BookTemplateSectionGroup;
}

export interface BookTemplateSection extends BookTemplateChapter {
  id: string;
  optional: boolean;
  defaultEnabled: boolean;
  group: BookTemplateSectionGroup;
}

export interface BookTemplate {
  id: BookTemplateId;
  label: string;
  description: string;
  icon: BookTemplateIcon;
  title: string;
  genre: string;
  descriptionText: string;
  trimSize: string;
  presetId: string;
  wordGoal: number;
  tocTitle: string;
  tocEnabled: boolean;
  coverColor: string;
  publication?: Partial<BookPublication>;
  chapters: BookTemplateChapter[];
}

const MAGAZINE_BODY = `A magazine begins with a point of view. This starter issue gives you a cover, masthead, editor's letter, feature well, and a department to shape around your own work.

Use the section rail to add interviews, profiles, reviews, photo essays, recipes, listings, and advertisements. Every page shares the same trim size, but each section can carry its own canvas objects and paragraph styles.`;

type SectionOptions = Pick<BookTemplateChapter, "pageMaster" | "optional" | "defaultEnabled" | "description" | "group">;

function section(id: string, kind: ChapterKind, title: string, content: string, options: SectionOptions = {}): BookTemplateChapter {
  return { id, kind, title, content, ...options };
}

function optionalSection(id: string, kind: ChapterKind, title: string, content: string, options: Omit<SectionOptions, "optional"> = {}): BookTemplateChapter {
  return section(id, kind, title, content, { ...options, optional: true });
}

export const BOOK_TEMPLATES: BookTemplate[] = [
  {
    id: "novel",
    label: "Novel",
    description: "A title page and first chapter at standard 6 × 9 trade size.",
    icon: "novel",
    title: "Untitled novel",
    genre: "Literary fiction",
    descriptionText: "A first draft of a long-form work.",
    trimSize: "6x9",
    presetId: "manuscript",
    wordGoal: 80000,
    tocTitle: "Contents",
    tocEnabled: true,
    coverColor: "#a56b3e",
    chapters: [
      section("title-page", "title_page", "Untitled novel", "A novel\n\nby Your Name", { description: "The half-title and title-page opening for the manuscript." }),
      optionalSection("copyright", "copyright", "Copyright", "Copyright © [year] Your Name\n\nAll rights reserved. Add publication details, ISBN and disclaimers here.", { defaultEnabled: true, description: "Rights, publication details, ISBN and disclaimers." }),
      optionalSection("contents", "contents_page", "Contents", "This page can hold a custom contents page. Generated contents are controlled in Book Settings.", { description: "A reader-facing contents page for chapters and optional sections." }),
      optionalSection("dedication", "dedication", "Dedication", "For someone dear.", { description: "A short note honoring someone special." }),
      optionalSection("epigraph", "epigraph", "Epigraph", "Add a line that opens the book's question.\n\n— Source", { description: "A quote or excerpt that hints at the story's theme." }),
      optionalSection("foreword", "foreword", "Foreword", "A foreword from another voice goes here.", { description: "An optional introduction written by another person." }),
      optionalSection("preface", "preface", "Preface", "Explain how this book came to be and how to read it.", { description: "An author's note about the book's origin or approach." }),
      optionalSection("prologue", "prologue", "Prologue", "A scene before Chapter 1. Set the stage, reveal a pressure point, or preview a key event.", { description: "An opening scene before the main story begins." }),
      optionalSection("part-one", "part", "Part One", "A larger story division. Use parts to group chapters by arc, setting or time.", { description: "An optional division for grouping chapters into a larger movement." }),
      section("chapter-1", "chapter", "Chapter 1", "Begin here. Write the first image that arrives, then follow it.\n\n", { description: "The first story chapter and the starting point for the draft." }),
      optionalSection("epilogue", "epilogue", "Epilogue", "After the last chapter, show what remains or where the characters go next.", { description: "A closing scene after the main plot resolves." }),
      optionalSection("acknowledgements", "acknowledgements", "Acknowledgements", "Thank the editors, beta readers, family and supporters who helped bring this book into the world.", { description: "Thanks to the people who helped the book become real." }),
      optionalSection("about-author", "about_author", "About the author", "Add a short biography and links to your other work.", { description: "A short author biography and links to other work." }),
      optionalSection("appendix", "appendix", "Appendix", "Add supporting documents, a timeline, a map key or other material that sits outside the story.", { description: "Optional supporting material for the reader." }),
      optionalSection("glossary", "glossary", "Glossary", "Define names, invented terms, places or references a reader may want to revisit.", { description: "Definitions for specialized or story-specific terms." }),
      optionalSection("bibliography", "bibliography", "Bibliography", "List sources, inspirations, archives or further reading for this work.", { description: "Sources and further reading." }),
      optionalSection("index", "index", "Index", "Collect names, places and subjects for quick navigation through the book.", { description: "A reader-facing index of names, places and subjects." }),
      optionalSection("extras", "extras", "Extras", "Add a glossary, map, character list, timeline, discussion questions or a preview of the next book.", { description: "Optional reader extras that sit after the story." }),
    ],
  },
  {
    id: "nonfiction",
    label: "Nonfiction",
    description: "An introduction and chapter structure for essays or reportage.",
    icon: "nonfiction",
    title: "Untitled nonfiction",
    genre: "Nonfiction",
    descriptionText: "A book-length argument or narrative.",
    trimSize: "6x9",
    presetId: "manuscript",
    wordGoal: 60000,
    tocTitle: "Contents",
    tocEnabled: true,
    coverColor: "#356b5b",
    chapters: [
      section("title-page", "title_page", "Untitled nonfiction", "A nonfiction book\n\nby Your Name", { description: "The half-title and title-page opening for the manuscript." }),
      optionalSection("copyright", "copyright", "Copyright", "Copyright © [year] Your Name\n\nAll rights reserved. Add publication details, ISBN and disclaimers here.", { defaultEnabled: true, description: "Rights, publication details, ISBN and disclaimers." }),
      optionalSection("contents", "contents_page", "Contents", "This page can hold a custom contents page. Generated contents are controlled in Book Settings.", { description: "A reader-facing contents page for chapters and supporting matter." }),
      optionalSection("dedication", "dedication", "Dedication", "For someone dear.", { description: "A short note honoring someone special." }),
      optionalSection("epigraph", "epigraph", "Epigraph", "Add a line that opens the book's question.\n\n— Source", { description: "A quote or excerpt that frames the book's argument." }),
      optionalSection("foreword", "foreword", "Foreword", "A foreword from another voice goes here.", { description: "An optional introduction written by another person." }),
      optionalSection("preface", "preface", "Preface", "Explain the research, reporting or lived experience behind this book.", { description: "An author's note about the book's origin or method." }),
      optionalSection("prologue", "prologue", "Prologue", "Open with the scene, case or question that makes the argument immediate.", { description: "An opening scene before the main argument begins." }),
      section("introduction", "introduction", "Introduction", "Open with the question that made this book necessary.\n\n", { description: "The opening frame for the book's argument or inquiry." }),
      optionalSection("part-one", "part", "Part One", "A larger argument division. Use parts to group chapters by theme, period or movement.", { description: "An optional division for grouping chapters into a larger argument." }),
      section("chapter-1", "chapter", "Chapter 1", "Build the first movement of the argument.\n\n", { description: "The first main chapter of the book." }),
      optionalSection("appendix", "appendix", "Appendix", "Add supporting material, data, documents or methodology here.", { description: "Supporting material that sits outside the main argument." }),
      optionalSection("bibliography", "bibliography", "Bibliography", "List the books, papers, interviews and sources that informed this work.", { description: "Sources and further reading for the reader." }),
      optionalSection("glossary", "glossary", "Glossary", "Define the terms, names or concepts a reader may need to revisit.", { description: "Definitions for specialized terms and concepts." }),
      optionalSection("index", "index", "Index", "Collect names, places and subjects for a navigable reader index.", { description: "A reader-facing index of names, subjects and places." }),
      optionalSection("epilogue", "epilogue", "Epilogue", "Close the argument with what remains unresolved, changed or worth carrying forward.", { description: "A closing reflection after the main text." }),
      optionalSection("acknowledgements", "acknowledgements", "Acknowledgements", "Thank the people who contributed research, editing, reporting and care.", { description: "Thanks to collaborators, sources, editors and supporters." }),
      optionalSection("about-author", "about_author", "About the author", "Add a short biography, credentials and links to related work.", { description: "A short author biography and links to other work." }),
      optionalSection("extras", "extras", "Extras", "Add discussion questions, a timeline, a reading guide or other useful appendices.", { description: "Optional reader resources that sit after the main text." }),
    ],
  },
  {
    id: "magazine",
    label: "Magazine issue",
    description: "Cover, masthead, editor's letter, feature well, and department at newsstand size.",
    icon: "magazine",
    title: "Untitled magazine",
    genre: "Independent magazine",
    descriptionText: "An editorial issue with a feature well and front-of-book.",
    trimSize: "8.5x11",
    presetId: "magazine",
    wordGoal: 12000,
    tocTitle: "In this issue",
    tocEnabled: true,
    coverColor: "#b04a31",
    publication: { volume: "02", issue: "04", season: "Summer", year: "2026" },
    chapters: [
      {
        kind: "cover",
        title: "The Slow Issue",
        content: "Issue 04 · Summer 2026\n\nThe quiet craft of paying attention.\n\n**On the cover:** North light, 6:40 a.m.",
        pageMaster: "cover",
      },
      {
        kind: "masthead",
        title: "Masthead",
        content: "**Editor & publisher** — Your Name\n\n**Art direction** — Your Name\n\n**Contributing editors** — Add your team\n\n**Contact** — hello@example.com\n\nPublished independently. Printed with care.",
      },
      {
        kind: "editorial",
        title: "A case for slow looking",
        content: "Some issues begin with a question. This one begins with a pause.\n\nWe spent the season looking at ordinary things for longer than usual: a kitchen window, a bus shelter, the last of the light on a tiled floor. The pieces that follow are the result.\n\nThank you for reading slowly.\n\n— The editor",
      },
      {
        kind: "feature",
        title: "The Shape of a City",
        content: MAGAZINE_BODY,
        pageMaster: "feature",
      },
      {
        kind: "department",
        title: "Field Notes",
        content: "A recurring department for short observations, places, objects, and conversations.\n\nKeep it close to the magazine's voice and let each issue accumulate into a world.",
        pageMaster: "department",
      },
      optionalSection("contents", "contents_page", "In this issue", "Add a custom contents page or let the generated issue contents do the work.", { description: "A navigable contents page for the issue." }),
      optionalSection("interview", "interview", "Interview", "A conversation with a contributor, maker or guest.", { description: "A Q&A or long-form conversation." }),
      optionalSection("profile", "profile", "Profile", "A portrait of a person, place or practice.", { description: "A reported profile for the issue." }),
      optionalSection("review", "review", "Review", "A considered review of a book, object, exhibition or meal.", { description: "A review or critical response." }),
      optionalSection("column", "column", "Column", "A recurring point of view, dispatch or short-form argument.", { description: "A recurring column or opinion page." }),
      optionalSection("photo-essay", "photo_essay", "Photo essay", "Add a sequence of images, captions and visual notes.", { pageMaster: "photo-essay", description: "A visual sequence with captions and supporting text." }),
      optionalSection("listing", "listing", "Listings", "Gather events, recommendations, resources or places to know.", { pageMaster: "department", description: "A compact list of useful references or notices." }),
      optionalSection("recipe", "recipe", "Recipe", "Add a recipe, ingredients and method for a food-led issue.", { pageMaster: "recipe", description: "A recipe page for a food or culture issue." }),
      optionalSection("advertisement", "advertisement", "Advertisement", "Reserve this page for a sponsor, announcement or house message.", { description: "An optional advertising or announcement page." }),
      {
        kind: "colophon",
        title: "Colophon",
        content: "Set in your chosen editorial typeface. Printed in small runs, kept for a long time.\n\nThank you to every contributor, reader, and stockist who made this issue possible.",
      },
    ],
  },
  {
    id: "newsletter",
    label: "Newsletter",
    description: "A masthead, lead story, department, and listing page for a client or community.",
    icon: "newsletter",
    title: "Untitled newsletter",
    genre: "Newsletter",
    descriptionText: "A periodic bulletin with a lead story and notices.",
    trimSize: "8.5x11",
    presetId: "newsletter",
    wordGoal: 3000,
    tocTitle: "Inside",
    tocEnabled: true,
    coverColor: "#356b5b",
    chapters: [
      { kind: "masthead", title: "Masthead", content: "**Published by** — Your organisation\n\n**Editor** — Your Name\n\n**Frequency** — Monthly" },
      { kind: "feature", title: "Lead story", content: "Open with the most useful thing you learned or made this month.\n\nKeep the lead generous and practical, then close with what happens next.", pageMaster: "feature" },
      { kind: "department", title: "Department", content: "A regular section for people, projects, and short updates.", pageMaster: "department" },
      { kind: "listing", title: "Notices", content: "**Upcoming** — Add events, deadlines, and opportunities.\n\n**New** — Add launches, releases, and links.\n\n**Contact** — Tell readers how to reach you.", pageMaster: "department" },
      optionalSection("contents", "contents_page", "Inside", "Add a custom contents page or let the generated newsletter contents do the work.", { description: "A navigable contents page for the newsletter." }),
      optionalSection("editorial", "editorial", "Editor's letter", "A note from the editor about this issue and what deserves attention.", { description: "A brief editorial frame for the issue." }),
      optionalSection("interview", "interview", "Interview", "A conversation with someone in the community.", { description: "A Q&A or community conversation." }),
      optionalSection("profile", "profile", "Profile", "A closer look at a person, project or place.", { description: "A short profile for the issue." }),
      optionalSection("column", "column", "Column", "A recurring note, opinion or practical dispatch for subscribers.", { pageMaster: "department", description: "A recurring column or short-form dispatch." }),
      optionalSection("photo-essay", "photo_essay", "Photo essay", "Add a small visual sequence with captions and source notes.", { pageMaster: "photo-essay", description: "A visual sequence for the issue." }),
      optionalSection("advertisement", "advertisement", "Advertisement", "Reserve space for a sponsor, announcement or community message.", { description: "An optional sponsor or house message." }),
      optionalSection("acknowledgements", "acknowledgements", "Acknowledgements", "Thank the contributors, volunteers and readers who keep the newsletter moving.", { description: "Thanks to collaborators and supporters." }),
      optionalSection("about-author", "about_author", "About the editor", "Add a short biography and a way for readers to get in touch.", { description: "A short editor or publisher biography." }),
      { kind: "colophon", title: "Colophon", content: "Thanks for reading. Forward this issue to someone who would find it useful." },
    ],
  },
  {
    id: "photo-book",
    label: "Photo book",
    description: "A 9 × 12 portfolio with title page, photo essays, and colophon.",
    icon: "photo",
    title: "Untitled photo book",
    genre: "Photography",
    descriptionText: "A sequence of visual essays and plates.",
    trimSize: "9x12",
    presetId: "lookbook",
    wordGoal: 2000,
    tocTitle: "Plates",
    tocEnabled: true,
    coverColor: "#29231e",
    chapters: [
      { kind: "title_page", title: "Untitled photo book", content: "Photographs by Your Name", pageMaster: "cover" },
      { kind: "photo_essay", title: "Rooms in Light", content: "Add photographs, captions, and short passages. Use Design canvas to place full-bleed plates and text frames.", pageMaster: "opening-spread" },
      { kind: "photo_essay", title: "Coastline", content: "A second visual sequence. Let the edit carry the argument.", pageMaster: "photo-essay" },
      optionalSection("contents", "contents_page", "Plates", "Add a custom plate list or let the generated contents page handle navigation.", { description: "A navigable list of plates and visual essays." }),
      optionalSection("dedication", "dedication", "Dedication", "For the people and places that taught me how to look.", { description: "A short dedication for the collection." }),
      optionalSection("epigraph", "epigraph", "Epigraph", "Add a line that opens the collection's visual question.", { description: "A quote or excerpt to frame the visual work." }),
      optionalSection("foreword", "foreword", "Foreword", "Invite another voice to introduce the work and its context.", { description: "An optional introduction from another writer or curator." }),
      optionalSection("acknowledgements", "acknowledgements", "Acknowledgements", "Thank the people, archives and places that made this work possible.", { description: "Thanks to collaborators, subjects and supporters." }),
      optionalSection("about-author", "about_author", "About the photographer", "Add a short biography, practice statement and links to related work.", { description: "A short photographer or artist biography." }),
      optionalSection("extras", "extras", "Extras", "Add a map, image notes, a timeline or a list of sources.", { description: "Optional notes and supporting material for the visual work." }),
      { kind: "colophon", title: "Colophon", content: "Made with NoteMe. Printed on uncoated paper." },
    ],
  },
  {
    id: "recipe-book",
    label: "Recipe book",
    description: "An 8 × 10 recipe collection with full-page recipes and a colophon.",
    icon: "recipe",
    title: "Untitled recipe book",
    genre: "Cookbook",
    descriptionText: "A collection of recipes, notes, and seasonal ingredients.",
    trimSize: "8x10",
    presetId: "recipe",
    wordGoal: 10000,
    tocTitle: "Recipes",
    tocEnabled: true,
    coverColor: "#b04a31",
    chapters: [
      { kind: "title_page", title: "Untitled recipe book", content: "Recipes and notes by Your Name" },
      { kind: "recipe", title: "Tomato season", content: "**Serves 4**\n\nA dish for the weeks when tomatoes are better than almost anything else.\n\n**Ingredients**\n\n- Ripe tomatoes\n- Good olive oil\n- Salt, pepper, and a little vinegar\n\n**Method**\n\n1. Slice the tomatoes and season them early.\n2. Let them sit until they release their juices.\n3. Finish with oil, vinegar, and torn herbs.", pageMaster: "recipe" },
      { kind: "recipe", title: "Bread, patience", content: "A recipe that rewards waiting.\n\nWrite the method in short, calm steps. Keep ingredients and quantities easy to scan.", pageMaster: "recipe" },
      optionalSection("contents", "contents_page", "Recipes", "Add a custom recipe index or let the generated contents page handle navigation.", { description: "A navigable list of recipes and kitchen notes." }),
      optionalSection("dedication", "dedication", "Dedication", "For everyone who has ever made room at the table.", { description: "A short dedication for the collection." }),
      optionalSection("foreword", "foreword", "Foreword", "Invite a cook, grower or collaborator to introduce the collection.", { description: "An optional introduction from another voice." }),
      optionalSection("epigraph", "epigraph", "Epigraph", "Add a line about appetite, hospitality or the season.", { description: "A quote or excerpt to frame the recipes." }),
      optionalSection("interlude", "interlude", "Kitchen notes", "Use this page for seasonal notes, techniques or the story behind a dish.", { description: "A short bridge between recipe sections." }),
      optionalSection("glossary", "glossary", "Kitchen glossary", "Explain ingredients, techniques or regional names a reader may encounter.", { description: "Definitions for ingredients and techniques." }),
      optionalSection("index", "index", "Ingredient index", "Collect ingredients and page references for quick kitchen navigation.", { description: "A practical index of ingredients and recipes." }),
      optionalSection("acknowledgements", "acknowledgements", "Acknowledgements", "Thank the cooks, growers, editors and friends who shared the table.", { description: "Thanks to collaborators, testers and supporters." }),
      optionalSection("about-author", "about_author", "About the author", "Add a short biography and a note about your kitchen or practice.", { description: "A short cook or author biography." }),
      { kind: "colophon", title: "Colophon", content: "A note on the kitchen, the season, and the people who shared the table." },
    ],
  },
];

export function bookTemplate(id: BookTemplateId): BookTemplate {
  return BOOK_TEMPLATES.find((template) => template.id === id) ?? BOOK_TEMPLATES[0];
}

/** Resolve the starter plan that best matches an already-created book. */
export function bookTemplateForBook(book: Pick<Book, "genre">): BookTemplate | null {
  const genre = book.genre.trim().toLocaleLowerCase();
  if (!genre) return null;
  if (genre.includes("nonfiction") || genre.includes("non-fiction") || genre.includes("memoir") || genre.includes("essay")) return bookTemplate("nonfiction");
  if (genre.includes("fiction") || genre.includes("novel")) return bookTemplate("novel");
  if (genre.includes("magazine") || genre.includes("editorial")) return bookTemplate("magazine");
  if (genre.includes("newsletter") || genre.includes("bulletin")) return bookTemplate("newsletter");
  if (genre.includes("photograph") || genre.includes("photo") || genre.includes("lookbook")) return bookTemplate("photo-book");
  if (genre.includes("cook") || genre.includes("recipe")) return bookTemplate("recipe-book");
  return null;
}

/** Return starter sections that are not represented by the current manuscript. */
export function suggestedBookTemplateSections(book: Pick<Book, "genre">, chapters: Pick<BookTemplateChapter, "title">[] | undefined = []): { template: BookTemplate; sections: BookTemplateSection[] } | null {
  const template = bookTemplateForBook(book);
  if (!template) return null;
  const existing = chapters ?? [];
  const sections = bookTemplateSections(template).filter((section) => {
    const exactTitle = section.title.trim().toLocaleLowerCase();
    return !existing.some((chapter) => chapter.title.trim().toLocaleLowerCase() === exactTitle);
  });
  return { template, sections };
}

export function bookTemplateSections(template: BookTemplate): BookTemplateSection[] {
  return template.chapters.map((chapter, index) => {
    const optional = chapter.optional === true;
    return {
      ...chapter,
      id: chapter.id ?? `${template.id}-${chapter.kind}-${index + 1}`,
      group: chapter.group ?? chapterGroup(chapter.kind),
      optional,
      defaultEnabled: chapter.defaultEnabled ?? !optional,
    };
  });
}

export function defaultBookTemplateSectionIds(template: BookTemplate): string[] {
  return bookTemplateSections(template)
    .filter((section) => section.defaultEnabled)
    .map((section) => section.id);
}

export function selectedBookTemplateSections(template: BookTemplate, selectedIds?: readonly string[]): BookTemplateSection[] {
  const ids = new Set(selectedIds ?? defaultBookTemplateSectionIds(template));
  return bookTemplateSections(template).filter((section) => !section.optional || ids.has(section.id));
}

function presetFor(id: string): BookPaperPreset | undefined {
  return BOOK_PAPER_PRESETS.find((preset) => preset.id === id);
}

export function bookTemplateLayout(template: BookTemplate) {
  const preset = presetFor(template.presetId);
  const layout = preset ? paperPresetLayout(DEFAULT_BOOK_LAYOUT, preset) : DEFAULT_BOOK_LAYOUT;
  return {
    ...layout,
    pageMargins: preset ? { top: preset.margin, right: preset.margin, bottom: preset.margin, left: preset.margin } : layout.pageMargins,
    publication: { ...layout.publication, ...(template.publication ?? {}) },
  };
}

export function bookTemplateInput(template: BookTemplate, title?: string): BookInput {
  const layout = bookTemplateLayout(template);
  const preset = presetFor(template.presetId);
  return {
    title: title?.trim() || template.title,
    subtitle: "",
    author: "",
    description: template.descriptionText,
    genre: template.genre,
    status: "draft",
    trimSize: template.trimSize,
    fontFamily: preset?.fontFamily ?? "serif",
    fontSize: preset?.fontSize ?? 12,
    lineHeight: preset?.lineHeight ?? 1.5,
    paragraphSpacing: preset?.paragraphSpacing ?? 0,
    margin: preset?.margin ?? 1,
    wordGoal: template.wordGoal,
    coverColor: template.coverColor,
    dedication: "",
    epigraph: "",
    copyrightText: "",
    acknowledgements: "",
    tocEnabled: template.tocEnabled,
    tocTitle: template.tocTitle,
    tocDepth: 3,
    tocIncludeFrontMatter: false,
    tocIncludeBackMatter: false,
    layoutJson: serializeBookLayout(layout),
  };
}
