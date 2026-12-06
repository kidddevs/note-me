# NoteMe v0.2.3 screenshot gallery

These 18 images show Notes, manuscript, library, contents, planning, design,
import, export, and settings screens in a mix of light and dark themes. Each PNG
captures only the NoteMe application window at a normal, non-full-screen desktop
window size; no desktop screenshot is included.

The gallery uses an isolated `com.dakid.noteme.gallery` app profile with 17
fictional Notes about contemporary autistic life and five sample manuscripts
covering fiction, nonfiction, magazine, photo book, and recipe book formats.
This fixture contains no content from a personal NoteMe profile.

| Image | Surface | Theme |
| --- | --- | --- |
| `01-notes-dark.png` | All Notes | Dark |
| `02-library-light.png` | Books Studio library | Light |
| `03-manuscript-light.png` | Manuscript editor | Light |
| `04-contents-dark.png` | Generated contents | Dark |
| `05-import-light.png` | Import Studio | Light |
| `06-notes-editor-light.png` | Note editor | Light |
| `07-favorites-dark.png` | Favorites | Dark |
| `08-tasks-light.png` | Tasks | Light |
| `09-archive-dark.png` | Archive | Dark |
| `10-categories-light.png` | Categories | Light |
| `11-tags-dark.png` | Tags | Dark |
| `12-trash-light.png` | Trash | Light |
| `13-preferences-dark.png` | Preferences | Dark |
| `14-outline-light.png` | Manuscript outline | Light |
| `15-section-plan-dark.png` | Section plan | Dark |
| `16-book-settings-light.png` | Book settings | Light |
| `17-cover-designer-dark.png` | Cover designer | Dark |
| `18-export-studio-light.png` | Export Studio | Light |

## Recreate the synthetic data

Launch the gallery app once so it creates its isolated profile database, then
run:

```bash
python3 docs/screenshots/v0.2.3/seed-gallery.py
```

The script checks the gallery database path and refuses to seed a profile that
already contains notes, manuscripts, categories, or tags. It never targets the
regular `com.dakid.noteme` profile.
