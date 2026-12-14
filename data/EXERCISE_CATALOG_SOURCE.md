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

Images remain external URLs and may be unavailable; they are not copied. On first
data access, the server atomically initializes SQLite with 880 imported entries
and four custom seed exercises. The original program keeps 19 selections, with
15 imported entries and four custom entries. The catalog and plan are stored
independently. Runtime use requires no external API, account, key, or LLM.

## Selected exercises

`initial_plan.json` contains the current 19 selections, targets, Russian metadata,
and exercise IDs. Fifteen selections come from the imported catalog. Four custom
variants have no exact equivalent in the bundled source snapshot:

- `lateral_raise`: no machine lateral raise in this snapshot.
- `glute_drive`: the snapshot's hip thrust and glute bridge use a barbell.
- `chest_supported_row`: the original specifies a seated chest-supported row;
  the lying T-bar variant differs, and the seated leverage row does not explicitly
  specify chest support in its instructions.
- `seated_hammer_curl`: generic hammer curl instructions specify standing, and
  the incline variant changes the bench position.

The current seed is loaded directly. There is no old-to-current ID table, runtime
ID conversion, format migration, or compatibility path for older API/browser data.
Workout submissions must provide the exact exercise IDs and an explicit plan
version. Completed history uses its saved day snapshots; new installations start
at plan version 1. Existing database records are not rewritten during startup.

`workout_plan.json` remains unchanged as an archive and is not used at runtime.
The server was updated to this format on 2026-12-14 after verified backups.
Historical names, plan targets, workout results, dates, and plan version numbers
were compared with the immediate pre-update backup and preserved. One-off
maintenance code is not included in the application or its image.
Old browser drafts and pending workouts must be synchronized with the previous
release before updating. Their old IDs or missing fields are not accepted by the
current API.

To reimport the local snapshot:

```bash
python -m backend.import_catalog --file data/exercise_catalog.json
```

Import is idempotent by stable ID, validates the entire file before writing, and
does not overwrite existing or custom exercises. For a new snapshot, first add
Russian UI names and instructions for new source IDs to `exercise_catalog.ru.json`.
Missing/incomplete translations and duplicate source IDs are rejected. Then run
the import command above. Create individual custom exercises through the UI form.

Existing imported descriptions are not overwritten or backfilled automatically.
New imports include the translated descriptions from the bundled snapshot.

Hevy was considered as an alternative, but its personal API requires Hevy Pro and
an API key ([official documentation](https://help.hevyapp.com/hc/en-us/articles/44834585028375-How-to-Access-and-Use-the-Hevy-API)).
The open snapshot was chosen to keep the catalog independent and local.
