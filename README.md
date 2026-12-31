# OneLine

**A distributed table for Obsidian.** Each row is a plain `#tag` line in a normal
note, with fields separated by `|`. An `oneline` query block only contains a
query such as `#trip`; it gathers matching lines across your vault and renders
them as a filterable Markdown table. Add new rows with triggers like `;trip`.
Different query blocks can turn the same notes into different tables.

**One line. One record.**

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md)

[![GitHub release](https://img.shields.io/github/v/release/phangky/obsidian-oneline?style=flat-square)](https://github.com/phangky/obsidian-oneline/releases)
[![License](https://img.shields.io/github/license/phangky/obsidian-oneline?style=flat-square)](LICENSE)
[![Obsidian](https://img.shields.io/badge/Obsidian-1.8.7%2B-7C3AED?style=flat-square)](https://obsidian.md)

![OneLine distributed table](assets/screenshots/distributed-diagram.png)

## How a distributed table works

OneLine does not move rows into a central note or a database. Each row stays in
the note where you write it.

Each row below is a plain `#tag` line; the tag selects its table profile and `|`
separates its fields. The `#food` table header shown below is a profile
definition, not a data row.

For example, these three notes contain both trip and food rows:

**`Trips/Hong Kong Trip.md`**

```markdown
#trip | 🌍Hong Kong | 📅2025-11-18 | 💰1200 | ⭐⭐⭐⭐
#food | 🥟Dim sum | 📍Hong Kong | 💰60 | ⭐⭐⭐⭐
```

**`Trips/Las Vegas Trip.md`**

```markdown
#trip | 🌍Las Vegas | 📅2026-01-20 | 💰4800 | ⭐⭐⭐
#food | 🍤Shrimp cocktail | 📍Las Vegas | 💰150 | ⭐⭐⭐
```

**`Daily/2026-12-01.md`**

```markdown
#trip | 🌍Kuching | 📅2026-12-01 | 💰80 | ⭐⭐⭐⭐⭐
#trip | 🌍Serian | 📅2026-12-01 | 💰35 | ⭐⭐⭐⭐
#food | 🍜Kolo mee | 📍Kuching | 💰8 | ⭐⭐⭐⭐⭐
#food | 🍲Pansoh | 📍Serian | 💰12 | ⭐⭐⭐⭐
```

The `#food` rows use a second profile:

```text
#food | 🍜Dish | 📍Place | 💰Price(RM):right | ⭐Rating
```

A note can contain one row or many, and it can mix tags. A query only selects the
rows that match it. Put only a `#trip` query in a dashboard note:

**`Travel Dashboard.md`**

````markdown
```oneline
#trip
```
````

OneLine gathers matching `#trip` rows from all notes and renders one table. The
`#food` rows are not shown by this query. By default, the Source column shows
where each row came from; select it to jump back to the original line. Editing a
source note updates the table.

![Trip table](assets/screenshots/distributed-table.png)

No frontmatter to maintain, no fields to fill in for every note, and no database.
The line stays readable as plain text, and the same lines become a table when you
need one.

| Approach | Writing | Browsing |
|---|---|---|
| Frontmatter / properties | Fill in fields per note | Needs extra tooling |
| Tags only | Fast | Search results, no table |
| OneLine | One plain-text line | Table from a query block |

### One set of notes, multiple dashboards

The same source notes can feed more than one dashboard. Keep the Travel Dashboard
with `#trip`; create a second dashboard for food with:

**`Food Dashboard.md`**

````markdown
```oneline
#food
```
````

![Multiple dashboards](assets/screenshots/distributed-dashboards.png)

The Food Dashboard shows the `#food` rows from the same notes:

![Food table](assets/screenshots/distributed-food-table.png)

Rows are written once in their source notes. Each dashboard is just a query: a
`#trip` row appears in the Travel Dashboard, and a `#food` row appears in the Food
Dashboard. Editing a row in a note updates every dashboard that queries it.

## Features

- Write records as plain text. No frontmatter, properties, or database required.
- Treat your vault as one distributed table: rows stay in their notes, and query
  blocks assemble the view.
- Use any kind of record: trips, reading, workouts, and more.
- Collect record lines from any Markdown file in your vault.
- Define a table header per tag with emoji icons and as many custom columns as you need.
- Export and import all settings and tag profiles as a JSON backup.
- Insert new records with editor triggers such as `;trip`.
- Filter with a small, Obsidian-like query syntax.
- Hide selected columns per query with `hide-column`.
- Group rows with `group-by`, using a configurable placeholder for repeated group values.
- Sum numeric columns with `:sum` and show a total row on the last page.
- Search the current table without changing the query result.
- Split long queries across multiple lines with the same AND/OR rules.
- Suggest column names with `@` while writing a query.
- Align columns with `:left`, `:center`, or `:right`.
- Hide the source column, place it first or last, and show titles or a link icon.
- See where every row comes from and click to jump to the source line.
- Render cell contents as Markdown, so `[[wikilinks]]` work.
- Paginate large tables.
- Follow Obsidian's language setting (English, Simplified Chinese, Traditional Chinese).
- Works offline. No network requests, no telemetry.

## Installation

### Community plugins

1. Open **Settings → Community plugins**.
2. Select **Browse**, search for **OneLine**, then install and enable it.

You can also view the listing at
[community.obsidian.md/plugins/oneline](https://community.obsidian.md/plugins/oneline).

### BRAT (beta)

1. Install and enable [BRAT](https://github.com/TfTHacker/obsidian42-brat).
2. Run **BRAT: Add a beta plugin for testing**.
3. Enter `phangky/obsidian-oneline`.
4. Enable **OneLine** in **Settings → Community plugins**.

### Manual

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest release.
2. Put them in `<Vault>/.obsidian/plugins/oneline/`.
3. Reload Obsidian.
4. Enable **OneLine** in **Settings → Community plugins**.

## Quick start

### 1. Create a tag profile

Open **Settings → OneLine → Tag profiles** and add a profile:

- **Tag**: `trip`
- **Table header**: `🌍Destination | 📅Date | 💰Cost(RM):right | ⭐Rating`
- **Trigger**: `trip`
- **Insert template**: `🌍${cursor} | 📅 | 💰 | ⭐`

The tag is added automatically to the table header and insert template; enter only
the fields after `#tag |`.

The first emoji in each header field becomes the column icon. The remaining text
is the column name, which is also the query key (`destination:"Hong Kong"`).

Fresh installations include an example `#expenses` profile with trigger `;exp`.
Type `;exp` in a note to try it; the profile can be edited or deleted like any
other profile.

To try the `#food` rows used below, add a second profile:

- **Tag**: `food`
- **Table header**: `🍜Dish | 📍Place | 💰Price(RM):right | ⭐Rating`
- **Trigger**: `food`
- **Insert template**: `🍜${cursor} | 📍 | 💰 | ⭐`

### 2. Add records to different notes

Use the trigger in any note by typing `;trip` followed by a space or Enter:

```
;trip
```

OneLine replaces the token with the insert template and puts the cursor where
`${cursor}` was:

```
#trip | 🌍 | 📅 | 💰 | ⭐
```

Or write record lines directly. The same tag can appear in any note, a note can
contain several rows, and a note can mix tags. These notes also include `#food`
rows from the secondary food profile described above:

**`Trips/Hong Kong Trip.md`**

```markdown
#trip | 🌍Hong Kong | 📅2025-11-18 | 💰1200 | ⭐⭐⭐⭐
#food | 🥟Dim sum | 📍Hong Kong | 💰60 | ⭐⭐⭐⭐
```

**`Trips/Las Vegas Trip.md`**

```markdown
#trip | 🌍Las Vegas | 📅2026-01-20 | 💰4800 | ⭐⭐⭐
#food | 🍤Shrimp cocktail | 📍Las Vegas | 💰150 | ⭐⭐⭐
```

**`Daily/2026-12-01.md`**

```markdown
#trip | 🌍Kuching | 📅2026-12-01 | 💰80 | ⭐⭐⭐⭐⭐
#trip | 🌍Serian | 📅2026-12-01 | 💰35 | ⭐⭐⭐⭐
#food | 🍜Kolo mee | 📍Kuching | 💰8 | ⭐⭐⭐⭐⭐
#food | 🍲Pansoh | 📍Serian | 💰12 | ⭐⭐⭐⭐
```

The backticks above are only for display. Put these lines directly in the notes;
OneLine skips record lines inside code fences.

### 3. Display records as a table

Add a separate `oneline` code block to a dashboard note; keep the record lines
outside it:

**`Travel Dashboard.md`**

````
```oneline
#trip
```
````

By default, the Source column shows the note titles (`Hong Kong Trip`,
`Las Vegas Trip`, `2026-12-01`), so you can see that one table is assembled from
multiple notes. The `#food` rows are ignored by this `#trip` query; they appear
when a dashboard queries `#food` instead.

## Data line format

```
#tag | field 1 | field 2 | ...
```

- The line must start with a configured tag (after optional list/quote prefixes
  such as `- `, `> `, or `1. `).
- Fields are separated by `|` or the full-width `｜`.
- Field separators inside `[[wikilinks|aliases]]`, escaped `\|`, inline code, and
  double quotes are ignored.
- Tags are case-insensitive and matched exactly (sub-tags are not expanded).
- Lines inside fenced code blocks, inline code, YAML frontmatter, `%% comments %%`,
  and `<!-- HTML comments -->` are skipped.
- Missing fields are padded with empty cells; extra fields are ignored and
  reported as a warning.
- Everything is plain text. Currency, ratings, and multi-value fields are not
  parsed or normalized.

## Table headers

Each tag profile has a table header. The walkthrough uses `#trip` and a secondary
`#food` profile; other profiles can use any tag and any columns. For example:

```
#trip | 🌍Destination | 📅Date | 💰Cost(RM):right | ⭐Rating
#food | 🍜Dish | 📍Place | 💰Price(RM):right | ⭐Rating
#reading | 📚Title | ✍️Author | ⭐Rating | 📝Notes
#haircut | ✂️Style | 📍Barber | 💰Price(RM):right | 📅Date
#workout | 🏋️Exercise | 🔁Sets | ⏱Duration | 📅Date
```

Every profile requires all four fields: **tag**, **table header**, **trigger**,
and **insert template**. Missing any field shows an error and the profile is not
used for tables or triggers. Triggers are limited to **20 characters**.

Columns are fully customizable: choose any column names and any number of
columns. There is no fixed column limit; wide tables scroll horizontally.

In the profile editor, enter only the fields after the tag; OneLine adds `#tag |`
when saving. Use **Choose columns...** under the table header to add common or
remove existing columns, and **Add column** inside the picker to enter a custom
column; manual columns are shown and can be unchecked to remove them. Column
names can be edited directly in the picker, and each selected column has controls
for `:left` / `:center` / `:right` alignment and `:sum`.

Rules:

- The first segment is the tag.
- Every following segment is a column.
- The first emoji is the icon; the rest is the column name.
- Column names cannot contain spaces, `:` / `：`, `|` / `｜`, and must be unique
  within a tag. Use `Cost(RM)`, not `Cost (RM)`; keep the unit in the header
  without a space.
- Reserved names: `per-page`, `sort`, `limit`, `hide-column`, `group-by`, `source`.
- Invalid headers are reported in settings and skipped.

Supported table-header modifiers:

| Modifier | Effect | Example |
| --- | --- | --- |
| `:left` | Left-align the column | `Dish:left` |
| `:center` | Center-align the column | `Place:center` |
| `:right` | Right-align the column | `Price:right` |
| `:sum` | Sum strict numeric values in the column and show a total row | `Price:right:sum` |

Modifiers are removed from the displayed name and query key. `:sum` combines
with alignment in either order; `:right:sum` is recommended. See
[Sum columns](#sum-columns) for the summation rules.

### Sum columns

Add `:sum` to one or more numeric columns to append a total row:

```
#trip | 🌍Destination | 📅Date | 💰Cost(RM):right:sum | ⭐Rating
```

All sums share one total row. Its label is localized (`Total`, `总数`, `總數`).
Set **Settings → OneLine → Table display → Total row style** to Normal or
Bold.

- Only strict integers and decimals are summed. A configured column icon is
  removed before parsing, but `RM1200`, `$1200`, `B1200`, and `1,200` are not
  recognized as numbers.
- Totals follow the maximum number of decimal places found in the summed
  values: `188` → `188`, `188.0` → `188.0`, and `1.2 + 2.30` → `3.50`.
- Empty cells are skipped. Other non-numeric cells are excluded from the sum and
  reported with a warning.
- Sums use the current query and table-search results, not just the current page.
- The total row is shown only on the last page; without pagination it appears at
  the bottom of the table.
- A `:sum` column hidden by `hide-column` is not included. If every sum column is
  hidden, no total row is shown.
- With `group-by`, the total is an overall total, not a per-group subtotal.
- The `group-by` column cannot also be summed. Its `:sum` is ignored with a
  warning, while other `:sum` columns still work.
- The total label is placed in the first visible column, including the Source
  column when it is first. If that column is a `:sum` column, the cell shows
  `Total: value`.
- The total row is a normal Markdown table row; it uses no HTML
  `colspan`/`rowspan` and no custom CSS.

## Triggers

A trigger inserts a record template while you type. It lives in the same tag
profile as the table header.

- **Prefix**: one global symbol, default `;`. Change it to `:` in settings if
  you prefer. Letters, numbers, whitespace, and reserved Markdown characters are
  not allowed.
- **Trigger**: the keyword after the prefix. `trip` gives you `;trip`.
- **Insert template**: the fields to insert after the tag. Use `${cursor}` to
  choose where the cursor lands. Without it, the cursor goes to the end. The tag
  is added automatically.

Behavior:

- Type `;trip` and then a delimiter such as a space, Enter, or `|`. The token is
  replaced; the delimiter is kept.
- Typing the prefix and part of a trigger, such as `;t`, shows a suggestion with a
  preview. Press Enter or Tab to insert it immediately.
- The prefix must be at the start of a line or after whitespace. `abc;trip` does
  not expand.
- Triggers are case-insensitive.
- Triggers work in the editor; they do not run in reading view.
- Triggers do not fire inside code blocks, inline code, YAML frontmatter,
  `%% comments %%`, or `<!-- HTML comments -->`.
- Turn off **Auto-expand** to use only the **Expand trigger**
  command.
- `Ctrl+Z` undoes the insertion in one step.

Use **Generate from header** in the profile editor to create a matching insert
template, with `${cursor}` in the first field.

## Query syntax

Put a query in a `oneline` code block:

````
```oneline
#tag [conditions...] [hide-column:Column1,Column2] [group-by:Column] [per-page:N]
```
````

All non-empty lines are joined with spaces as one query; blank lines are
ignored. The first token must be the tag. A second `#tag` is an error.

The examples below use the `trip` profile from Quick start. The same syntax
applies to the `food` profile.

### Query directives

| Directive | Purpose | Example |
|---|---|---|
| `per-page:N` | Rows per page | `per-page:20` |
| `hide-column:Column1,Column2` | Hide data columns | `hide-column:Cost(RM),Rating` |
| `group-by:Column` / `group-by:source` | Group rows by one column or the source note | `group-by:Date`, `group-by:source` |

### Conditions

| Form | Meaning |
|---|---|
| `#trip` | All records with the tag |
| `Kuching` | Any data column contains `Kuching` |
| `destination:"Hong Kong"` | The `Destination` column contains `Hong Kong` |
| `date:2025-11-18` | The `Date` column contains `2025-11-18` |
| `destination:"Hong Kong" date:2025-11-18` | Different columns: AND |
| `destination:"Hong Kong" destination:"Las Vegas"` | Same column: OR |
| `destination:"Hong Kong" -destination:"Las Vegas"` | `-` excludes |
| `destination:[[Hong Kong]]` | Spaces inside `[[wikilinks]]` are kept |

Quote values containing spaces, such as `destination:"Hong Kong"`. Matching is
case-insensitive substring matching. Bare words search every data column but not
the tag or the header.

### Hide columns

Use `hide-column` to hide one or more data columns in this table. Hidden columns
still participate in filtering.

````
```oneline
#trip hide-column:Cost(RM),Rating
```
````

You can also repeat the directive:

````
```oneline
#trip hide-column:Cost(RM) hide-column:Rating
```
````

- Column names are case-insensitive.
- Separate multiple columns with a comma or full-width comma.
- Quote a single column name containing a comma: `hide-column:"Price,People"`.
- Unknown, empty, or negated values produce a warning and are ignored.
- The Source column is controlled by **Settings → OneLine → Source → Position**,
  not by `hide-column`.
- Type `@` after `hide-column:` or after a comma to pick column names from
  suggestions. Selecting a column inserts only its name, without a colon.

### Group rows

Use `group-by` to group rows by one data column or by the built-in source note:

````
```oneline
#trip group-by:Date
#trip group-by:source
```
````

The first row of each group shows the group value; subsequent rows in the same
group show the repeated-group placeholder (`.` by default). The table remains a
normal Markdown table with ordinary cells.

- Groups appear in the order their values first appear; rows inside a group keep
  their original order. Grouping reorders rows to bring equal values together; it
  is not a sort.
- Only one `group-by` column is allowed; repeats produce a warning.
- The `group-by` column cannot be hidden. A conflicting `hide-column` is ignored
  for that column with a warning.
- The `group-by` column cannot also be summed. Grouping takes precedence: its
  `:sum` is ignored with a warning, while other `:sum` columns still work.
- Empty group values show `(No group)` by default; customize the text inside the
  parentheses in **Settings → OneLine → Grouping**.
- Customize the repeated-group text in the same settings group.
- When pagination starts in the middle of a group, the first row on the new page
  shows the group value instead of the repeated placeholder.
- Use `group-by:source` to group by the source note. The keyword is always
  `source`, even in non-English interfaces. Groups use the full source path, the
  first row shows the note title, and the Source column is shown automatically
  when it is hidden. If the Source label is set to icon, source grouping still
  shows the note title on the first row. Notes with the same title in different
  folders remain separate groups.
- `source` is a reserved column name (case-insensitive). A profile with a data
  column named Source must rename that column.
- Type `@` after `group-by:` to pick a column name from suggestions; the Source
  note is offered as a localized option and inserts `source`.

While grouping is active, the result count shows `group-by:Column` or
`group-by:source`.

Grouping changes only the rendered table: equal values are placed next to each
other, and repeated group cells show the placeholder text. It does not add HTML
`colspan`/`rowspan`, inject CSS, or run extra scripts. Source records are not
modified; the table remains a normal Markdown table. Row order changes so equal
group values are adjacent.

![Rows grouped by date](assets/screenshots/group-by-date.png)

### Column suggestions

On the first query line, or any later condition line, type `@` to list the
columns for that tag. Type `@destination` to filter the list. Select with Enter
or Tab to insert `destination:`. Use `-@` to insert a negated condition such as
`-destination:`. The `@` prefix only works inside an `oneline` code block and is
not part of the query syntax.

### Examples

````
```oneline
#trip
```
````

````
```oneline
#trip
destination:"Hong Kong"
date:2025-11-18
per-page:20
```
````

````
```oneline
#trip destination:"Hong Kong"
```
````

````
```oneline
#trip destination:"Hong Kong" -destination:"Las Vegas"
```
````

## Settings

Settings are grouped into **Tag profiles**, **Backup & restore**, **Table display**, **Grouping (group-by)**, **Source**, **Triggers**, and **Scanning**.

| Setting | Default | Description |
|---|---|---|
| Tag profiles | empty | Manage tags, table headers, triggers, and insert templates |
| Backup & restore | — | Export all settings and profiles as JSON, or import a backup with Merge profiles or Replace all |
| Table title | Chips | Choose Off, Chips, Inline, or Two lines |
| Table header style | Follow theme | Follow theme, Segmented, Minimal, or Plain |
| Source: Position | First | Hidden, First, or Last |
| Source: Header | Auto (`🔗 Source`) | Custom header text; leave empty to follow the interface language |
| Source: Label | Note title | Note title or Link icon |
| Source: Title display | Truncate | Truncate long titles, Wrap, or show the Full title |
| Hide column icons in cells | off | Remove repeated column icons from cells; header icons stay |
| Grouping: Empty group text | Auto (`No group`) | Used by `group-by` when the group value is empty; text is wrapped in parentheses. Leave empty to follow the interface language |
| Grouping: Repeated group text | `.` | Used by `group-by` for rows after the first row in the same group |
| Total row style | Bold | Normal or Bold for the `:sum` total row |
| Rows per page | 20 | Choose 10, 20, 30, 50, 100, or 200; `per-page:N` can override |
| Prefix | `;` | One global symbol; change to `:` if you prefer |
| Auto-expand | on | Replace a trigger when you type a delimiter |
| Scan scope | Entire vault | Entire vault, only selected folders, or all except selected |
| Rebuild index | — | Re-scan the vault manually |

Changing tags or table headers rebuilds the index. Trigger-only changes update the
editor triggers without re-scanning the vault.

Folders are chosen with a searchable picker; subfolders are included. If you choose
**Only these folders** and the list is empty, nothing is scanned until you add one.

### Backup & restore

- **Export settings** downloads a JSON backup containing all OneLine settings and
  tag profiles. It does not include notes or records.
- **Import settings** validates the backup and shows a preview before applying it.
- **Merge profiles** (default) keeps current global settings, adds missing
  profiles, and keeps existing profiles with the same tag.
- **Replace all** restores the entire backup and replaces current settings and
  profiles.

## How the index works

- The plugin builds a local index after Obsidian finishes loading.
- It pre-filters files using Obsidian's metadata cache, then reads only the
  matching notes.
- File changes are debounced before the index is updated.
- Open tables are re-rendered automatically.
- Records are ordered by file path, then by line number.

## Privacy

OneLine runs entirely on your device.

- No network requests.
- No telemetry.
- No vault contents are read outside your vault or sent anywhere.

## Compatibility

- Obsidian 1.8.7 or later.
- Desktop and mobile (`isDesktopOnly: false`).

## Languages

The interface follows Obsidian's language setting. English, Simplified Chinese, and Traditional Chinese are supported; other languages fall back to English.

## Limitations

- No sorting, `sort:`, `limit:`, or click-to-sort.
- No currency, rating, multi-value, or date parsing.
- No CSV export or in-table editing.
- One table per code block.
- One trigger per tag (no aliases).
- Source lines stay visible in notes.

## Troubleshooting

**My table is empty.**

- Is the tag configured in **Tag profiles**?
- Does the record line start with `#tag` (after list/quote prefixes)?
- Does the line contain `|` or `｜`?
- Is the line inside a code block, frontmatter, or a comment? Those are skipped.

**Columns are shifted.**

- Check the number of fields in the record. Missing fields are padded, extra
  fields are ignored. The table shows a warning with the file and line.

**A search returns unexpected rows.**

- Matching is case-insensitive substring matching. `destination:Hong` also
  matches `Hong Kong`. Add more specific conditions to narrow the result.

**My trigger does not expand.**

- Is the prefix at the start of a line or after a space?
- Are you inside a code block, inline code, frontmatter, or a comment?
- Did you type a delimiter such as a space, Enter, or `|` after the trigger?
- Is **Auto-expand** turned off? Run **Expand trigger** instead.
- Does the tag profile have both a trigger and an insert template?

**I changed settings but the table did not update.**

- Wait a moment for the debounce, then reopen the note. You can also press
  **Rebuild index**.

## Project status

OneLine is a personal project shared in case it is useful to others. Issues
are welcome; pull requests are reviewed on a best-effort basis, with no promised
timeline or feature roadmap.

This project was built with AI assistance. Released behavior is covered by
automated tests and manual testing.

## Contributing

Issues and pull requests are welcome. PRs are reviewed on a best-effort basis;
there is no promised timeline or feature roadmap. Please read
[CONTRIBUTING.md](CONTRIBUTING.md) first.

## Development

Requirements: Node.js 22.12 or later.

```bash
npm install
npm run dev      # watch mode
npm run build    # production build
npm run lint
npm test
```

To try your local build:

1. Copy `main.js`, `manifest.json`, and `styles.css` into
   `<Vault>/.obsidian/plugins/oneline/`.
2. Reload Obsidian and enable **OneLine**.

See [CONTRIBUTING.md](CONTRIBUTING.md) for details.

## Release process

1. Update `manifest.json` and `package.json` versions.
2. Update `versions.json` with the new plugin version and minimum app version.
3. Commit, then tag with the exact version (no `v` prefix):

   ```bash
   git tag 0.4.0
   git push origin 0.4.0
   ```

4. The release workflow builds the plugin and creates a draft GitHub release with
   `main.js`, `manifest.json`, and `styles.css`.
5. Publish the draft release.

## License

[MIT](LICENSE)

## Acknowledgements

The project started from the official
[Obsidian sample plugin](https://github.com/obsidianmd/obsidian-sample-plugin).
