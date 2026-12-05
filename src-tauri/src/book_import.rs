use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportBookInput {
    title: String,
    subtitle: String,
    author: String,
    description: String,
    genre: String,
    status: String,
    trim_size: String,
    font_family: String,
    font_size: f64,
    line_height: f64,
    paragraph_spacing: f64,
    margin: f64,
    word_goal: i64,
    cover_color: String,
    dedication: String,
    epigraph: String,
    copyright_text: String,
    acknowledgements: String,
    toc_enabled: bool,
    toc_title: String,
    toc_depth: i64,
    toc_include_front_matter: bool,
    toc_include_back_matter: bool,
    layout_json: String,
}

#[derive(Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ImportKind {
    Create,
    Update,
    Insert,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportSection {
    title: String,
    content: String,
    chapter_kind: String,
    toc_include: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportRequest {
    kind: ImportKind,
    book_id: Option<i64>,
    input: ImportBookInput,
    sections: Vec<ImportSection>,
}

#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub book_ids: Vec<i64>,
    created: usize,
    updated: usize,
    inserted: usize,
    checkpoints: usize,
}

fn key(title: &str, kind: &str) -> String {
    format!("{}::{}", title.trim().to_lowercase(), kind)
}

/// All source books, changed sections and safety checkpoints commit together.
pub fn import_manuscripts(
    conn: &mut Connection,
    requests: Vec<ImportRequest>,
) -> Result<ImportResult, String> {
    if requests.is_empty() {
        return Err("Choose at least one manuscript to import.".into());
    }
    let mut targets = std::collections::HashMap::new();
    for request in &requests {
        if request.sections.is_empty() {
            return Err("An imported manuscript has no sections.".into());
        }
        for section in &request.sections {
            crate::commands::validate_chapter_fields(&section.chapter_kind, &section.title)?;
        }
        if request.kind == ImportKind::Create {
            let b = &request.input;
            crate::commands::validate_book_fields(
                &b.title,
                &b.subtitle,
                &b.author,
                &b.description,
                &b.genre,
                &b.status,
                &b.trim_size,
                &b.font_family,
                b.font_size,
                b.line_height,
                b.paragraph_spacing,
                b.margin,
                b.word_goal,
                &b.cover_color,
                &b.toc_title,
                b.toc_depth,
                &b.layout_json,
            )?;
        } else if request.book_id.is_none() {
            return Err("Choose an existing destination manuscript.".into());
        } else if let Some(previous_update) =
            targets.insert(request.book_id, request.kind == ImportKind::Update)
        {
            if previous_update || request.kind == ImportKind::Update {
                return Err("Multiple sources share an Update destination. Choose separate destinations, or Insert for every source targeting this manuscript.".into());
            }
        }
    }
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let mut result = ImportResult::default();
    for request in requests {
        let book_id = if request.kind == ImportKind::Create {
            let b = request.input;
            tx.execute("INSERT INTO books (title,subtitle,author,description,genre,status,trim_size,font_family,font_size,line_height,paragraph_spacing,margin,word_goal,cover_color,dedication,epigraph,copyright_text,acknowledgements,toc_enabled,toc_title,toc_depth,toc_include_front_matter,toc_include_back_matter,layout_json) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,?23,?24)", params![b.title,b.subtitle,b.author,b.description,b.genre,b.status,b.trim_size,b.font_family,b.font_size,b.line_height,b.paragraph_spacing,b.margin,b.word_goal,b.cover_color,b.dedication,b.epigraph,b.copyright_text,b.acknowledgements,b.toc_enabled,b.toc_title,b.toc_depth,b.toc_include_front_matter,b.toc_include_back_matter,b.layout_json]).map_err(|e| e.to_string())?;
            result.created += 1;
            tx.last_insert_rowid()
        } else {
            let id = request.book_id.ok_or("Choose an existing manuscript.")?;
            if tx
                .query_row("SELECT id FROM books WHERE id=?1", [id], |row| {
                    row.get::<_, i64>(0)
                })
                .optional()
                .map_err(|e| e.to_string())?
                .is_none()
            {
                return Err("A destination manuscript is no longer available. Review the import again; nothing was imported.".into());
            }
            if request.kind == ImportKind::Update {
                result.updated += 1;
            } else {
                result.inserted += 1;
            }
            id
        };
        let existing = {
            let mut stmt = tx.prepare("SELECT id,title,content,chapter_kind,toc_include FROM book_chapters WHERE book_id=?1 ORDER BY position,id").map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map([book_id], |row| {
                    Ok((
                        row.get::<_, i64>(0)?,
                        row.get::<_, String>(1)?,
                        row.get::<_, String>(2)?,
                        row.get::<_, String>(3)?,
                        row.get::<_, bool>(4)?,
                    ))
                })
                .map_err(|e| e.to_string())?;
            rows.collect::<Result<Vec<_>, _>>()
                .map_err(|e| e.to_string())?
        };
        let mut used = HashSet::new();
        let mut imported_ids = Vec::new();
        for section in request.sections {
            // Consume matches in order so repeated section titles never collapse.
            let current = if request.kind == ImportKind::Update {
                existing.iter().find(|s| {
                    !used.contains(&s.0)
                        && key(&s.1, &s.3) == key(&section.title, &section.chapter_kind)
                })
            } else {
                None
            };
            let id = if let Some(current) = current {
                used.insert(current.0);
                if current.1 != section.title
                    || current.2 != section.content
                    || current.4 != section.toc_include
                {
                    tx.execute("INSERT INTO book_snapshots (chapter_id,book_id,title,content,reason,word_count) VALUES (?1,?2,?3,?4,'safety',?5)", params![current.0,book_id,current.1,current.2,current.2.split_whitespace().count() as i64]).map_err(|e| e.to_string())?;
                    result.checkpoints += 1;
                    tx.execute("UPDATE book_chapters SET title=?1,content=?2,toc_include=?3,updated_at=datetime('now') WHERE id=?4", params![section.title,section.content,section.toc_include,current.0]).map_err(|e| e.to_string())?;
                }
                current.0
            } else {
                tx.execute("INSERT INTO book_chapters (book_id,title,content,chapter_kind,toc_include,position) VALUES (?1,?2,?3,?4,?5,0)", params![book_id,section.title,section.content,section.chapter_kind,section.toc_include]).map_err(|e| e.to_string())?;
                tx.last_insert_rowid()
            };
            imported_ids.push(id);
        }
        let preserved = existing
            .iter()
            .filter(|s| !used.contains(&s.0))
            .map(|s| s.0)
            .collect::<Vec<_>>();
        let order = if request.kind == ImportKind::Insert {
            [preserved, imported_ids].concat()
        } else {
            [imported_ids, preserved].concat()
        };
        for (position, id) in order.into_iter().enumerate() {
            tx.execute(
                "UPDATE book_chapters SET position=?1 WHERE id=?2 AND book_id=?3",
                params![position as i64, id, book_id],
            )
            .map_err(|e| e.to_string())?;
        }
        tx.execute(
            "UPDATE books SET updated_at=datetime('now') WHERE id=?1",
            [book_id],
        )
        .map_err(|e| e.to_string())?;
        result.book_ids.push(book_id);
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn database() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("PRAGMA foreign_keys=ON;
          CREATE TABLE books(id INTEGER PRIMARY KEY,title TEXT,subtitle TEXT,author TEXT,description TEXT,genre TEXT,status TEXT,trim_size TEXT,font_family TEXT,font_size REAL,line_height REAL,paragraph_spacing REAL,margin REAL,word_goal INTEGER,cover_color TEXT,dedication TEXT,epigraph TEXT,copyright_text TEXT,acknowledgements TEXT,toc_enabled INTEGER,toc_title TEXT,toc_depth INTEGER,toc_include_front_matter INTEGER,toc_include_back_matter INTEGER,layout_json TEXT,updated_at TEXT);
          CREATE TABLE book_chapters(id INTEGER PRIMARY KEY,book_id INTEGER REFERENCES books(id),title TEXT,content TEXT,chapter_kind TEXT,toc_include INTEGER,position INTEGER,layout_json TEXT DEFAULT '{}',workflow_json TEXT DEFAULT '{}',toc_heading_exclusions TEXT DEFAULT '[]',updated_at TEXT);
          CREATE TABLE book_snapshots(id INTEGER PRIMARY KEY,chapter_id INTEGER,book_id INTEGER,title TEXT,content TEXT,reason TEXT,word_count INTEGER);").unwrap();
        conn
    }

    fn request(kind: &str, book_id: Option<i64>, sections: &[(&str, &str)]) -> ImportRequest {
        serde_json::from_value(json!({ "kind":kind, "bookId":book_id,
          "input":{"title":"Portable draft","subtitle":"","author":"A. Writer","description":"","genre":"Manuscript","status":"draft","trimSize":"5x8","fontFamily":"serif","fontSize":12,"lineHeight":1.5,"paragraphSpacing":0,"margin":0.75,"wordGoal":100,"coverColor":"#a56b3e","dedication":"","epigraph":"","copyrightText":"","acknowledgements":"","tocEnabled":true,"tocTitle":"Contents","tocDepth":3,"tocIncludeFrontMatter":false,"tocIncludeBackMatter":false,"layoutJson":"{}"},
          "sections":sections.iter().map(|(title,content)|json!({"title":title,"content":content,"chapterKind":"chapter","tocInclude":true})).collect::<Vec<_>>() })).unwrap()
    }

    fn rows(conn: &Connection) -> Vec<(String, String)> {
        conn.prepare("SELECT title,content FROM book_chapters ORDER BY position,id")
            .unwrap()
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))
            .unwrap()
            .collect::<Result<Vec<_>, _>>()
            .unwrap()
    }

    #[test]
    fn insert_appends_without_replacing_matching_sections_or_book_settings() {
        let mut conn = database();
        let id = import_manuscripts(
            &mut conn,
            vec![request("create", None, &[("Opening", "Original")])],
        )
        .unwrap()
        .book_ids[0];
        let result = import_manuscripts(
            &mut conn,
            vec![request("insert", Some(id), &[("Opening", "Imported")])],
        )
        .unwrap();
        assert_eq!(
            rows(&conn),
            vec![
                ("Opening".into(), "Original".into()),
                ("Opening".into(), "Imported".into())
            ]
        );
        assert_eq!(result.checkpoints, 0);
        assert_eq!(
            conn.query_row("SELECT trim_size FROM books WHERE id=?1", [id], |r| r
                .get::<_, String>(0))
                .unwrap(),
            "5x8"
        );
    }

    #[test]
    fn updates_consume_duplicate_titles_once_and_keep_layout_workflow_and_contents_choices() {
        let mut conn = database();
        let id = import_manuscripts(
            &mut conn,
            vec![request(
                "create",
                None,
                &[("Scene", "First"), ("Scene", "Second"), ("Extras", "Keep")],
            )],
        )
        .unwrap()
        .book_ids[0];
        conn.execute("UPDATE book_chapters SET layout_json='custom',workflow_json='ready',toc_heading_exclusions='[\"hidden\"]'", []).unwrap();
        conn.execute(
            "UPDATE books SET author='Original author',trim_size='8.5x11'",
            [],
        )
        .unwrap();
        let result = import_manuscripts(
            &mut conn,
            vec![request(
                "update",
                Some(id),
                &[
                    ("Scene", "New first"),
                    ("Scene", "Second"),
                    ("Scene", "Third"),
                ],
            )],
        )
        .unwrap();
        assert_eq!(
            rows(&conn),
            vec![
                ("Scene".into(), "New first".into()),
                ("Scene".into(), "Second".into()),
                ("Scene".into(), "Third".into()),
                ("Extras".into(), "Keep".into())
            ]
        );
        assert_eq!(result.checkpoints, 1);
        assert_eq!(
            conn.query_row("SELECT content FROM book_snapshots", [], |r| r
                .get::<_, String>(0))
                .unwrap(),
            "First"
        );
        assert_eq!(
            conn.query_row("SELECT author FROM books", [], |r| r.get::<_, String>(0))
                .unwrap(),
            "Original author"
        );
        assert_eq!(conn.query_row("SELECT layout_json || workflow_json || toc_heading_exclusions FROM book_chapters WHERE id=1", [], |r| r.get::<_, String>(0)).unwrap(), "customready[\"hidden\"]");
        let repeat = import_manuscripts(
            &mut conn,
            vec![request(
                "update",
                Some(id),
                &[
                    ("Scene", "New first"),
                    ("Scene", "Second"),
                    ("Scene", "Third"),
                ],
            )],
        )
        .unwrap();
        assert_eq!(repeat.checkpoints, 0);
        assert_eq!(rows(&conn).len(), 4);
    }

    #[test]
    fn later_failure_rolls_back_created_books_changed_sections_and_checkpoints() {
        let mut conn = database();
        let id = import_manuscripts(
            &mut conn,
            vec![request("create", None, &[("Opening", "Original")])],
        )
        .unwrap()
        .book_ids[0];
        let error = import_manuscripts(
            &mut conn,
            vec![
                request("update", Some(id), &[("Opening", "Changed")]),
                request("create", None, &[("New", "Draft")]),
                request("insert", Some(999), &[("Missing", "Draft")]),
            ],
        );
        assert!(error.is_err());
        assert_eq!(rows(&conn), vec![("Opening".into(), "Original".into())]);
        assert_eq!(
            conn.query_row("SELECT count(*) FROM books", [], |r| r.get::<_, i64>(0))
                .unwrap(),
            1
        );
        assert_eq!(
            conn.query_row("SELECT count(*) FROM book_snapshots", [], |r| r
                .get::<_, i64>(0))
                .unwrap(),
            0
        );
        assert!(import_manuscripts(
            &mut conn,
            vec![
                request("update", Some(id), &[("Opening", "A")]),
                request("update", Some(id), &[("Opening", "B")])
            ]
        )
        .is_err());
    }
}
