# Trainings

## Project purpose

This workout application is also a learning project for React, TypeScript,
FastAPI, and data persistence. Write code that a developer familiar with the
basics can read, explain, and safely change. Prefer readability over brevity.

## Language and comments

- Use English for documentation, agent instructions, identifiers, filenames,
  configuration descriptions, CLI output, logs, and developer-facing errors.
- Russian is allowed only for application interface content: labels, accessible
  names, user-visible errors, exercise descriptions, and workout data displayed
  in the UI. Tests may contain Russian strings when exercising or asserting
  that interface content. Keep English exercise names as internal search aliases;
  do not display untranslated source instructions.
- Do not add code comments, docstrings, JSDoc, commented-out code, or explanatory
  comments in configuration files. Remove existing comments when updating code.
  Keep executable shebangs; express tooling configuration through configuration
  files rather than comment directives.
- Make the implementation explain itself through meaningful names, explicit types,
  small functions, and clear control flow. Put necessary architectural explanations,
  constraints, usage instructions, and learning material in English Markdown docs.

## Required safeguards

- Keep `data/workout_plan.json` unchanged unless explicitly requested. Do not
  reformat it or translate interface data as part of documentation cleanup.
- Keep provider-specific AI logic in `backend/llm.py`; never put API secrets in
  the frontend. Core workout workflows must work without the external LLM.
- Preserve historical records, immutable plan versions, active workout snapshots,
  and idempotent workout submission.
- Do not expose this MVP publicly without authentication and HTTPS.

## Starting a task

- Read `README.md`, `docs/IMPLEMENTATION_PLAN.md`, any instructions in affected
  directories, and the relevant implementation. Trace the data flow from the
  interface to storage before changing it.
- Check `git status`. Preserve existing user changes and limit edits to the task.
- Use existing commands and dependencies. Add libraries, layers, or tools only
  for a concrete need, and explain that need in documentation or the handoff.
- Establish the cause and expected behavior before fixing a bug. Preserve
  behavior during refactoring unless the task explicitly changes it.

## Readability and learning value

- Prefer straightforward, explicitly structured code. Avoid dense one-liners,
  nested ternaries, and transformation chains that are difficult to follow.
  Split complex expressions into named intermediate steps.
- Name variables, functions, components, and types after their purpose. Avoid
  obscure abbreviations and generic names such as `data`, `temp`, or
  `handleAction` when a specific entity or action can be named.
- Give each function and component one clear responsibility. Extract a function
  when it names a meaningful step or makes its caller easier to read; do not
  split code merely to satisfy an arbitrary line limit.
- Choose the simplest solution for the current requirement. Do not introduce
  factories, registries, base classes, or configuration frameworks for hypothetical
  future extensions.
- Keep repeated domain rules in one place. Do not merge unrelated workflows
  solely because their implementations look similar.
- Name significant constants and make units explicit in names or types.
  Avoid unexplained numeric and string literals that encode workout rules.
- Update the relevant `README.md` section or existing document in `docs/` when
  setup, architecture, API contracts, or behavior changes.

## Responsibilities and types

- Frontend components render the interface and expose user actions; hooks manage
  state and browser/API interactions; `lib/` contains data operations and helpers.
  Pure calculations must not perform hidden requests or storage writes.
- Preserve backend responsibilities: `main.py` handles HTTP routes, `models.py`
  defines models and validation, `store.py` handles persistence, `catalog.py`
  manages the catalog, and `llm.py` integrates AI providers.
- Keep data flow and side effects explicit. Use immutable React state updates
  and accurate effect dependencies; do not suppress hook rules to bypass a problem.
- Describe contracts with TypeScript types, Python annotations, and existing
  validation models. Do not bypass checks with `any`, unjustified assertions,
  `@ts-ignore`, or disabled lint rules. Validate inputs at system boundaries;
  static types do not validate API responses or localStorage content.
- Handle expected failures explicitly. Do not hide errors in empty handlers or
  report failed saves as successful. Application users must understand how to
  retry; technical details must not expose secrets.

## Verification and handoff

- Verify changed behavior, meaningful boundaries, and failure cases. Add a
  regression test when it reliably reproduces a bug. Test observable outcomes
  rather than the internal shape of the implementation.
- Keep tests readable: explicit setup, action, and assertions; descriptive names;
  small fixtures. Use a separate disposable database for workflows that modify
  plans or workouts, never personal history or live server data.
- Follow `.editorconfig`, Prettier, Ruff, and the lint configuration. Use project
  formatters; do not hand-minify source code or format unrelated files or seed data.
  Use `npm run lint:fix` in `frontend` for safe JavaScript/TypeScript fixes.
- Run `make check` from the repository root before delivery. It runs lint and
  formatting checks, `npm run build` in `frontend`,
  `python -m unittest discover -s backend`, deployment-script tests, and frontend
  unit tests through `npm --prefix frontend test`.
  Report any skipped or failing check and its reason.
- Review the final diff for unrelated edits, accidental files, secrets, comments,
  and Russian text outside the permitted interface content.
- Briefly explain what changed, why, which checks passed, and any remaining
  limitations. Explain the main idea behind a nontrivial solution so the user
  can understand the implementation.
