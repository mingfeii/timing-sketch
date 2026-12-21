# TimingSketch — repository instructions

This is a maintained offline timing-diagram editor for FPGA/ASIC/RTL engineers,
not a simulator. Read README.md, DESIGN.md and ROADMAP.md before implementing
substantial changes. Prefer small, testable changes over rewrites.

## Architecture and invariants

- src/core/model.ts owns the versioned project and sparse transitions. Time is
  an integer tick (16 ticks/cycle); sorted transitions begin at zero, coalesce
  identical neighbours, and use half-open ranges [start, end).
- src/core/ports.ts parses a limited subset of ANSI RTL declarations.
- src/editor/history.ts owns immutable project transactions. One drag / command
  produces one undo entry. Preview is derived from the initial snapshot and
  must not be autosaved before commit. Escape/cancel restores the snapshot.
- src/editor/range.ts contains pure single-row/block editing commands. Match
  row types before paste. Clock stays a generated waveform.
- src/interaction/coordinates.ts owns screen/time conversion, snapping and edge
  hit testing. Default snap is 8 ticks (half-cycle). Select (V) must never
  resize an edge; Edge (E) explicitly adjusts boundaries.
- src/renderer/waveform.ts emits SVG primitives and viewport overlays; no editor
  mutations. Avoid per-tick DOM nodes. Keep overlays out of document exports.
- src/components/ contains DOM views/dialogs. Views call editing commands via
  callbacks; no independent persistent copy of project state.
- src/main.ts wires DOM, transient editor state, pointer transactions, commands
  and persistence. It is still larger than ideal: extract cohesive controllers
  when touching complicated interaction logic; do not add pure algorithms here.
- src/persistence/project.ts validates and serializes JSON. Maintain old project
  compatibility; add a version migration and tests before changing schema.
- src/export/svg.ts is the pure document renderer; png.ts rasterizes its exact
  output. Preview and exports read a snapshot, never change the project or undo.
- scripts/standalone.mjs combines modules into one offline HTML file. If adding
  a module or runtime export, update its module registry (dependency order).
  No external fonts, analytics, backend, or network dependencies in the app.
- dist/ is generated and ignored. Edit src/ and rebuild, not dist/.

## Validation before reporting completion

Run from the repository root (Node 24+):

    npm.cmd run typecheck
    npm.cmd test
    npx.cmd playwright test --list

For browser testing, install Playwright Chromium when available:

    npx.cmd playwright install chromium
    npm.cmd run test:e2e

On Windows with installed Edge, the alternate test command is:

    $env:PLAYWRIGHT_CHANNEL="msedge"; npm.cmd run test:e2e

Add pure regression tests in tests/core.test.mjs and browser interaction tests
in tests/e2e/editor.spec.ts when changing behavior. If browser execution is
unavailable, report it honestly; listing tests does not mean they passed.
Verify both dev build and standalone HTML after introducing new dependencies.
Preserve existing uncommitted changes. Do not commit or push without instruction.

## Formatting and scope

Use UTF-8, strict TypeScript, four-space indentation, meaningful names and
readable function boundaries. Comment non-obvious invariants, not every line.
Maintain clear user-facing shortcuts and update README + ROADMAP after changing
interaction. Prioritize quick drafting, undo correctness, compatibility,
and clean document export. No HDL simulation or external services.

Phase 3.1 document preview and export are implemented. Phase 3.2 adds
core/markers.ts, interaction/marker-gesture.ts,
renderer/markers.ts, and components/marker-properties.ts. Project v2
stores persistent annotations independently of signals; v1 migration
and global time editing must remain covered by regression tests.
Keep marker placement and movement in one history transaction; use shared
geometry for editor and document export. Time Break remains a separate task.

Project v3 adds explicit Bus word boundaries and periodic edge-aligned clocks;
old v1/v2 clocks without periodic metadata must keep their original rendering.
core/signal-edits.ts owns whole-row phase shifting and bulk Bus fill. Preserve
word boundaries through all edit commands. Shift+Left/Right shifts full rows,
unmodified Left/Right nudges a selected interval. Mouse guide changes must not
rebuild waveform SVG geometry; retain the frame-coalesced preview path.
