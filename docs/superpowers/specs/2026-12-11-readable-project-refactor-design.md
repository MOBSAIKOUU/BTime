# BTime readable project refactor

Date: 2026-12-11 (Asia/Manila)
Status: Proposed design; approach selected, design approval pending

## Intent and agreed direction

Make BTime easier to navigate, understand, debug, and change while preserving
its existing functionality and appearance. Apply the repository's human-code
skill throughout first-party application code, tests, and maintenance tools.

The user selected the incremental modular refactor after reviewing the audit.
Keep browser-native JavaScript modules, static hosting, and the existing engine
dependencies. Establish behavior before extraction and verify each meaningful
step. This is a project-wide effort, delivered as reviewable stages.

## Goals, non-goals, and failure conditions

Goals:

- Give each feature a discoverable home and a clear owner for its mutable state.
- Separate domain calculations, browser integrations, rendering, and coordination
  where those responsibilities have different reasons to change.
- Replace dense statements, misleading names, hidden effects, and redundant
  explanations with direct code and comments about real constraints.
- Keep existing regression coverage useful as the implementation becomes modular.
- Document how startup, storage, timing, workers, and offline releases fit together.

Non-goals:

- A UI redesign, new features, framework migration, TypeScript migration, bundler,
  dependency upgrades, or new application build requirement.
- New scoring rules, inspection rules, storage formats, database migrations,
  history limits, input gestures, or hosting-origin changes.
- Reimplementing upstream puzzle solvers or rewriting generated dependencies.

The refactor fails if it loses saved data, alters a supported interaction or
calculation, changes the existing appearance, blocks the timer with background
work, weakens offline behavior, or merely moves shared complexity into another
large state object or a generic event framework.

## Scope and existing work

In scope: `assets/js/`, authored CSS and HTML, `sw.js`, first-party tests,
`scripts/serve.cjs`, dependency maintenance/publishing scripts, the BTime Java
bridge/table exporter, and associated documentation and configuration where the
refactor actually requires changes. Every first-party area is reviewed; an
already clear, cohesive file does not need artificial edits to count as covered.

Keep upstream Java packages, `assets/vendor/` generated modules and tables,
images, icons, license texts, skill/plugin files, and disposable build output
outside the rewrite. Preserve attribution and engine provenance. Maintenance
scripts may be made clearer without downloading, rebuilding, or republishing
dependencies for a readability-only change.

Pre-existing workspace changes at design time:

- `.gitignore` has an added ignore rule.
- `sw.js` changes cache version `v72` to `v73`.
- `Microsoft/Windows/PowerShell/ModuleAnalysisCache` is deleted.
- `.agents/skills/human-code/` is untracked.

Preserve these changes and do not stage them with refactor documentation.
Implementation changes to `sw.js` must build on the user's current file. Select
one fresh cache version for the completed runtime release; do not overwrite or
mistake the user's version change for a refactor edit. Do not deploy or push as
part of this work.

## Approaches considered

| Approach                     | Benefit                                         | Cost and limitation                                                 |
| ---------------------------- | ----------------------------------------------- | ------------------------------------------------------------------- |
| Formatting and naming only   | Small diffs and low structural risk             | Leaves feature coupling and shared state largely intact             |
| Incremental modular refactor | Clear ownership with checks between extractions | Requires deliberate interfaces and test-harness adaptation          |
| Replacement implementation   | Freedom to rebuild every internal detail        | Harder to distinguish structural improvements from behavioral drift |

Selected: incremental modular refactor. It addresses the concrete maintenance
problems without discarding working behavior or the existing static deployment.

## Behavior contracts

The current implementation and independently checked regression expectations
define compatibility. A surprising existing behavior is not silently corrected
under the label of refactoring. Report demonstrated product defects separately;
obtain a scope decision before changing their behavior.

### Timing and input

- Preserve the `ready`, `holding`, `inspecting`, `readyToSolve`, and `solving`
  transitions, visible labels/classes, and the ordering of recording and redraws.
- Retain 15-second inspection, the current one-second grace before inspection
  DNF, 300 ms optional hold, 100 ms minimum press without the hold setting, and
  existing cooldown/click-suppression thresholds.
- Use high-resolution timestamps for elapsed time. Hidden timing must retain
  inspection feedback and reveal the correct result after stopping.
- Preserve Space press/release, repeated-key handling, any-key stop, touch/pen
  ownership and cancellation, supporting mobile surfaces, blur handling, and the
  current treatment of mouse input. Do not reorder overlapping input guards.
- Preserve shortcut modifiers, editable-field exclusions, modal ownership,
  confirmation targeting, focus restoration, and mobile tap fallback behavior.
- Preserve manual time parsing, rounding, +2/DNF forms, validation, and draft
  actions, including existing compact digit interpretation.

