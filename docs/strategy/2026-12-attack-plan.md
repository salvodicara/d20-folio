# Plan of attack — 2026-12

This is how the [reset plan](2026-12-10-reset-plan.md) and the
[requirements](2026-12-requirements.md) get done: in which order, by whom, and how we know each
step is finished.

The coordinator keeps this file current. When a phase closes, its line gets a date.

## Tracks

| Track               | Owner session | What it delivers                                                                                                                                                                |
| ------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Experience**      | Style         | A new information architecture and visual system, designed from the requirements, built with `impeccable`, and rolled out on every screen through one token and component layer |
| **Play automation** | Product goal  | The play moments working for a player alone, a table helper and a DM, together with the personal playbook and the table gaps in the data                                        |
| **Engine and data** | Architecture  | ADR-0010 M1 and M2 finished (every Grant kind through the compiler, the legacy kernel deleted), one condition language, and a clean catalogue with one schema each              |
| **Code and CI**     | Architecture  | Small modules, a quality ratchet in CI, PR checks under 10 minutes, archify diagrams, and short current docs in both repos                                                      |

## Phases

Each phase ships. The live app keeps working throughout, and only the owner switches the new UI
on.

1. **Foundations (now).**
   - CI is lean: one required "CI gate", five jobs, the docs-only fast path, and Verify only
     where e2e matters.
   - The quality ratchet is on.
   - The docs are cleaned up.
   - The engine lane lands step 4 and hands over.
   - #1628 lands: player damage auto-applied to monster HP.
   - The playbook receives the real situations.

   _Done when:_ PR wall time is under 10 minutes on normal traffic, and the old Engine, Rules and
   UI sessions are archived.

2. **Direction.**
   - The Style session shows 3 directions that differ in information architecture, each on the
     same tasks: "my number", a beginner's first combat turn with the playbook, the "what do I
     roll?" box, and the roster, on phone and desktop.
   - The owner picks one.

   _Done when:_ the owner has picked, and the chosen system is written down as tokens,
   components and an information-architecture sketch.

3. **Rebuild the experience.**
   - The new shell and play screen come first: the sheet and the turn, for a player alone.
   - Then creation, both "Ready in a minute" and the full builder.
   - Then the table helper and the shared fight, including monster stat blocks.
   - Then the campaign and the automatic record with the fight summary.
   - Every screen is built in the chosen system, with explanations on request.
   - Behaviour work from the Product-goal track plugs into these screens as it lands.

   _Done when:_ every requirement task works on the new UI for a player alone, a helper and a
   DM, as checked in a real browser by the Product-goal track.

4. **Switch.**
   - The owner plays a session on the new UI.
   - Live-data checks pass.
   - Owner-gated: the deploy with the new UI on.
   - The classic UI is deleted afterwards. This is the single largest cleanup the audit found.
5. **Polish and the name.**
   - The art pass with GPT image generation, in the chosen art style.
   - The rename decision: the name research is done, and a manual trademark check comes before
     any change.
   - Public-launch readiness: the runtime pack switch and the licensing checks from the product
     brief.

## Rules of the road

- **Stored ids and the stored shape** change only through the coordinator and the
  `live-data-migration` ladder.
- **Any engine change that can move a derived value** gets a live digest before it merges.
- **New screens** wait for the chosen direction. Behaviour work uses only shared components until
  then.
- **Every session** keeps at most 2 PRs in CI and extends existing tests before it adds new files.
