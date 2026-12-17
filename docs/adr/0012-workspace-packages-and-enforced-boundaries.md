# ADR-0012: Four workspace parts with machine-enforced import boundaries

**Date**: 2026-12-17
**Status**: proposed (OpenSpec change `architettura-dell-app`)
**Deciders**: coordinator (architecture review)

## Context

One package holds everything: `src/lib` has 292 top-level entries and 149k lines; the new UI imports the classic UI
230 times; `firebase/*` is imported by 21 files in four folders; `packages/folio-core` is a facade built from `src/`.
The only layer check is a hand-written test that does not cover `src/domains`, `src/ui` or `src/platform`.
Evidence: `openspec/changes/architettura-dell-app/research/architecture-review.md` §1.

## Decision

- A pnpm workspace with four parts: `rules-data/` (data only, ADR-0011), `packages/engine` (the real source of
  `@d20-folio/core`, depends only on Zod), the app in `src/` (`app/`, `ui/`, `domains/`, `sync/`, `io/`, `types/`),
  and `functions/` (a separate npm package, no gameplay).
- Dependency direction: `app → ui → domains → sync → io`; `domains` and `sync` may import `engine`; `engine` imports
  no `io`, `sync`, React, Firebase or i18n; only `io/` imports `firebase/*`.
- Enforced by eslint-plugin-boundaries (per-import errors in the editor) and dependency-cruiser in CI (whole graph:
  direction, cycles, orphans; it also generates the dependency diagram). Existing violations start as a baseline that
  may only shrink. The hand-written direction guard and `check-core-boundary.ts` retire once covered.

## Alternatives Considered

### Alternative 1: Nx or Turborepo

- **Pros**: task caching, project graph, module-boundary lint rule.
- **Cons**: a build system to learn and maintain for four parts; CI time is runner queueing, not build time.
- **Why not**: the gain does not pay for the tool.

### Alternative 2: Move the app to `apps/web`

- **Pros**: the conventional monorepo shape.
- **Cons**: touches every path, alias and config for a cosmetic gain.
- **Why not**: no boundary is gained that the linter does not already give.

### Alternative 3: One package per domain

- **Pros**: hard boundaries through `package.json`.
- **Cons**: many manifests and build configs.
- **Why not**: the boundaries plugin gives the same guarantee with one config.

## Consequences

### Positive

- An agent sees a forbidden import at once; the engine can be published or moved to a worker without untangling.

### Negative

- A baseline of existing violations to work down; two tools to configure.

### Risks

- The baseline becomes permanent → it may only shrink (ratchet), and each moving task names the entries it removes.
