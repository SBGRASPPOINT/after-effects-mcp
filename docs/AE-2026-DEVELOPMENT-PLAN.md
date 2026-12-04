# After Effects MCP: development roadmap

Planning date: 2026-12-03. Status: initial implementation authorized; see progress below.

## Confirmed user scope

- Target workstation: Windows 11, After Effects 26.3.0.
- Primary creative tracks: typography, compositing and native 3D.
- SVG/logo animation is low priority and is not a standalone milestone. Add vector import only when required by one of the primary workflows.
- User authorized implementation after confirming the target and priorities.

### Revised delivery sequence for this workstation

1. **Foundation:** audit capabilities on AE 26.3.0, repair request/result reliability, preserve existing animation, and establish inspection plus frame-preview feedback.
2. **Typography:** font discovery and missing-font diagnostics; editable text and range styling; text animators; variable-font axes where supported; keyframe/easing and expression validation. First acceptance workflow: create an editable animated title, read back its settings, and inspect preview frames.
3. **Compositing:** asset import and relinking, explicit track-matte sources, masks, adjustment layers, effect/property discovery, blend modes, precomps and color-management inspection. First acceptance workflow: combine foreground/background assets with a controlled matte and effects, preserving source media and existing animation, then export review frames. Object Matte/Mask Tracker automation remains a feasibility spike, not a promised capability.
4. **Native 3D:** verify addParametricMesh and mesh-specific properties on the exact 26.3.0 build; renderer selection, mesh creation, transforms, lights, shadows, camera and Advanced 3D depth of field. First acceptance workflow: build an editable mesh scene with lighting and camera animation and inspect rendered frames. Substance assignment/displacement remains gated on API proof.
5. **Polish and release:** Windows live tests across the three workflows, documentation, diagnostics and backward-compatible aliases.

26.5-only guide/input-stage APIs and 27.x/UXP work are deferred; do not require an upgrade for this initial scope. Foundation and preview tasks are prerequisites, not a fourth creative track. This sequence is a recommendation, not a claim that typography is more important to the user than the other two tracks.

## Direction

Build a reliable, capability-aware automation layer for editable After Effects projects. Target AE 2026 (26.x) first; evaluate newer major versions separately. A feature existing in the AE interface does not imply that a supported scripting API exists.

Research indicates that 27.0 was released in November 2026. Do not silently equate “AE 2026” with the latest available major release. Confirm the user's installed version/build and whether beta support is wanted before implementation.

## Repository assessment

