# App settings and shared dialogs

Open Settings from either workspace's rail, the titlebar, the native application
menu or Cmd/Ctrl+comma. Settings uses a flat surface in both themes, section
navigation, and a search field that matches section labels and setting keywords.
Enter selects the first matching section. Below 640 px, navigation becomes a
horizontal strip with visible labels; the content scrolls independently.

## Preferences

All preference controls use the existing `useTheme` setters and typed settings
API. Keys and saved values remain compatible. Changes apply immediately.

- **Appearance:** System follows the device and its live appearance changes;
  Light and Dark override it. Sound effects has a named switch.
- **Notes editor:** Write, Rich text, Split and Preview select the default for
  newly opened editors. `EditorMode` is shared by the store and editor and
  includes `rich`. Small, Medium and Large display their actual 14/16/18 px
  sizes, with a synthetic live text preview. Spell check keeps its saved setting.
- **Books Studio:** Inches, Centimeters and Pixels change display/input units
  without changing a manuscript's physical trim size.
- **Data & exports:** Explains local storage and exports active and archived
  Notes as Markdown. This is a text export, not a complete database/attachment
  backup or a manuscript export.
- **About NoteMe:** Shows the real app icon, version and Dakidarts® credit with
  `https://dakidarts.com/noteme/`. About & updates opens the existing native
  update dialog through the shared `open-about` UI event. Keyboard shortcuts
  opens the searchable shortcut sheet.

## Notes Markdown export

`noteMarkdownExportFiles(notes)` in `src/lib/noteMarkdownExport.ts` returns
`{ filename, content }[]`. It includes archived notes, excludes Trash, deduplicates
ids, preserves Markdown body text and includes created/updated dates. Filenames
include note ids to keep repeated titles distinct; forbidden path/control
characters are replaced and the title stem is capped at 180 UTF-8 bytes without
splitting Unicode characters.

The Settings export action fetches fresh Notes lists after the user chooses a
folder. Native file writes use `createNew: true` so existing files survive.
Failures report exported/total counts instead of claiming complete success.
Use an empty folder for a complete export. Do not run this action on user notes
during QA.

## About, shortcuts and shared dialogs

About uses the real rounded app icon and the same developer credit/link. The
existing update check, retry and download actions remain in place. The update
status is announced through a status region. Website links use `openExternal`.

The shortcut sheet searches descriptions, groups and key labels. It includes
Cover designer (Cmd+6), Section plan (Cmd+7) and Import studio (Cmd+8). Shared
category/tag dialogs, Settings, About and shortcuts use `useDialogFocus` for
initial focus, a Tab loop, Escape dismissal and restoration to their opener.
Outside-click and explicit Close/Done actions remain available.

## Verification

Run `npm test`, `npm run build` and `git diff --check`. Tests cover settings
persistence, system-theme behavior, text sizes and collision-safe Markdown export
planning. Use `/notes-preview.html?navigation=1&theme=dark` or `light` for real
Settings/shortcuts/About interactions against synthetic Notes only. Test narrow
windows, keyboard navigation and backdrop dismissal. Mock the update endpoint
for current, available and failed responses; do not claim a live release check
from fixture responses.