### Solves, storage, and statistics

- Keep all preference and legacy-history localStorage keys, defaults, accepted
  legacy representations, sanitization, and unavailable-storage behavior.
- Keep IndexedDB database `btime-history`, version 2, store/index names, record
  fields, sequencing, migration markers, and transaction boundaries.
- Keep histories and saved scrambles separate per event. `333oh` shares the
  `333` generator/drawing while retaining its own history and queue.
- Keep queued writes in order; preserve retry idempotence, Clear superseding
  pending writes for its event, stale-read rejection, cross-tab notifications,
  and error/retry feedback. Do not claim a queued write is committed.
- Preserve +2 from base time, DNF handling, chronological tie rules, best-result
  selection, average exclusions, copied breakdowns, and displayed rounding.
- Share calculation policy only after checking input differences: the app's
  legacy-value coercion and the store's normalized rows currently differ. Keep
  boundary normalization explicit rather than widening/narrowing valid inputs
  accidentally when deduplicating.
- Keep unbounded persisted archives, 50-row pages, latest-100 current-average
  reads, and indexed best results/totals. A solve append updates one Ao5 window;
  an edit/delete updates only the affected neighboring windows. Preserve the
  basic localStorage fallback's current behavior and reduced scalability.
- Preserve stable history row nodes when a refresh has no visible changes.

### Scrambles and drawings

- Keep event codes, generator validation, displayed/saved scramble semantics,
  shared pending refreshes, and stale-request protection on event changes.
- Retain the active queue of five and inactive warmups of at most one per event,
  active-generation priority, at most two workers, warmed-worker promotion,
  request correlation, timeouts, termination, and error recovery.
- Retain serialized worker work and lazy 4x4 table loading off the main thread.
- Preserve component recreation on event changes, drawing status, and clipboard
  fallback behavior. Keep hashed engine/table references consistent with the
  inventory and maintenance scripts.

### Appearance, hosting, and PWA

- Preserve DOM semantics, IDs used by interactions, accessibility attributes,
  all palettes, theme migrations, responsive breakpoints, long-content behavior,
  safe areas, installed-iOS sizing, and reduced-motion behavior.
- Keep root hosting, the existing origin/canonical URLs, manifest identity,
  security headers, MIME types, and static serving without a build step.
- Preserve complete shell/vendor precaching, failed-install safety, navigation
  fallback, font caching, cache cleanup scope, and cache-bypass rules.
- Keep explicit user acceptance of updates, no forced reload of other tabs,
  one reload for the requesting tab, and the guard against updating during
  inspection/holding/solving or pending history saves.

## Proposed organization

Retain meaningful existing boundaries and URLs. The following homes establish
responsibilities; the builder may combine closely coupled files within a feature
when separating them would add navigation without improving understanding.

```text
assets/js/
  app.js                       startup and cross-feature coordination
  domain/
    events.js                  event labels and generator mapping
    solves.js                  solve normalization and result rules
    time.js                    parsing and time formatting
    statistics.js              shared average calculations
  timer/
    controller.js              timing states, timestamps, holds, recording signal
    input.js                   keyboard/pointer adapters and interaction guards
    view.js                    display and timer control synchronization
    manual-entry.js            draft and submission behavior
  history/
    controller.js              event sessions, write queue, paging, retry
    view.js                    stable rows, pagination and storage feedback
  scrambles/
    controller.js              current scramble, queues and prefetch policy
    drawing.js                 drawing component lifecycle and status
  settings/
    preferences.js             persisted settings and legacy preference handling
    view.js                    settings controls and palette application
  ui/
    dialogs.js                 solve/average details, confirmations and focus
    clipboard.js               explicit copy actions and fallback selection
  history-store.js              existing database API, made easier to read
  tnoodle-client.mjs            existing worker API and worker ownership
  tnoodle-worker.mjs            existing worker entry and engine integration
  pwa.js                       installation/update controller
```

Keep `index.html` and `guide.html` as static documents. Keep
`assets/css/style.css` as the stylesheet entry point and `content.css` for the
guide. First make the existing stylesheet readable in place. Split into ordered
parts only where useful and only with identical rule order, selectors,
specificity, media conditions, and asset URL resolution. Do not group all themes
at one end if that changes the cascade. CSS splitting is not required for its
own sake.

## Ownership, dependencies, and integration

- Domain modules have no DOM, storage, worker, or startup side effects. Export
  only behavior needed by actual consumers.
- Feature controllers own their state and resource lifetimes. Views own their
  DOM references and rendering. Input adapters translate browser events into
  explicit controller operations while retaining guard priority.
- `app.js` wires features through named operations and a small set of direct
  callbacks. Avoid a shared writable application object, circular imports,
  service locator, generic event bus, or framework-shaped class hierarchy.
