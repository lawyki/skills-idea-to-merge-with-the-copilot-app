# 🗺️ Mona's Bookmark Manager App — Roadmap

What comes after v1: the features we want next and the bugs and risks we're tracking.

| Area | Item | Type | Priority |
| --- | --- | --- | --- |
| Features | Search & filter bookmarks | 🚀 | High |
| Features | Import / export bookmarks as JSON | 🚀 | High |
| Features | Edit a saved bookmark | 🚀 | Medium |
| Features | Tags or folders | 🚀 | Low |
| Bugs & risks | Bookmarks lost when localStorage is cleared | 🐞 | High |
| Bugs & risks | Two open tabs overwrite each other's bookmarks | 🐞 | Medium |
| Bugs & risks | Slug collisions when importing from another device | 🐞 | Medium |

## 🚀 Planned features

- 🔎 Search & filter bookmarks by URL or slug — priority: high
- 🔁 Import / export bookmarks as a JSON file — priority: high
- ✏️ Edit a saved bookmark's URL while keeping its slug — priority: medium
- 🗂️ Tags or folders for grouping bookmarks — priority: low

## 🐞 Known bugs & risks

- 💾 Bookmarks lost when localStorage is cleared — priority: high
- 🪟 Two open tabs overwrite each other's bookmarks (no `storage` event sync) — priority: medium
- 🧩 Slug collisions when importing bookmarks from another device — priority: medium

## ✅ Shipped in v1

- 🔖 Save a URL with a generated `mona-` short slug, persisted in `localStorage`
- 🛡️ URL normalisation, empty and invalid input rejected, corrupted storage recovered safely
