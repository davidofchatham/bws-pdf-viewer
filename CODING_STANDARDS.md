# Coding standards

Read before writing code and again at review time by the standards reviewer, on top of `CLAUDE.md`, `docs/architecture.md`, and `GLOSSARY.md`. It is an index, not a second rulebook: a rule with an owner is listed here as the consequence a reviewer checks, with a pointer to the owner, and the rule's own text stays there. Written out in full are the code-comment rule and the judgment checks that no harness can run.

## Text style

Owned outside this repo by the maintainer and copied here verbatim, so edit no line of the list. Check each against the diff.

- Prose in a changed file is one paragraph per line, as are GitHub issue and PR bodies and comments. Table rows and list items keep one line each, and code blocks stay as written. Commit messages, code comments, and docblocks stay wrapped, in the file's existing style or else the language's usual one.
- All prose (docs, comments, commit messages), and every new or renamed identifier, uses American English.
- A list of three or more uses the Oxford comma, in "and" and "or" lists alike.
- New or changed user-facing prose (README, docs, admin help text, and CHANGELOG copy) does not use the em dash as sentence punctuation. Code comments, commit bodies, and PR bodies are exempt.
- "&" appears only in Title Case or ALL CAPS text; sentence case writes "and".
- These rules apply to text being written or edited anyway; untouched lines are not rewritten for style unless asked.

`readme.txt` is user-facing prose too.

## Rules owned elsewhere

Check each against the diff. The owner decides what the rule says.

| What the reviewer checks | Owner |
|---|---|
| `npm run lint` passes with no errors. CI runs it on every push to `master`, every pull request, and at release, and no gate checks PHP. `npm run verify` passes too; CI runs it on pushes to `master` and pull requests. A failing gate is a blocker, and the gates' own checks are not restated here. | `eslint.config.js` |
| The committed-content guards pass. | `scripts/check-private-citations.sh`, `scripts/check-tracked-pii.sh` |
| Every behavioral invariant (`V<n>`) still holds. | `docs/architecture.md` § Invariants |
| No own control where the library or PDF.js already provides it. | `CLAUDE.md` § Working rules; V9 |
| A shortcode att change follows the three-tier precedence and the sweep-and-changelog steps; a new att is threaded through all five layers. | V5, V8; `CLAUDE.md` § Adding a new shortcode parameter |
| Every cited id carries its marker: `V<n>`, `FW-n`, `#n`, or `<feature-slug>/NN`. A bare integer is a defect. | `docs/agents/issue-tracker.md` § IDs never appear bare; `docs/architecture.md` § Invariants for `V<n>` |
| A committed file never cites a `.scratch/` or `.claude/` path; `docs/future-work.md` is the one exemption. | `docs/agents/issue-tracker.md` § Committed files never cite a private path; `scripts/check-private-citations.sh` |
| `CHANGELOG.md` `[Unreleased]` holds only what differs from the last release. | `CLAUDE.md` § Working rules |
| New code says `@since Unreleased`. | `CLAUDE.md` § Working rules |
| A durable fact is written in its owner file only; other files point to it. | `CLAUDE.md` § Doc discipline |
| A new term, or a renamed one, matches the glossary. | `GLOSSARY.md` |
| A new runtime file or folder is added everywhere the release ZIP is built and checked. | `docs/releasing.md` |

## Code comments

**A comment states the CURRENT rule and its reason, once, as short as it stays true.** Keep every invariant, every "never X, because Y" guard, and anything a doc points at (a "see `fn()`'s PHPDoc" citation makes that docblock load-bearing). Cut what only explains how the code got here: what it replaced, what a draft did, which release fixed what. `git log -S` finds that. The test: would the sentence be true had the instance never happened? Cite `FW-n` or `#n` only where it points to live work or a decision, never as provenance. An id may close a `@since` line, or label a test that guards against a regression, as a lookup key after one clause of what changed; the story behind it stays in the commit and the CHANGELOG. One reason gets stated once; other sites point to it.

**A comment that states a rule another site owns may MOVE to the owner** (an invariant migrates to PHPDoc on the enforcing class, or to a named `docs/architecture.md` anchor), leaving a pointer. Relocation, never duplication. Trim only a comment the diff already touches; whole-file passes only when asked.

## Judgment checks no harness runs

### A change to a shared helper is checked at every function that uses it

Follow a changed helper, constant, or config key into each function that reads it, not only the call site the issue names. A caller the change reaches by a path the issue never mentions is where the regression shows up. Grep for `createBookWrapper`, the shared toolbar, and the `$default_options` keys.

### A change to how a viewer option is read is checked on every route it arrives by

Name each route the option takes to the changed code and check them all: the shortcode att, the saved admin option, the `data-config` attribute read in JS, and `reinitViewer` on resize and on fullscreen change. The usual miss is a value that is right on first render and lost when the viewer is rebuilt.

### A claim about runtime behavior rests on a measurement or an assertion

Each sentence the diff adds about what the code does at runtime (in the CHANGELOG, a doc, a PHPDoc, or a test) traces to a run in the change's own record or to a harness assertion. A consequence that only follows from reading the code is flagged: say it was not measured, measure it, or drop it. A `test/harness-*.html` pass shows nothing about the PHP side, since the harness runs without WordPress.

### A hand-vendored library lives in `libs/`

A library dropped in by hand, such as Plugin Update Checker, goes in `libs/<lib>/`, never the root `vendor/`, which means Composer-managed.

### A data migration gates on the data, never on the version

The plugin has no upgrade path: it has no activation hook, because `shortcode_handler()` merges new default keys at render time (V25), WordPress would not run one on a plugin update anyway, and the plugin stores no version, so code that moves or renames a saved key must run on a normal load and gate on finding the old shape. Reason about an install upgrading from a released version.

## Judgment checks owned elsewhere

Each is one line here. The owner holds the rule.

- Viewer controls and behavior meet WCAG 2.2 AA. Owner: `docs/architecture.md` § Goal, V10, V27.

## Do not flag

A reviewer has flagged each of these wrongly. A new entry needs the same history, one line, and its owner.

- None yet.