Inspected src/index.ts, src/scripts/*.jsx, install-bridge.js, package.json, configuration and README.

Existing capabilities:
- Stdio MCP server; file-based communication with a ScriptUI/ExtendScript bridge.
- Project/composition inspection and composition creation.
- Text, shape, solid, camera creation; layer changes, duplication, deletion and masks.
- Basic transform keyframes, expressions, effects and effect templates.

Important gaps and risks:
- One command file and one result file are shared by all calls. Concurrent requests can overwrite commands, results and status.
- Results are identified by command name rather than unique request ID. Some tools wait a fixed second; others only report queuing.
- File-write exceptions are logged and swallowed, so callers can receive apparent success after failure.
- Generic run-script is labelled read-only but permits mutations.
- README/tool/bridge coverage differs: createNullObject is advertised but no corresponding bridge handler was found; several operations are available only via generic dispatch.
- Standalone JSX files duplicate bridge implementations and already differ in behavior.
- Targeting mixes item indices, layer indices, names and active-composition fallbacks. A typo can target a different active composition.
- Position changes delete existing keyframes without explicit permission.
- Effect-setting failures can be swallowed while the operation reports success.
- JSON parsing falls back to eval; this is not a safe parser for a mailbox another process could modify.
- Panel timers have no retained cancellation handle or lifecycle cleanup. The floating-only warning for AE 2025+ needs verification, not promotion into a compatibility requirement.
- No automated test scripts or CI configuration were found. esbuild bundling is not a TypeScript type check.
- Installer guesses standard locations and uses elevation; configuration contains a machine-specific path. Node 14 documentation needs reconciliation with actual dependencies.

This was a static review. No live AE runtime, compatibility test or build verification was performed.

## Feature opportunities and evidence

| Area | Reported release / evidence | Proposed scope | Gate |
|---|---|---|---|
| Variable-font animation | 26.0; scripting guide lists addVariableFontAxis, propertyParameters and valueText | Discover fonts/axes, validate ranges, expose axis animation and dropdown metadata | Documented API plus live installed-font tests |
| SVG/vector workflows | 26.0 editable SVG import and improved Illustrator gradients; later clipboard improvements | File import, editable vector workflow, gradient controls | Prove import/conversion API path; do not depend on clipboard automation |
| Parametric meshes | UI in 26.0; scripting added later, documented in scripting changelog | Cube, sphere, plane, torus, cone, cylinder; mesh-specific properties and supported bevels | Verify minimum scripting version, renderer and method presence |
| Advanced 3D | 26.x meshes, shadows, materials; 26.3 depth of field | Renderer discovery, lights, cameras, supported depth-of-field properties | Renderer-specific property discovery and runtime tests |
| Substance materials/displacement | 26.x UI features | Investigation of import, assignment and parameter editing | Do not commit to public tools until supported scripting access is demonstrated |
| New effects | 26.0 Unmult, Gate, Compressor, Distortion; 26.3 Curl Noise | Runtime effect catalog, parameter inspection and validated presets | Discover installed match names; never guess identifiers |
| Object Matte / tracking | Object Matte in 26.2, later caching improvements; updated Mask Tracker in 26.3 | API feasibility spike; use existing matte layers in compositing workflows | No promise of automatic selection, propagation or tracking until API access is verified |
| Guides / layer input stage | 26.5 scripting guide updates | Responsive guides, per-guide color/pinning, layer-input source stage | Capability checks; enum constants rather than hard-coded integer values |
| Newer versions | 27.0 release; UXP public beta in 27.1 | Separate compatibility and adapter investigation | Keep beta features outside production support promises |

## Milestones

### M0 — Compatibility and capability inventory (P0)

Deliverables:
- Record app version/build, OS, bridge/server versions, renderer choices and available scripting features.
- Inventory actual MCP tools, dispatch commands and documented behavior; identify aliases and unsupported entries.
- Establish a reproducible smoke-test project and a feature matrix: supported / unavailable / experimental / unverified.
- Confirm installed AE version, Windows/macOS target and support policy for older AE versions.

Exit: every proposed feature has an evidence source, an API verification task and a clear unsupported response.

### M1 — Reliable and safe bridge (P0)

Deliverables:
- Unique request IDs, serialized AE execution and isolated request/result records.
- Atomic mailbox handoff where supported, bounded payloads, session ownership and expiry for unstarted commands.
- Structured statuses: queued, running, succeeded, failed, expired; report an unknown outcome when a running mutation times out. Never blindly retry a timed-out mutation.
- Consistent error envelope and explicit partial-success reporting; propagate I/O failures.
- Safe JSON parsing, restricted mailbox access, read-only mode and destructive-operation policy.
- Explicit animation-preservation behavior; no silent keyframe deletion.
- Undo grouping where valid, without promising transactional rollback. Project-boundary/undo operations need separate handling.
- Timer lifecycle cleanup, heartbeat and useful connection diagnostics.

Exit: concurrent identical commands cannot consume each other's results; stale, malformed, expired and failed requests are covered by tests.

### M2 — Complete core workflow and feedback (P1)

Deliverables:
- Canonical typed tools with consistent naming; retain existing names as compatibility aliases where feasible.
- Stable project-item/layer IDs, validated property paths using match names and explicit handling of ambiguous names.
- Property/effect introspection, installed-effect discovery and expression error reporting.
- Media import/relink, project save controls, parenting/null controllers, modern track-matte source selection and precomposition.
- Keyframe batches, easing/interpolation and non-destructive editing policies.
- Frame export/preview plus render-queue submission/status for visual verification; explicit output paths and overwrite policy.
- Generate command catalog/help from a single definition where practical; consolidate duplicated JSX sources.

Exit: import assets → create composition → animate → inspect preview → save/render works on a disposable project, with errors and partial changes visible.

### M3 — AE 2026 creative toolsets (P1/P2)

Suggested order:
1. Variable fonts and typography: axis discovery, animator creation, keyframes/expressions, reusable title recipe.
2. SVG/vector import and gradients: editable logo animation recipe after API validation.
3. Parametric meshes: creation, inspection, dimensions, supported bevels and animation.
4. Advanced 3D scene setup: renderer, lights, camera and depth of field.
5. Installed new-effect presets and 26.5 guide/input-stage APIs.

Every feature must use runtime capability detection, validate values and return structured unsupported-feature errors on older hosts.

Exit: editable typography, vector-logo and native-3D examples pass read-back checks and human visual review on supported AE builds.

### M4 — Gated experiments (P2, not release commitments)

- Object Matte and Mask Tracker automation: verify public API coverage; otherwise provide a clearly labelled manual handoff.
- Substance material assignment/displacement: document what is scriptable versus UI-only.
- AE 27.x compatibility and newly added effects: separate from the 26.x baseline.
- UXP adapter spike: compare actual beta API coverage with existing ExtendScript capabilities. Do not rewrite the bridge solely because Premiere supports UXP.
- Track Adobe's announced local MCP work; evaluate interoperability when documentation/access exists, not as an assumed integration today.

## Architecture principles for the later design phase

- Keep stdio as the initial client transport; transport modernization must follow client/SDK compatibility tests, not an unvalidated dependency bump.
- Separate MCP tool definitions, command validation, bridge transport, AE handlers and recipes.
- Keep AE-host code compatible with the actual ExtendScript runtime; modern Node syntax must not leak into JSX.
- Prefer public scripting APIs and runtime property inspection over UI clicks or undocumented menu IDs.
- Treat scripts, expressions, preset loading and file writes as distinct risk surfaces. No arbitrary-script expansion by default.
- Do not add a separate LLM backend merely to expose AE tools: the MCP client already supplies orchestration.
- Add HTTP only if a concrete remote/multi-client requirement justifies its authentication and network-security work.

## Validation plan

- Unit tests: schemas, IDs, correlation, serialization, expiry, timeouts, parsing, path policies and errors.
- Mock bridge integration: overlap, same-name requests, partial writes, restart, missing panel and failure propagation.
- CI: install/build, explicit typecheck, tests and artifact-content checks.
- Live AE matrix: Windows/macOS as agreed, supported 26.x builds and optional 27.x/beta lane.
- Disposable-project tests: ID stability after reordering, duplicate names, locked layers, existing keyframes, missing fonts/effects/assets, non-English UI and Unicode paths.
- Visual review: frame outputs, renderer differences, color management and repeatability. Mock tests alone cannot certify AE behavior.

## Decisions requested before implementation

1. Exact installed AE version/build and operating system?
2. Keep support for older AE, or prioritize a 26.x baseline?
3. First creative priority: typography, SVG/logo motion, native 3D, or compositing?
4. Must everything be unattended, or are explicit manual handoffs acceptable for UI-only features?
5. Is a licensed AE workstation available for live testing?

Recommendation: approve M0–M1 as the first development scope, then one complete creative workflow. Set estimates only after API spikes and the live-test environment are established.

## Research references

These sources informed planning, not proof that this repository supports the features. Release pages change over time; recheck them before implementation.

- Adobe, What's new (updated November 10, 2026): https://helpx.adobe.com/after-effects/desktop/what-s-new/whats-new.html
- Adobe, January 20, 2026 release overview (covers both Premiere and AE; do not conflate their features): https://blog.adobe.com/en/publish/2026/01/20/new-ai-powered-video-editing-tools-premiere-major-motion-design-upgrades-after-effects
- Community-maintained AE scripting changelog: https://ae-scripting.docsforadobe.dev/introduction/changelog/
- Scripting guide 26.5 update PR: https://github.com/docsforadobe/after-effects-scripting-guide/pull/63
- Adobe community, parametric mesh scripting beta announcement: https://community.adobe.com/announcements-532/new-in-beta-parametric-mesh-scripting-apis-1559505
- Adobe community, 26.3 release announcement: https://community.adobe.com/announcements-527/after-effects-26-3-is-here-1628208
- Adobe developer blog, UXP public beta: https://blog.developer.adobe.com/en/publish/2026/11/uxp-plugin-support-comes-to-after-effects-public-beta-now-open
- Secondary report, Adobe local MCP preview: https://www.awn.com/news/adobe-brings-ai-agents-after-effects-premiere-adobe-max-2026


## Implementation progress

Initial slice implemented: per-request mailbox/correlation and expiry, strict JSON
parser, read-only server policy, animation-preserving position/static edits,
workflow tools for typography/compositing/native 3D, PNG review export,
installer improvements, build assembly, type checking and automated tests.

Validation: build and typecheck pass; nine server, parser, mock workflow, mailbox
and MCP smoke tests pass. No live AE workstation was available, so Windows/AE
26.3 API and visual acceptance remain unverified. CI is configured, not yet run
on GitHub. The broader milestones are not complete: heartbeat/retention,
advanced easing/range styling, relinking, saving/render queue, material APIs and
Object Matte automation remain future work. Installation currently assumes the
Node home Documents directory matches AE Folder.myDocuments; redirected Windows
Documents folders require validation before use.

### M2 implementation update

Implemented on `arena/5f3ba188-after-effects-mcp` from main:
- Canonical stable-ID project inspection, media relink, save-as and precomposition.
- Bezier/asymmetric interpolation, temporal easing and preflight of ease dimensions.
- Strict match-name/index property resolution and leaf keyframe/expression readback.
- Render-template discovery, guarded single-file movie submission, status and explicit rendering.
- Workflow help generated from tool registrations; new core handlers isolated in one bundled JSX source.
- Regression and MCP catalog/schema tests under Node 24; no live AE rendering available here.

M2's live exit criterion remains pending workstation testing. Legacy aliases remain
untouched; removing all historical standalone/bridge duplication is deferred to
avoid changing legacy execution semantics during this workflow expansion. Render
sequences and progress/cancellation are also out of scope for this first M2 pass.
