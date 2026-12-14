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

## Original exercise transition

The one-time `catalog-original-transition-v1` migration replaces reviewed
duplicates by source ID, using the existing imported catalog metadata. It creates
a new active plan version without changing the seed file, earlier versions,
completed workout payloads, or saved day snapshots. Day names, IDs, order,
schedule, plan metadata, exercise order, sets, repetition ranges, per-side flags,
rest ranges, and target weights are preserved. An already-selected imported
equivalent also receives its historical IDs. Completed workouts and unfinished
drafts continue to use their original plan version and exercise IDs, including
legacy queues without a version.

| Original ID | Imported source ID |
| --- | --- |
| `chest_press` | `Leverage_Chest_Press` |
| `incline_chest_press` | `Leverage_Incline_Chest_Press` |
| `pec_deck` | `Butterfly` |
| `shoulder_press` | `Leverage_Shoulder_Press` |
| `rope_pushdown` | `Triceps_Pushdown_-_Rope_Attachment` |
| `lying_triceps_extension` | `Lying_Dumbbell_Tricep_Extension` |
| `neutral_lat_pulldown` | `V-Bar_Pulldown` |
| `straight_arm_pulldown` | `Straight-Arm_Pulldown` |
| `reverse_pec_deck` | `Reverse_Machine_Flyes` |
| `preacher_curl` | `Machine_Preacher_Curls` |
| `leg_press` | `Leg_Press` |
| `seated_leg_curl` | `Seated_Leg_Curl` |
| `leg_extension` | `Leg_Extensions` |
| `seated_calf_raise` | `Seated_Calf_Raise` |
| `pallof_press` | `Pallof_Press` |

Four entries retain their IDs and descriptions, with `source` changed to `custom`:

- `lateral_raise`: no machine lateral raise in this snapshot.
- `glute_drive`: the snapshot's hip thrust and glute bridge use a barbell.
- `chest_supported_row`: the original specifies a seated chest-supported row;
  the lying T-bar variant is not an exact match, and the seated leverage row does
  not explicitly specify chest support in its instructions.
- `seated_hammer_curl`: the generic hammer curl instructions specify standing;
  the incline variant changes the bench position.

Replaced catalog entries are deleted. Their old IDs are retained in the imported
entry's server-managed `previousExerciseIds`, and their names remain searchable.
New workout defaults search both IDs in history order, preserving prior weights
without rewriting history. Reimporting does not remove this association, and
subsequent plan edits or exercise selection retain it. Existing unrelated custom
exercises are untouched. A missing target or a day containing both an original
and its imported replacement causes the complete transaction to roll back;
the plan must be reviewed before retrying instead of merging or dropping sets.

Before any initialization writes to an existing unmigrated database, the server
creates `backups/catalog-transition-<UTC timestamp>.sqlite3` beside the database
using SQLite's backup API. It holds `BEGIN IMMEDIATE` and reads through a separate
connection so the backup contains the committed state immediately before the
transition. `PRAGMA integrity_check` must pass before initialization continues.
Backup errors prevent database changes. Successful migration is marked in
`metadata`; later requests create neither extra plan versions nor extra backups.
An empty new database has no preexisting records to back up.

To recover, stop every application process using the database, retain a copy of
the current database, and restore the verified backup through SQLite's backup
API into a separate database path. Check its integrity and compare its plan and
workout counts before replacing the application's database while it is stopped.
For application rollback, restore the previous application image together with
the backup; starting the new code against an old backup runs this transition
again. Backups share the data volume, so keep an additional copy outside it.

`exercise_catalog.ru.json` translates the imported source snapshot and remains
required. `workout_plan.json` remains the immutable source for historical version 1.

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
