# Round 1 critique (impeccable, bounded, 2026-12-10)

This is a single-context review from the boards and the CSS, with no live browser. **None of these fixes is
applied yet.** Contrast ratios are estimates; measure them before you trust them.

## Scores (premium / coherence / hierarchy / legibility / wow)

| Direction | Premium | Coherence | Hierarchy | Legibility | Wow |
| --------- | ------- | --------- | --------- | ---------- | --- |
| A Slate   | 7       | 8         | 6         | 7          | 4   |
| B Linen   | 7       | 7         | 6         | 8          | 4   |
| C Legend  | 8       | 7         | 7         | 7          | 8   |

- **Slate** is the most disciplined direction, at Linear grade. It could also be any SaaS tool, and it has almost no wow.
- **Linen** is the most readable at a lit table. Its pastel buttons and default blue make it feel like Notion, and its hero has no focal point.
- **Legend** has a real game moment: the Fraunces name, the glowing HP ring and the white pills. Its aurora lives only in the top 400 px; below that the panels are flat navy, and the serif leaks into small headings.

The reviewer advises **C Legend**, but the owner picks.

## Fixes, ranked

**A Slate**

1. `--x-accent #6e72f2 → #5d61e6`. White text on the current accent is about 3.9:1, which fails AA.
2. `--x-text-faint #6a707b → #7c828d`. The current value is about 3.8:1 on the surface, which fails AA.
3. `--x-fs-hp 44px → 56px`. The Hit Points become the one hero number.
4. `--x-elev-1 → inset 0 1px 0 rgb(255 255 255/.04), 0 8px 24px -12px rgb(0 0 0/.6)`.
5. `--x-surface → #111216` and `--x-bg → #07080a`.
6. `--x-brand-filter → none`.

**B Linen**

1. `--x-text-muted #7a746b → #6b655c`. The current value is about 4.0:1 on the paper.
2. `--x-text-faint #9a948b → #736d64`. The current value is about 3.0:1 on white.
3. `--x-warn #d98a00 → #c27400`. The Bonus triangle and the pips fail the 3:1 non-text minimum.
4. `--x-accent → #2563eb`.
5. `.f-turn`: set the background and the border to transparent ("cards float, no borders").
6. `--x-fs-hp → 60px` and `--x-fs-name → 36px`.
7. Damage and Heal: use saturated text on white with a 1 px tinted ring, not pastel fills. The pastel fills read as disabled.

**C Legend**

1. `.f-pn { backdrop-filter: var(--x-glass) }` and `--x-surface .045 → .06`. This makes the aurora survive the scroll.
2. `--x-text-faint #7a7d99 → #8a8dab`. The current value is about 3.7:1 on the hero glow.
3. `.f-turn-t`: Inter at 650. Keep Fraunces only for the name, the HP and the panel headings.
4. The «Characters» nav pill fills the whole 64 px bar. Add `block-size: 34px; align-self: center; padding-inline: 14px`.
5. `.f-pn .f-pnh`: 17px at 600 weight, down from 19px.
6. `--x-primary-shadow`: drop the white `0 0 0 1px` ring and keep the violet glow.
7. `--x-hero-bg`: raise the first stop from 0.22 to 0.28.
8. Remove `backdrop-filter` from `.f-btn`. Keep it on the top bar and the panels.

## Shared-base problems (they show in every look, including today's)

1. **Phone abilities.** The «Save +7Save +2» texts collide. In the phone media block, set `.f-ab-save` to 10px with `nowrap`, or hide the word "Save" visually.
2. **Phone play, page 2.** There are gaps of about 90–110 px between the playbook, «Situation», the filters, the search and «Actions». Try `.f-sheet .f-centre > .f-stack { row-gap: 12px }` and filters `padding-block: 8px`. Confirm in devtools.
3. **Phone sticky HP strip.** The choices banner's «Finish» shows through the strip. Raise the strip's z-index or make the strip opaque.
4. **Desktop hero.** The AC/initiative/speed/proficiency block floats at mid-height. Use `align-items: start`, or put it under the HP.
5. **Stat labels.** The labels (AC, INITIATIVE) sit apart from their tiles. Move them inside or cut the gap to 4 px.
6. **Tab strip.** It cuts «Bio» with no fade. Reuse the `.f-filters` edge mask.
