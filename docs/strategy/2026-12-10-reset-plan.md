# Reset plan — 2026-12-10

The owner approved this plan on 2026-12-10. It is the starting point for every session from today
onward. Where it disagrees with an older document, this plan wins, and the older document gets
fixed.

## Why

Folio has strong foundations:

- The rules engine models D&D 2024 well.
- The rules are catalogued as data, split between the public SRD and the private pack.
- Live characters are safe.

Two things went wrong:

- **The app looks bad.** The owner's verdict is "visivamente è brutta". The style followed the
  Baldur's Gate 3 look too closely, and each screen was styled on its own, never as a whole.
- **The work became hard to follow.** There are more than 1,600 PRs and too many steering
  documents. A plan made in small pieces drifted.

The fix is one clear plan, executed in parallel by three dedicated sessions under one
coordinator.

## Owner decisions (2026-12-10)

1. **The visual style is redone from scratch, led by research.** It is not led by earlier taste
   notes. The goal is a modern 2026 web app that looks and feels premium on phone and desktop,
   with one coherent system across every screen. These Golden Rules lines no longer bind the
   style: Gusto #1 (the BG3 model for combat), #10 (BG3 or Tactical Codex) and #17 (C · BG3
   craft). The style session proposes 3 directions on real screens, and the owner picks one.
2. **Art comes from the image generator. Icons come from a professional library.** Monsters,
   weapons, items, portraits and spell art are generated with GPT image generation, in one
   consistent art style. Icons are never generated: we adopt one maintained icon set that fits
   the chosen direction.
3. **Code quality is non-negotiable, and CI enforces it.** Concretely:
   - small functions and one module per idea;
   - no duplication;
   - strict lint and format settings, with zero warnings;
   - archify diagrams for the architecture and the main flows;
   - a newcomer, human or agent, understands the repository quickly.

   The bar is a repository that is a small jewel, because a future real-time or 3D layer needs
   this base.

4. **Tests stay lean.** A new case extends an existing test before it creates a new file.
   Duplicate tests are merged. The checks on each PR must finish in under 10 minutes.
5. **The product goal is verified, not assumed.** Folio must automate everything that can be
   automated in a D&D 2024 session without becoming a virtual tabletop. A written list of play
   moments is checked one by one in the real app.
6. **The steering documents are cleaned up after the plan.** The Golden Rules are understood,
   merged and shortened. Stale documents are deleted or folded in, in both repositories, the
   public one and `d20-folio-content`.

## Sessions

The coordinator merges, runs the read-only live checks and talks to the owner. It works through
three sessions:

| Session          | Goal                                                                   | First deliverable                                                                                                                                                             |
| ---------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Style**        | A beautiful, coherent, modern UI on every screen, on phone and desktop | Deep research on 2026 product UIs and TTRPG companions, then 3 directions on the same real screens (play sheet on desktop, play sheet on phone, roster) for the owner to pick |
| **Architecture** | A lean, elegant, documented codebase whose quality CI enforces         | An audit (duplication, function size, dead code, module map, CI time), then the lint and CI rules, then cleanup PRs, plus archify diagrams and the steering-docs cleanup      |
| **Product goal** | Proof that Folio does what the owner wanted                            | A short list of play moments, each checked in a real browser and marked works / missing / poor; the gaps become rules work                                                    |

The older Engine, Rules and UI sessions land their in-flight PRs, then they are archived.

## Order and gates

1. **No new screens before the owner picks a style direction.** Behaviour work continues, built
   only from shared components and tokens, so the restyle reaches it for free.
2. **The chosen direction is rolled out through one token and component layer.** It is not
   applied screen by screen.
3. **The live site does not change visually until the new UI is complete and restyled.** Engine
   and bug fixes may still deploy on the weekly cadence.
4. **These stay gated, as always:** deploy, live-data changes, the SRD boundary and secrets.
