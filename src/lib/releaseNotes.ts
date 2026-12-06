import packageJson from "../../package.json";

export const CURRENT_VERSION = packageJson.version;

export const CURRENT_RELEASE_NOTES = {
  version: CURRENT_VERSION,
  eyebrow: "Release highlights",
  title: "A more complete home for your manuscript.",
  summary: `NoteMe ${CURRENT_VERSION} brings manuscript structure, reader contents, page numbering, and document imports into one local writing workflow.`,
  highlights: [
    {
      icon: "pen",
      title: "Build the book you have in mind",
      detail: "Choose optional front matter, story sections, and back matter while creating a manuscript, then manage the same structure from Sections.",
    },
    {
      icon: "publish",
      title: "Contents and page numbers that fit",
      detail: "Generate a linked contents section and choose one page-number sequence or separate numbering for opening pages, story, and closing pages.",
    },
    {
      icon: "type",
      title: "Bring in existing writing",
      detail: "Review Markdown, text, HTML, Word, multiple-book folders, or saved Notes before creating, inserting, or updating manuscripts.",
    },
  ],
} as const;
