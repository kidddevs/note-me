#!/usr/bin/env python3
"""Seed fictional screenshot content into the isolated NoteMe Gallery profile."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timedelta
from pathlib import Path


PROFILE = "com.dakid.noteme.gallery"
DATABASE = Path.home() / "Library/Application Support" / PROFILE / "noteme.db"

CATEGORIES = [
    ("Everyday access", "#a56b3e", "Compass"),
    ("Work & study", "#527b70", "BriefcaseBusiness"),
    ("Community", "#627da0", "UsersRound"),
    ("Creative practice", "#8871a5", "Palette"),
    ("Reflection & boundaries", "#9c684f", "NotebookPen"),
]

TAGS = [
    ("sensory", "#a56b3e"),
    ("planning", "#527b70"),
    ("communication", "#627da0"),
    ("work", "#8871a5"),
    ("access", "#9c684f"),
    ("creative", "#8a7851"),
]

# These are fictional first-person writing prompts, not accounts from real people.
NOTES = [
    (
        "A Saturday with room to reset",
        "Every errand takes less out of me when I can see the shape of the day. Today I have left a quiet hour between the market and meeting Jules.\n\n## Before I go\n- [ ] Charge my headphones\n- [ ] Pick up tea and rice\n- [ ] Leave the afternoon open\n\nA plan is useful when it can bend without disappearing.",
        0, [0, 1], True, True, False, False,
    ),
    (
        "My notes for the eastbound bus",
        "The second stop is usually calmer than the first. I can stand near the rear door, keep the window in view, and listen to the same album until the library comes into sight.\n\nA route that I know well makes a new destination feel possible.",
        0, [0, 4], False, False, False, False,
    ),
    (
        "Meetings work better with an agenda",
        "A short agenda lets me prepare the right context before the call. I send three points ahead of time and ask that changes to the plan be named out loud.\n\nThat small amount of structure leaves more attention for the actual conversation.",
        1, [1, 2, 3], True, False, False, False,
    ),
    (
        "An afternoon cataloguing tide pools",
        "I keep coming back to the tiny details: the blue edge of a limpet, a line of bubbles caught in the rock, the exact hour the water turns. This notebook is part observation log and part love letter to the coast.\n\nNext time: bring the small ruler and the waterproof pencil.",
        3, [0, 5], False, True, False, False,
    ),
    (
        "A clearer group-chat plan",
        "I like knowing whether a message needs an answer, whether a plan is settled, and who is bringing what. I am trying a simple convention with my friends: a date is tentative until someone writes “confirmed.”\n\nLess guessing means I can show up with more of myself.",
        2, [1, 2], False, False, False, False,
    ),
    (
        "Finding language for a late diagnosis",
        "I am rereading old memories with a new vocabulary. The diagnosis did not create those memories; it gave me another way to understand what I had been working around.\n\nI can take my time deciding which parts I want to share, and with whom.",
        4, [2, 4], False, False, False, False,
    ),
    (
        "A low-input grocery list",
        "A small list helps on a day when the shop feels loud. I use the same route through the aisles and leave the optional choices for another visit.\n\n- Oats\n- Tomatoes\n- Bread\n- The green tea I already know I like",
        0, [0, 1], False, False, False, False,
    ),
    (
        "Access notes for the community garden",
        "The garden has a quiet bench near the west gate and a step-free path to the raised beds. I want to ask whether we can post the event schedule in advance, including the expected group size and the tools we will use.\n\nClear details help more neighbours decide how they would like to join.",
        2, [2, 4], False, False, False, False,
    ),
    (
        "Parallel focus at the studio",
        "Working beside another person, each of us on our own task, gives the afternoon a gentle rhythm. We check in once at the start and once before leaving. The rest of the time can stay quiet.\n\nIt is a practical arrangement that works for us; other people may prefer something different.",
        1, [1, 3], False, False, False, False,
    ),
    (
        "A boundary I can say in one sentence",
        "I am practising: “I can talk about this tomorrow, after I have had some time to think.”\n\nIt is warm, direct, and gives me a real next step. I do not need to write a full explanation before I am allowed to pause.",
        4, [2], False, False, False, False,
    ),
    (
        "The playlist for a crowded room",
        "These songs are familiar enough to make the room easier to move through. I keep the volume low so I can still hear someone speaking to me. If I need a break, the courtyard is two doors down.\n\nA playlist is one option in my access kit, not a rule for anyone else.",
        0, [0, 5], False, False, False, False,
    ),
    (
        "Drafting without a straight line",
        "The essay keeps arriving as fragments: a sentence about the kitchen light, a list of sounds from the walk home, a paragraph about my aunt's recipe cards. I am collecting them first and looking for the order later.\n\nA draft can be a place to gather before it becomes a path.",
        3, [5], False, False, False, False,
    ),
    (
        "When a plan changes, tell me what stays",
        "A changed plan is easier to meet when I know what is still happening. Is the place the same? Who will be there? Do we have a new time?\n\nI am learning to ask for those concrete details instead of trying to infer them from a short message.",
        4, [1, 2], False, False, False, False,
    ),
    (
        "A café I can return to",
        "There is a table facing the window, a menu I can read before I arrive, and enough space between the chairs to leave without asking anyone to move. The staff do not rush me through the order.\n\nI like having a familiar place that still feels like part of the city.",
        2, [0, 4], False, False, False, False,
    ),
    (
        "Design notes for a softer event",
        "For the next reading: publish the schedule, mark the quieter room, keep the lights steady, and let people leave and return without drawing attention. Invite questions by email as well as in the room.\n\nAccess details belong in the invitation, where people can use them to make a choice.",
        2, [2, 4, 5], False, False, False, False,
    ),
    (
        "Rest belongs in the project plan",
        "I moved the review date by a day and added a break after the workshop. The project is still moving; the plan now has room for the person doing it.\n\nThis note is ready for the end-of-month review.",
        1, [1, 3], False, False, False, False,
    ),
    (
        "Questions before my workplace check-in",
        "I want to bring a short list so I can stay with the conversation:\n\n- Which parts of the schedule can be shared in writing?\n- Can I receive an agenda before recurring meetings?\n- Who should I contact if the plan changes?\n\nThese are my questions for this conversation, not a script that fits every workplace.",
        1, [2, 3], False, False, False, False,
    ),
]

BOOKS = [
    {
        "title": "The Tideland Atlas",
        "subtitle": "A novel about maps, memory, and return",
        "author": "Mara Keene",
        "genre": "Literary fiction",
        "trim": "6x9",
        "goal": 80000,
        "color": "#315a55",
        "toc": "Contents",
        "sections": [
            ("title_page", "The Tideland Atlas", "A novel\n\nby Mara Keene"),
            ("copyright", "Copyright", "Copyright © 2026 Mara Keene\n\nFirst edition."),
            ("dedication", "Dedication", "For everyone who kept a light on."),
            ("contents_page", "Contents", ""),
            ("prologue", "Low-water mark", "## The first survey\n\nAt dawn, the map held a coastline that no longer existed. Ivo folded it along the old crease and carried it down to the harbour."),
            ("part", "Part One · The return", "The ferry came in under a sky the colour of a pewter bowl."),
            ("chapter", "The north stair", "## A house above the quay\n\nThe north stair still smelled of salt and cedar. Ivo counted each landing, listening for the familiar knock of loose glass in the upper window."),
            ("chapter", "A name for the inlet", "The inlet had three names, depending on who was telling the story. Ivo wrote each one in the margin."),
            ("epilogue", "After the survey", "By spring, the new map had room for the water as it was, and for the places people remembered."),
            ("acknowledgements", "Acknowledgements", "With thanks to the readers who helped this book find its shore."),
            ("about_author", "About the author", "Mara Keene writes about place, memory, and the maps people carry."),
        ],
    },
    {
        "title": "A Room for Different Minds",
        "subtitle": "Practical notes on access and shared work",
        "author": "Riley Okafor",
        "genre": "Nonfiction",
        "trim": "6x9",
        "goal": 60000,
        "color": "#6a7560",
        "toc": "Contents",
        "sections": [
            ("title_page", "A Room for Different Minds", "A book about access\n\nby Riley Okafor"),
            ("copyright", "Copyright", "Copyright © 2026 Riley Okafor"),
            ("contents_page", "Contents", ""),
            ("preface", "A note on use", "These pages gather questions and working examples. They are invitations to ask people what helps them, not a universal checklist."),
            ("introduction", "Start with the person", "## A better first question\n\nInstead of guessing what someone needs, make space for them to describe the conditions in which they can take part."),
            ("chapter", "Share the shape of the day", "## Information before the meeting\n\nA schedule, agenda, and clear note about changes can make participation easier to plan."),
            ("chapter", "Make more than one way in", "Written questions, a quiet room, a remote option, and time to respond later are different routes into the same work."),
            ("appendix", "Conversation prompts", "Ask what is working, what is getting in the way, and what the person would like to try next."),
            ("bibliography", "Further reading", "Add sources and community-led resources relevant to your context."),
            ("acknowledgements", "Acknowledgements", "Thank you to the colleagues and community reviewers who shaped these examples."),
        ],
    },
    {
        "title": "Common Frequencies · Issue 04",
        "subtitle": "Notes on access, sound, and public life",
        "author": "Common Frequencies editors",
        "genre": "Magazine",
        "trim": "8.5x11",
        "goal": 18000,
        "color": "#8a5b43",
        "toc": "In this issue",
        "sections": [
            ("cover", "Common Frequencies", "Issue 04 · Winter 2026"),
            ("masthead", "Masthead", "Independent writing on culture and access.\n\nEditor: Jules Bennett"),
            ("editorial", "A note from the editors", "This issue asks what it takes to make a shared room welcoming without asking everyone to experience it in the same way."),
            ("contents_page", "In this issue", ""),
            ("feature", "The room between songs", "## Listening together\n\nA conversation with sound artists about volume, choice, and the small signs that let a guest step away."),
            ("profile", "A library after hours", "The late opening began as an experiment and became a regular gathering."),
            ("interview", "Five questions for Sam Imani", "Sam describes building a community listening archive one donated recording at a time."),
            ("department", "Public-space field notes", "A short column on benches, signs, entrances, and the value of knowing what to expect."),
            ("colophon", "Colophon", "Designed and edited by the Common Frequencies team."),
        ],
    },
    {
        "title": "Light Between Errands",
        "subtitle": "Photographs from familiar routes",
        "author": "Noah Adebayo",
        "genre": "Photo book",
        "trim": "9x12",
        "goal": 9000,
        "color": "#60786b",
        "toc": "Photographs",
        "sections": [
            ("title_page", "Light Between Errands", "Photographs by Noah Adebayo"),
            ("contents_page", "Photographs", ""),
            ("photo_essay", "The morning route", "The shuttered bakery, the bus shelter, and the rectangle of sun that reaches the crossing at 8:12."),
            ("photo_essay", "Garden gate", "A small sequence from the community garden after rain. Add image plates and captions during layout."),
            ("interlude", "A pause on the way home", "The same streets hold different light on the return journey."),
            ("acknowledgements", "Acknowledgements", "For the neighbours who let me borrow their view."),
            ("colophon", "Colophon", "Printed with care on an uncoated stock."),
        ],
    },
    {
        "title": "Good Food, Gentle Days",
        "subtitle": "Flexible recipes for a shared table",
        "author": "Tomi Ellis",
        "genre": "Cookbook",
        "trim": "8x10",
        "goal": 12000,
        "color": "#a04f3f",
        "toc": "Recipes",
        "sections": [
            ("title_page", "Good Food, Gentle Days", "Recipes and notes by Tomi Ellis"),
            ("dedication", "Dedication", "For everyone who makes room at the table."),
            ("contents_page", "Recipes", ""),
            ("recipe", "Rice with greens and lime", "**Serves 3–4**\n\n## Ingredients\n- 2 cups rice\n- A bunch of greens\n- 1 lime\n- Oil and salt\n\n## Method\n1. Cook the rice in the way that works for you.\n2. Warm the greens with a little oil and salt.\n3. Finish with lime and serve in separate bowls if that is easier for your table."),
            ("recipe", "A tray of roasted peaches", "Halve ripe peaches, add a little honey if you like, and roast until soft. Serve warm or chill for later."),
            ("interlude", "Kitchen notes", "Recipes are invitations. Adjust the textures, tools, order, and portions to suit the people who will eat."),
            ("index", "Ingredient index", "Add ingredient references after the recipe order is settled."),
            ("acknowledgements", "Acknowledgements", "With thanks to every friend who tested a recipe and told me what to change."),
            ("colophon", "Colophon", "Made for a table with space for everyone."),
        ],
    },
]


def main() -> None:
    expected = Path.home() / "Library/Application Support" / PROFILE / "noteme.db"
    if DATABASE != expected or not DATABASE.is_file():
        raise SystemExit(f"Gallery database not found at the isolated path: {DATABASE}")

    connection = sqlite3.connect(DATABASE)
    connection.execute("PRAGMA foreign_keys = ON")
    for table in ("notes", "books", "categories", "tags", "book_chapters"):
        count = connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
        if count:
            connection.close()
            raise SystemExit(f"Refusing to seed a non-empty gallery table: {table} ({count})")

    now = datetime.now().replace(microsecond=0)
    stamp = lambda days: (now - timedelta(days=days)).isoformat(sep=" ")
    with connection:
        category_ids: dict[str, int] = {}
        for name, color, icon in CATEGORIES:
            cursor = connection.execute(
                "INSERT INTO categories(name,color,icon,sort_order,created_at) VALUES(?,?,?,?,?)",
                (name, color, icon, len(category_ids), stamp(120)),
            )
            category_ids[name] = cursor.lastrowid

        tag_ids: dict[str, int] = {}
        for name, color in TAGS:
            cursor = connection.execute("INSERT INTO tags(name,color) VALUES(?,?)", (name, color))
            tag_ids[name] = cursor.lastrowid

        for index, (title, content, category, note_tags, pinned, favorite, archived, trashed) in enumerate(NOTES):
            created = stamp(16 - index % 14)
            updated = stamp(index % 5)
            cursor = connection.execute(
                """INSERT INTO notes(title,content,category_id,pinned,favorite,archived,trashed,trashed_at,created_at,updated_at)
                   VALUES(?,?,?,?,?,?,?,?,?,?)""",
                (title, content, category_ids[CATEGORIES[category][0]], pinned, favorite, archived, trashed,
                 updated if trashed else None, created, updated),
            )
            note_id = cursor.lastrowid
            for tag_index in note_tags:
                connection.execute("INSERT INTO note_tags(note_id,tag_id) VALUES(?,?)", (note_id, tag_ids[TAGS[tag_index][0]]))

        book_ids: list[tuple[int, list[int]]] = []
        for index, book in enumerate(BOOKS):
            cursor = connection.execute(
                """INSERT INTO books(title,subtitle,author,description,genre,status,trim_size,font_family,font_size,line_height,paragraph_spacing,margin,word_goal,cover_color,toc_enabled,toc_title,toc_depth,layout_json,created_at,updated_at)
                   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (book["title"], book["subtitle"], book["author"],
                 f"A fictional sample {book['genre'].lower()} manuscript created for the v0.2.3 screenshot gallery.",
                 book["genre"], "draft" if index != 2 else "revising", book["trim"], "serif", 11.5, 1.45, 0.25, 0.75,
                 book["goal"], book["color"], 1, book["toc"], 3, "{}", stamp(10 - index), stamp(index)),
            )
            book_id = cursor.lastrowid
            chapter_ids: list[int] = []
            for position, (kind, title, content) in enumerate(book["sections"]):
                chapter = connection.execute(
                    """INSERT INTO book_chapters(book_id,chapter_kind,title,content,position,toc_include,toc_heading_exclusions,layout_json,workflow_json,created_at,updated_at)
                       VALUES(?,?,?,?,?,1,'[]','{}','{}',?,?)""",
                    (book_id, kind, title, content, position, stamp(8 - position), stamp(0)),
                )
                chapter_ids.append(chapter.lastrowid)
            book_ids.append((book_id, chapter_ids))

        settings = {
            "app.welcomeSeenVersion": "0.2.3",
            "app.releaseNotesSeenVersion": "0.2.3",
            "books.selectedBookId": str(book_ids[0][0]),
            f"books.activeChapterId.{book_ids[0][0]}": str(book_ids[0][1][4]),
            "ui.workspace": "notes",
            "ui.theme": "dark",
            "ui.sidebarCollapsed": "0",
            "ui.booksSidebarCollapsed": "0",
        }
        connection.executemany(
            "INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            settings.items(),
        )

    print(f"Seeded {len(NOTES)} fictional notes across {len(CATEGORIES)} categories and {len(TAGS)} tags.")
    print(f"Seeded {len(BOOKS)} sample manuscripts with {sum(len(book['sections']) for book in BOOKS)} sections.")
    print(f"Isolated profile: {PROFILE}")
    connection.close()


if __name__ == "__main__":
    main()
