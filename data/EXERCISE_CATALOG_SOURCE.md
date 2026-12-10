# Exercise catalog

- Source: [Free Exercise DB](https://github.com/yuhonas/free-exercise-db).
- Data: https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json
- Retrieved: 2026-12-09 from `main`, with 880 unique exercises. The upstream commit
  was not pinned; the repository includes a reproducible snapshot.
- Source license: [Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE.md),
  copied to `EXERCISE_CATALOG_LICENSE.txt`.
- SHA-256 of the included `exercise_catalog.json`:
  `213242e1b38e1f4519e1b65824c8af1a188e19693477fdfced65e063c4fb1069`.

The snapshot was retrieved through web access. JSON was reformatted and line breaks
inside instructions were normalized to spaces. Original English names, instructions,
categories, and image paths are preserved. Russian UI names for all 880 exercises
are stored in `exercise_catalog.ru.json`, keyed by the original `id`. Muscles and
equipment are localized during import. The English name is retained in `nameEn`
for search only.

The translation file also contains Russian UI translations of all 3,748 nonempty
source instruction steps in `technique`. Step order is preserved; two empty source
entries were omitted from numbering. Google Translate produced the translations,
followed by sports terminology corrections; a professional trainer has not reviewed
them. Five source exercises have no instructions: dumbbell iron cross, one-arm
kettlebell swing, barbell push press, side plank, and side jackknife. They use a
localized UI message explaining that the source has no technique description.

The original 19 exercises retain their existing Russian UI instructions. Images
remain external URLs and may be unavailable; they are not copied. Imported catalog
entries are not automatically selected as the workout program.

On first data access, the server atomically initializes SQLite with 880 imported
entries and the original 19. Original exercises have separate stable IDs; similar
variants are deliberately not merged to preserve history. The catalog and plan
are stored independently. Runtime use requires no external API, account, key, or LLM.

To reimport the local snapshot:

```bash
python -m backend.import_catalog --file data/exercise_catalog.json
```

Import is idempotent by stable ID, validates the entire file before writing, and
does not overwrite existing or custom exercises. For a new snapshot, first add
Russian UI names and instructions for new source IDs to `exercise_catalog.ru.json`.
Missing/incomplete translations and duplicate source IDs are rejected. Then run
the import command above. Create individual custom exercises through the UI form.

For an existing database, the next server data access fills empty imported technique
descriptions once. Nonempty descriptions, custom exercises, plan versions, and
workout history remain unchanged. The English snapshot and `workout_plan.json`
are not modified; the application needs no translation service at runtime.

Hevy was considered as an alternative, but its personal API requires Hevy Pro and
an API key ([official documentation](https://help.hevyapp.com/hc/en-us/articles/44834585028375-How-to-Access-and-Use-the-Hevy-API)).
The open snapshot was chosen to keep the catalog independent and local.
