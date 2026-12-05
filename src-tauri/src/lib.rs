mod book_import;
mod book_snapshots;
mod book_workflow;
mod commands;
mod db;
mod fonts;
mod models;

use std::path::Path;

use tauri::{AppHandle, Emitter, Manager, TitleBarStyle, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{Code, Modifiers, Shortcut, ShortcutState};

#[cfg(target_os = "macos")]
use tauri::Listener;

use commands::*;
use fonts::{list_system_font_assets, list_system_fonts, read_system_font_asset};

fn maintenance(app: &AppHandle) {
    match purge_old_trash(app.clone(), app.state::<db::Db>()) {
        Ok(0) => {}
        Ok(n) => println!("purged {n} old trashed notes"),
        Err(e) => eprintln!("purge failed: {e}"),
    }
}

fn is_supported_text_file(path: &str) -> bool {
    let Some(extension) = Path::new(path).extension().and_then(|value| value.to_str()) else {
        return false;
    };
    matches!(
        extension.to_ascii_lowercase().as_str(),
        "md" | "markdown" | "txt"
    )
}

fn emit_open_files(app: &AppHandle, paths: Vec<String>) {
    let paths: Vec<String> = paths
        .into_iter()
        .filter(|path| is_supported_text_file(path))
        .collect();
    if !paths.is_empty() {
        let _ = app.emit("open-files", paths);
    }
}

fn setup_global_shortcuts(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let quick_capture: Shortcut =
        Shortcut::new(Some(Modifiers::SHIFT | Modifiers::SUPER), Code::KeyN);
    let toggle_clipboard: Shortcut =
        Shortcut::new(Some(Modifiers::SHIFT | Modifiers::SUPER), Code::KeyV);

    let plugin = tauri_plugin_global_shortcut::Builder::new()
        .with_shortcuts([quick_capture.clone(), toggle_clipboard.clone()])?
        .with_handler(move |app, shortcut, event| {
            if event.state() != ShortcutState::Pressed {
                return;
            }
            if shortcut == &quick_capture {
                let _ = app.emit("global-shortcut", "quick-capture");
            } else if shortcut == &toggle_clipboard {
                let _ = app.emit("global-shortcut", "toggle-clipboard");
            }
        })
        .build();

    app.plugin(plugin)?;
    Ok(())
}

#[cfg(target_os = "macos")]
#[derive(Default, serde::Deserialize)]
struct MacosMenuState {
    workspace: String,
    notes_ready: bool,
    books_ready: bool,
    books_loaded: bool,
    note_count: usize,
    active_note: bool,
    can_find: bool,
    book_selected: bool,
    note_tab_count: usize,
    book_tab_count: usize,
}

#[cfg(target_os = "macos")]
fn setup_macos_menu(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};

    let handle = app.handle();
    let sep = || PredefinedMenuItem::separator(handle);
    let about = MenuItem::with_id(handle, "about", "About NoteMe", true, None::<&str>)?;
    let check_updates = MenuItem::with_id(
        handle,
        "check-updates",
        "Check for Updates…",
        true,
        None::<&str>,
    )?;
    let release_notes =
        MenuItem::with_id(handle, "release-notes", "Release Notes", true, None::<&str>)?;
    let preferences = MenuItem::with_id(handle, "settings", "Preferences…", true, Some("Cmd+,"))?;

    let app_menu = Submenu::with_items(
        handle,
        "NoteMe",
        true,
        &[
            &about,
            &check_updates,
            &release_notes,
            &sep()?,
            &preferences,
            &sep()?,
            &PredefinedMenuItem::services(handle, None)?,
            &sep()?,
            &PredefinedMenuItem::hide(handle, None)?,
            &PredefinedMenuItem::hide_others(handle, None)?,
            &PredefinedMenuItem::show_all(handle, None)?,
            &sep()?,
            &MenuItem::with_id(handle, "quit", "Quit NoteMe", true, Some("Cmd+Q"))?,
        ],
    )?;

    let new_note = MenuItem::with_id(handle, "new-note", "New Note", true, Some("Cmd+N"))?;
    let new_book = MenuItem::with_id(
        handle,
        "new-book",
        "New Manuscript…",
        true,
        Some("Cmd+Alt+N"),
    )?;
    let new_tab = MenuItem::with_id(handle, "new-tab", "New Tab", true, Some("Cmd+T"))?;
    let new_daily = MenuItem::with_id(handle, "new-daily", "Daily Note", true, None::<&str>)?;
    let new_meeting =
        MenuItem::with_id(handle, "new-meeting", "Meeting Notes", true, None::<&str>)?;
    let new_journal =
        MenuItem::with_id(handle, "new-journal", "Journal Entry", true, None::<&str>)?;
    let new_template_menu = Submenu::with_items(
        handle,
        "New from Template",
        true,
        &[&new_daily, &new_meeting, &new_journal],
    )?;
    let close_tab = MenuItem::with_id(handle, "close-tab", "Close Tab", true, Some("Cmd+W"))?;
    let close_window = PredefinedMenuItem::close_window(handle, None)?;
    let export_all = MenuItem::with_id(
        handle,
        "export-all",
        "Export All Notes…",
        true,
        None::<&str>,
    )?;
    let import_files =
        MenuItem::with_id(handle, "import-files", "Import Files…", true, None::<&str>)?;
    let print_note = MenuItem::with_id(handle, "print-note", "Print Note…", true, Some("Cmd+P"))?;
    let file_menu = Submenu::with_items(
        handle,
        "File",
        true,
        &[
            &new_note,
            &new_book,
            &new_tab,
            &sep()?,
            &new_template_menu,
            &sep()?,
            &import_files,
            &export_all,
            &sep()?,
            &close_tab,
            &close_window,
            &sep()?,
            &print_note,
        ],
    )?;

    let find = MenuItem::with_id(
        handle,
        "find",
        "Find in Current Note or Section…",
        true,
        Some("Cmd+F"),
    )?;
    let edit_menu = Submenu::with_items(
        handle,
        "Edit",
        true,
        &[
            &PredefinedMenuItem::undo(handle, None)?,
            &PredefinedMenuItem::redo(handle, None)?,
            &sep()?,
            &PredefinedMenuItem::cut(handle, None)?,
            &PredefinedMenuItem::copy(handle, None)?,
            &PredefinedMenuItem::paste(handle, None)?,
            &PredefinedMenuItem::select_all(handle, None)?,
            &sep()?,
            &find,
        ],
    )?;

    let palette = MenuItem::with_id(
        handle,
        "palette",
        "Command Palette…",
        true,
        Some("Cmd+Shift+P"),
    )?;
    let quick_capture = MenuItem::with_id(
        handle,
        "quick-capture",
        "Quick Capture",
        true,
        Some("Cmd+Shift+N"),
    )?;
    let clipboard = MenuItem::with_id(
        handle,
        "toggle-clipboard",
        "Clipboard History",
        true,
        Some("Cmd+Shift+V"),
    )?;
    let toggle_sidebar = MenuItem::with_id(
        handle,
        "toggle-sidebar",
        "Toggle Sidebar",
        true,
        Some("Cmd+Ctrl+S"),
    )?;
    let toggle_theme = MenuItem::with_id(
        handle,
        "toggle-theme",
        "Toggle Appearance",
        true,
        Some("Cmd+Shift+T"),
    )?;
    let workspace_notes =
        MenuItem::with_id(handle, "workspace-notes", "Notes", true, None::<&str>)?;
    let workspace_books = MenuItem::with_id(
        handle,
        "workspace-books",
        "Books Studio",
        true,
        None::<&str>,
    )?;
    let outline = MenuItem::with_id(handle, "open-outline", "Outline", true, Some("Cmd+3"))?;
    let update_toc = MenuItem::with_id(
        handle,
        "update-toc",
        "Update Contents",
        true,
        Some("Cmd+Shift+U"),
    )?;
    let book_settings = MenuItem::with_id(
        handle,
        "open-book-settings",
        "Book Settings",
        true,
        Some("Cmd+4"),
    )?;
    let cover_designer =
        MenuItem::with_id(handle, "open-cover", "Cover Designer", true, Some("Cmd+6"))?;
    let export_studio =
        MenuItem::with_id(handle, "open-export", "Export Studio", true, Some("Cmd+5"))?;
    let import_studio =
        MenuItem::with_id(handle, "open-import", "Import Studio", true, Some("Cmd+8"))?;
    let section_plan = MenuItem::with_id(handle, "open-plan", "Section Plan", true, Some("Cmd+7"))?;
    let enter_fullscreen = PredefinedMenuItem::fullscreen(handle, None)?;
    let view_menu = Submenu::with_items(
        handle,
        "View",
        true,
        &[
            &palette,
            &quick_capture,
            &clipboard,
            &sep()?,
            &toggle_sidebar,
            &toggle_theme,
            &sep()?,
            &workspace_notes,
            &workspace_books,
            &sep()?,
            &outline,
            &update_toc,
            &book_settings,
            &cover_designer,
            &export_studio,
            &import_studio,
            &section_plan,
            &sep()?,
            &enter_fullscreen,
        ],
    )?;

    let next_tab = MenuItem::with_id(handle, "next-tab", "Next Tab", true, Some("Cmd+Shift+}"))?;
    let prev_tab = MenuItem::with_id(
        handle,
        "prev-tab",
        "Previous Tab",
        true,
        Some("Cmd+Shift+{"),
    )?;
    let minimize = PredefinedMenuItem::minimize(handle, None)?;
    let zoom = PredefinedMenuItem::maximize(handle, Some("Zoom"))?;
    let bring_all_to_front = PredefinedMenuItem::bring_all_to_front(handle, None)?;
    let window_menu = Submenu::with_items(
        handle,
        "Window",
        true,
        &[
            &next_tab,
            &prev_tab,
            &sep()?,
            &minimize,
            &zoom,
            &sep()?,
            &bring_all_to_front,
        ],
    )?;

    let shortcuts_item = MenuItem::with_id(
        handle,
        "shortcuts",
        "Keyboard Shortcuts",
        true,
        Some("Cmd+/"),
    )?;
    let documentation = MenuItem::with_id(
        handle,
        "help-docs",
        "NoteMe Documentation",
        true,
        None::<&str>,
    )?;
    let report_issue = MenuItem::with_id(
        handle,
        "help-report",
        "Report an Issue…",
        true,
        None::<&str>,
    )?;
    let help_menu = Submenu::with_items(
        handle,
        "Help",
        true,
        &[&shortcuts_item, &sep()?, &documentation, &report_issue],
    )?;

    let menu = Menu::with_items(
        handle,
        &[
            &app_menu,
            &file_menu,
            &edit_menu,
            &view_menu,
            &window_menu,
            &help_menu,
        ],
    )?;
    app.set_menu(menu)?;

    let menu_state_items = (
        new_note.clone(),
        new_book.clone(),
        new_tab.clone(),
        new_daily.clone(),
        new_meeting.clone(),
        new_journal.clone(),
        import_files.clone(),
        export_all.clone(),
        close_tab.clone(),
        print_note.clone(),
        palette.clone(),
        quick_capture.clone(),
        workspace_notes.clone(),
        workspace_books.clone(),
        outline.clone(),
        update_toc.clone(),
        book_settings.clone(),
        cover_designer.clone(),
        export_studio.clone(),
        import_studio.clone(),
        section_plan.clone(),
        next_tab.clone(),
        prev_tab.clone(),
        find.clone(),
    );
    app.listen("menu-state", move |event| {
        let Ok(state) = serde_json::from_str::<MacosMenuState>(event.payload()) else {
            return;
        };
        let in_books = state.workspace == "books";
        let ready = if in_books {
            state.books_loaded
        } else {
            state.notes_ready
        };
        let tab_count = if in_books {
            state.book_tab_count
        } else {
            state.note_tab_count
        };

        let _ = menu_state_items.0.set_text(if in_books {
            "New Manuscript…"
        } else {
            "New Note"
        });
        let _ = menu_state_items.0.set_enabled(if in_books {
            state.books_ready
        } else {
            state.notes_ready
        });
        let _ = menu_state_items.1.set_enabled(state.books_ready);
        let _ = menu_state_items.2.set_enabled(if in_books {
            state.books_ready
        } else {
            state.notes_ready
        });
        let _ = menu_state_items.3.set_enabled(state.notes_ready);
        let _ = menu_state_items.4.set_enabled(state.notes_ready);
        let _ = menu_state_items.5.set_enabled(state.notes_ready);
        let _ = menu_state_items.6.set_enabled(state.notes_ready);
        let _ = menu_state_items
            .7
            .set_enabled(state.notes_ready && state.note_count > 0);
        let _ = menu_state_items.8.set_enabled(tab_count > 1);
        let _ = menu_state_items.9.set_enabled(state.active_note);
        let _ = menu_state_items.10.set_enabled(ready);
        let _ = menu_state_items
            .11
            .set_enabled(state.notes_ready && !in_books);
        let _ = menu_state_items
            .12
            .set_enabled(state.notes_ready && in_books);
        let _ = menu_state_items
            .13
            .set_enabled(state.books_ready && !in_books);
        let book_surface_ready = state.books_loaded && state.book_selected;
        let _ = menu_state_items.14.set_enabled(book_surface_ready);
        let _ = menu_state_items.15.set_enabled(book_surface_ready);
        let _ = menu_state_items.16.set_enabled(book_surface_ready);
        let _ = menu_state_items.17.set_enabled(book_surface_ready);
        let _ = menu_state_items.18.set_enabled(book_surface_ready);
        let _ = menu_state_items
            .19
            .set_enabled(state.books_ready && in_books);
        let _ = menu_state_items.20.set_enabled(book_surface_ready);
        let _ = menu_state_items.21.set_enabled(tab_count > 1);
        let _ = menu_state_items.22.set_enabled(tab_count > 1);
        let _ = menu_state_items.23.set_enabled(state.can_find);
    });
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
            emit_open_files(app, args.into_iter().skip(1).collect());
        }))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            db::init(app.handle())?;
            setup_global_shortcuts(app.handle())?;
            maintenance(app.handle());

            #[cfg(target_os = "macos")]
            setup_macos_menu(app)?;

            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("NoteMe")
                .inner_size(980.0, 640.0)
                .min_inner_size(360.0, 400.0)
                .center();

            #[cfg(target_os = "macos")]
            let window = window
                .decorations(true)
                .title_bar_style(TitleBarStyle::Overlay)
                .hidden_title(true)
                .traffic_light_position(tauri::LogicalPosition::new(16.0, 24.0))
                .shadow(true);

            #[cfg(not(target_os = "macos"))]
            let window = window.decorations(false);

            window.build()?;
            Ok(())
        })
        .on_menu_event(|app, event| match event.id().as_ref() {
            "quick-capture" => {
                let _ = app.emit("global-shortcut", "quick-capture");
            }
            "toggle-clipboard" => {
                let _ = app.emit("global-shortcut", "toggle-clipboard");
            }
            id => {
                let _ = app.emit("menu", id);
            }
        })
        .invoke_handler(tauri::generate_handler![
            list_notes,
            list_archived,
            list_trashed,
            list_favorites,
            notes_by_category,
            notes_by_tag,
            search_notes,
            get_note,
            create_note,
            update_note,
            set_note_category,
            toggle_pin,
            toggle_favorite,
            toggle_archive,
            trash_note,
            restore_note,
            delete_note_forever,
            empty_trash,
            list_categories,
            create_category,
            update_category,
            delete_category,
            list_tags,
            create_tag,
            delete_tag,
            set_note_tags,
            list_clipboard_items,
            save_clipboard_item,
            delete_clipboard_item,
            clear_clipboard_history,
            get_setting,
            set_setting,
            app_stats,
            list_tasks,
            save_attachment,
            purge_old_trash,
            list_books,
            get_book,
            create_book,
            import_manuscripts,
            update_book,
            delete_book,
            list_chapters,
            create_chapter,
            update_chapter,
            update_chapter_layout,
            update_chapter_workflow,
            delete_chapter,
            reorder_chapters,
            list_chapter_snapshots,
            create_chapter_snapshot,
            restore_chapter_snapshot,
            delete_chapter_snapshot,
            list_system_fonts,
            list_system_font_assets,
            read_system_font_asset,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app_handle, event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = event {
                if let Some(w) = app_handle.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.unminimize();
                    let _ = w.set_focus();
                }
            }

            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = event {
                emit_open_files(
                    app_handle,
                    urls.into_iter()
                        .filter_map(|url| url.to_file_path().ok())
                        .map(|path| path.to_string_lossy().into_owned())
                        .collect(),
                );
            }
        });
}