- Timer completion supplies a solve duration/result and the scramble/event
  context captured at the same point as today. History accepts the record;
  subsequent scramble generation and UI changes preserve current sequencing.
  Event switching remains one explicit coordinated operation.
- History exposes its current snapshot and save availability; timer exposes its
  current phase. A view must not mutate a controller's internal queue or flags.
- Make PWA readiness explicit with injected busy-state queries and a narrowly
  scoped change notification. It must preserve the current predicate and its
  initial state. Existing DOM classes/data attributes remain synchronized as
  visible compatibility surfaces, not a second independent source of truth.
- Initialize the PWA controller exactly once through application startup. If
  its current separate script tag is removed, preserve registration on window
  load and install/update listener timing. Do not await engine/history setup
  before binding controls, install prompts, or service-worker listeners.
- Constructors/imports should not start hidden global work. Startup makes
  subscriptions, storage opening, drawing loading, and scramble restoration
  discoverable. Preserve their effective ordering where observable.

## Verification and delivery stages

1. Repair the already demonstrated quote-sensitive version parsing in both PWA
   test scripts, including update simulation, and establish a reproducible test
   baseline. This is a test-only correction, not a product behavior change.
2. Extract and directly test pure domain rules. Compare old and extracted
   calculations using independently specified cases and boundary inputs before
   removing duplicated policy.
3. Extract settings, drawing/clipboard/dialog responsibilities, then scramble
   coordination. Run the affected interaction and worker checks between changes.
4. Extract history coordination and rendering while keeping the database API and
   schema. Verify migration, failure/retry, event switching and bounded reads.
5. Extract timer/input/manual-entry responsibilities, keeping event-handler order
   and timing behavior. Complete explicit startup and PWA wiring.
6. Review and improve authored CSS/HTML and maintenance/build tools where there
   is a demonstrated comprehension benefit. Keep CSS visual verification separate
   from logic changes so any difference is attributable.
7. Update documentation and the service-worker shell list for every new runtime
   module/style, select the runtime release cache version, and run final parity
   checks. Each intermediate runnable checkpoint must also cache its full graph.

Stages describe dependencies and acceptance boundaries, not a license to stop
after extracting only the easiest files. The subsequent implementation plan
will turn them into reviewable tasks with precise checks.

Required verification:

- Run the documented Node suite and direct module tests for domain contracts.
  Preserve the meaningful existing input/clock cases; adapt their setup to load
  actual modules rather than concatenate files or keep production globals solely
  for test access. Browser/clock substitutes remain at genuine platform edges.
- Run Chromium offline/install/update coverage and the relevant real-browser
  timing, dialogs, clipboard, statistics, event-switching, prefetch, and drawing
  checks. Generate fresh offline scrambles for all supported generator events.
- Run the IndexedDB history oracle with mutation/retry/concurrent-writer cases
  and its 20,000-record archive check. Preserve its current main-thread solve
  dispatch p95 bound of less than 100 ms in the tested environment; record the
  browser/device conditions rather than claiming universal performance.
- Run mobile WebKit interaction/layout/safe-area checks and compare before/after
  screenshots at the existing desktop, portrait, narrow, and landscape sizes.
  Cover every palette through a reproducible visual comparison; investigate
  differences instead of accepting regenerated baselines automatically.
- Verify asset references, worker module paths, shell precaching, and the
  dependency inventory together. Verify offline reload after an update and
  retention of pre-existing solves/preferences, not only a clean installation.
- Inspect final diff and resource ownership. Do not mask failures, weaken
  assertions to accept drift, or claim unexecuted checks passed.

The audit's normal Node command reported 72 passing checks and a PWA test-file
startup failure. Adapting only its quote-sensitive version parser in memory
allowed all seven PWA checks to run and pass. Neither test file was edited.
Playwright was unavailable through local module resolution at audit time; real
browser checks were not run. During implementation, locate an existing supported
installation or provide a reproducible development-only setup. No runtime
dependency is needed. If a required browser cannot be run, report the specific
gap and do not claim complete behavior/visual parity.

## Decisions left to the builder

- Exact internal function names, parameters, and small module combinations within
  the ownership/dependency rules above.
- The smallest practical test loader/setup for real browser modules under Node
  without changing application runtime semantics or adding a bundler.
- Whether ordered CSS extraction improves navigation enough to justify it after
  in-place cleanup and visual baselines.
- How to share repeated browser-test setup while keeping each scenario readable
  and independently runnable; no generic test framework is required.
- Which existing clear files need only review/documentation rather than rewrites.

These are implementation choices, not additional user requirements. Changes to
the agreed behavior, architecture, dependency policy, or first-party scope return
to the user for a scope decision.
