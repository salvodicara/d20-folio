/// <reference types="node" />
/**
 * Source-scan guards: each top-level describe below was once its own file and
 * keeps that file's name. They share one module graph and one cached crawl of
 * `src/` (`__helpers__/src-files`), so one file costs one worker start, not fifteen.
 * Each block keeps its own constants and helpers inside its describe.
 */
import { existsSync, statSync } from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { LOCALES } from "@/lib/locale";
import {
  readSrc,
  SRC_ROOT,
  SRC_ROOT as SRC,
  SRC_ROOT as srcRoot,
  srcFileMap,
  srcFiles,
} from "./__helpers__/src-files";

/**
 * Guard (golden rule 7 — defense in depth): a BRANDED id type may be minted ONLY
 * by its sanctioned minter function. Every other site must obtain the brand by CALLING
 * that minter — never by an `as <Brand>` cast, which would let a raw or localized display
 * string be smuggled into an id field, defeating the compile-time guarantee. This pins the
 * "stable ids, no shortcuts" discipline at test time, so a future edit can't quietly cast a
 * string into `RaceId` / `ConcentrationRef` and re-open the language-leak door.
 *
 * The brand TYPE lives in `types/ids.ts`; the runtime cast that constructs it is allowed
 * ONLY inside the one module listed below (the minter). Scans the runtime `src/**`.
 */
describe("branded-id-minters.guard", () => {
  /** Branded id → the ONE module (relative to src/) whose minter may cast `as <Brand>`. */
  const MINTERS: Readonly<Record<string, string>> = {
    RaceId: "data/srd-names.ts",
    ConcentrationRef: "lib/concentration.ts",
    ProficiencyToken: "lib/proficiency-tokens.ts",
    AlignmentId: "lib/lore-utils.ts",
  };

  describe("guard: branded ids are minted only by their sanctioned minter (no `as <Brand>` shortcuts)", () => {
    for (const [brand, minter] of Object.entries(MINTERS)) {
      it(`only src/${minter} may cast \`as ${brand}\``, () => {
        const re = new RegExp(`\\bas ${brand}\\b`);
        const offenders: string[] = [];
        for (const [path, content] of srcFileMap()) {
          if (!/\.tsx?$/.test(path)) continue;
          const rel = path.slice(SRC_ROOT.length + 1);
          if (rel === minter) continue;
          // Strip line + block comments so a prose mention of the brand isn't a false hit.
          const code = content
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .replace(/\/\/[^\n]*/g, "");
          if (re.test(code)) offenders.push(rel);
        }
        expect(
          offenders,
          `\`as ${brand}\` cast outside src/${minter} — mint via the minter, never a cast:\n  ${offenders.join("\n  ")}`
        ).toEqual([]);
      });
    }
  });
});

/**
 * Guard: ONE button everywhere. Every pressed-brass `.btn` must be the canonical
 * `<Button>` atom (`@/components/ui/button`) — never a raw `<button className="btn …">`
 * or `className={cn("btn …")}`. ~50 raw `.btn` buttons across modals, banners, the
 * combat algorithm editor, and the HP controls were converted so the loading/type/
 * a11y/variant behaviour lives in ONE place and a fix propagates everywhere (owner
 * 2026-06-08, "dedup all the components you can"). `button.tsx` is the sole home of
 * the `.btn` class (via `cva("btn", …)`); the Google sign-in button is a distinct
 * `.btn-google` brand recipe, not part of this system.
 */
describe("canonical-button.guard", () => {
  const CANONICAL = resolve(SRC, "components/ui/button.tsx");

  // Matches a literal `.btn` class token in a className/cn() string: `"btn"` or
  // `"btn ` (a space-separated variant list). Does NOT match `btn-google` (a hyphen
  // follows) or the `cva("btn", …)` definition inside button.tsx (excluded by path).
  const RAW_BTN = /["']btn(?:["']|\s)/;

  describe("canonical button", () => {
    it("no source file hand-rolls a `.btn` className (use <Button>)", () => {
      const offenders = srcFiles({ exts: [".ts", ".tsx"] }).filter(
        (f) => f !== CANONICAL && RAW_BTN.test(readSrc(f))
      );
      expect(
        offenders,
        "Use <Button> from @/components/ui/button (variant/size/loading props), not a " +
          "raw `.btn` className. Offending files:\n" +
          offenders.map((f) => "  " + f.replace(SRC, "src")).join("\n")
      ).toEqual([]);
    });
  });
});

/**
 * Guard: ONE checkbox everywhere. Every selectable checkbox must be the canonical
 * brass `Checkbox` / `CheckboxField` (the `.cb` recipe on Radix), never a raw native
 * `<input type="checkbox">` — those rendered the OS-default box (a green/grey tick on
 * a parchment app), the inconsistency the owner flagged. ~16 native inputs were
 * converted; this pins that none come back (owner 2026-06-08).
 */
describe("canonical-checkbox.guard", () => {
  describe("canonical checkbox", () => {
    it('no source file renders a raw native <input type="checkbox">', () => {
      const offenders = srcFiles({ exts: [".ts", ".tsx"] }).filter((f) =>
        /type=["']checkbox["']/.test(readSrc(f))
      );
      expect(
        offenders,
        "Use <Checkbox> / <CheckboxField> from @/components/ui/selection (the brass `.cb` " +
          "recipe), not a native checkbox. Offending files:\n" +
          offenders.map((f) => "  " + f.replace(SRC, "src")).join("\n")
      ).toEqual([]);
    });
  });
});

/**
 * Guard: ONE `.hdr-icon` ghost-icon control. Every small icon-only inline action
 * (toast dismiss, banner close, ledger edit/remove) must be the shared
 * `<IconButton>` (`components/ui/icon-button`), never a raw
 * `<button className="hdr-icon">`. The 5 raw sites (Chronicle, Treasury×2,
 * PWABanner, UndoToasts) were converted so the recipe + `type="button"` + the
 * required `aria-label` a11y live in one place (owner 2026-06-08).
 */
describe("canonical-icon-button.guard", () => {
  const CANONICAL = resolve(SRC, "components/ui/icon-button.tsx");

  describe("canonical icon button", () => {
    it('no source file hand-rolls `className="hdr-icon"` (use <IconButton>)', () => {
      const offenders = srcFiles({ exts: [".tsx"] }).filter(
        (f) => f !== CANONICAL && /className="hdr-icon/.test(readSrc(f))
      );
      expect(
        offenders,
        "Use <IconButton> from @/components/ui/icon-button, not a raw `.hdr-icon` " +
          "button. Offending files:\n" +
          offenders.map((f) => "  " + f.replace(SRC, "src")).join("\n")
      ).toEqual([]);
    });
  });
});

/**
 * Guard: ONE `.info-card` surface component. Every carved inset content panel must
 * be the shared `<InfoCard>` (`components/shared/InfoCard`), never a hand-rolled
 * `<div className="info-card …">` (or `<ul>`/`<li>`/`<p>` …). ~19 sites across the
 * campaign hub, sheet tabs, modals, and the creation wizard were bypassing the
 * component; all migrated so the surface contract (the `flush` modifier, the
 * carved-vellum recipe) lives in one place (owner 2026-06-08, "dedup all the
 * components you can").
 *
 * Scope: RAW HTML elements only. Components that compose the surface on a generic
 * container (`<AutoAnimateHeight className="info-card …">`, the Chronicle reader)
 * or via `cn("info-card", …)` inside their own definition (InfoCard itself,
 * ChoicePickerCard) are legitimate reuse, not hand-rolled cards — they don't match
 * the lowercase-tag pattern below.
 */
describe("canonical-info-card.guard", () => {
  // A raw HTML element opening tag carrying a literal `className="info-card…"`.
  // Lowercase tag name → only intrinsic elements match; `<InfoCard>` /
  // `<AutoAnimateHeight>` (components) and `cn("info-card", …)` do not.
  const RAW_INFO_CARD =
    /<(?:div|ul|ol|li|section|article|p|span|aside|header|footer|main|nav|td|th|tr)\b[^>]*\bclassName="info-card(?:["'\s])/;

  describe("canonical info-card", () => {
    it("no raw element hand-rolls the `.info-card` surface (use <InfoCard>)", () => {
      const offenders = srcFiles({ exts: [".tsx"] }).filter((f) =>
        RAW_INFO_CARD.test(readSrc(f))
      );
      expect(
        offenders,
        "Use <InfoCard> from @/components/shared/InfoCard (with `flush` / `as` as " +
          "needed), not a hand-rolled `.info-card` element. Offending files:\n" +
          offenders.map((f) => "  " + f.replace(SRC, "src")).join("\n")
      ).toEqual([]);
    });
  });
});

/**
 * Guard: ONE `.input` field family. Every form field must be the shared `<Input>`
 * / `<Textarea>` (`@/components/ui/input`), never a hand-rolled
 * `<input className="input …">` / `<textarea className="input …">`. ~58 raw fields
 * across the sheet tabs, creation forms, and modals were converted so the carved
 * `.input` recipe + `error`/`aria-invalid` handling live in one place (owner
 * 2026-06-08, "dedup all the components you can").
 *
 * Allowed: the input-LAYER primitives that implement the `.input` surface directly
 * (siblings of `<Input>`, with their own added behaviour — not feature consumers):
 *   · ui/input.tsx          (Input/Textarea/SearchInput/NumberStepper themselves)
 *   · shared/InlineEditable (auto-resize inline edit fields, ref-driven)
 *   · shared/SearchField + shared/CollapsibleSearch (search chrome over the field)
 */
describe("canonical-input.guard", () => {
  const ALLOW = new Set([
    "components/ui/input.tsx",
    "components/shared/InlineEditable.tsx",
    "components/shared/SearchField.tsx",
    "components/shared/CollapsibleSearch.tsx",
  ]);

  // A literal `.input` class token in a className string (`"input"` or `"input …`).
  const RAW_INPUT = /className="input(?:["'\s])/;

  describe("canonical input", () => {
    it("no feature/sheet file hand-rolls a `.input` field (use <Input>/<Textarea>)", () => {
      const offenders = srcFiles({ exts: [".tsx"] }).filter((f) => {
        const rel = relative(SRC, f);
        return !ALLOW.has(rel) && RAW_INPUT.test(readSrc(f));
      });
      expect(
        offenders,
        "Use <Input> / <Textarea> from @/components/ui/input, not a raw `.input` field. " +
          "Offending files:\n" +
          offenders.map((f) => "  " + f.replace(SRC, "src")).join("\n")
      ).toEqual([]);
    });
  });
});

/**
 * Guard: ONE section rubric everywhere. Every `.sec-head` (display-italic title +
 * the fading rule + an optional count/meta) must be rendered by the canonical
 * `<SectionHeader>` atom (`@/components/shared/SectionHeader`) — never a
 * hand-rolled `<div className="sec-head">…`. The markup was re-declared in ~15
 * tabs/modals plus two private `SectionHeader`/`CategoryHeader` copies; all were
 * migrated onto the shared atom so a fix to the rubric propagates everywhere
 * instead of drifting per-surface (owner 2026-06-08, "dedup all the components you
 * can"). `SectionHeader.tsx` itself is the ONE allowed home of the markup;
 * `<Section>` composes it.
 *
 * ANCHOR: the rubric's own class, `sec-head`. It used to be `sec-diamond` — the
 * marker span inside the rubric — but the chrome reset deleted the whole
 * rotated-diamond family, so the guard was probing a class no file could contain
 * and could no longer fire at all. `sec-head` cannot be deleted without deleting
 * the rubric.
 */
describe("canonical-section-header.guard", () => {
  const CANONICAL = resolve(SRC, "components/shared/SectionHeader.tsx");

  /** `className="sec-head …"`, `className={cn("sec-head", …)}` — both spellings. */
  const HAND_ROLLED = /className=\{?\s*(?:cn\()?\s*["'`][^"'`]*\bsec-head\b/;

  describe("canonical section header", () => {
    it("only SectionHeader.tsx renders the `.sec-head` rubric markup", () => {
      const offenders = srcFiles({ exts: [".ts", ".tsx"] }).filter(
        (f) => f !== CANONICAL && HAND_ROLLED.test(readSrc(f))
      );
      expect(
        offenders,
        "Use <SectionHeader> from @/components/shared/SectionHeader (or <Section>), not a " +
          "hand-rolled `.sec-head` block. Offending files:\n" +
          offenders.map((f) => "  " + f.replace(SRC, "src")).join("\n")
      ).toEqual([]);
    });

    it("…and the canonical atom really is the one that renders it", () => {
      // Non-vacuity: if SectionHeader.tsx stops emitting `sec-head`, the rubric has
      // moved and the offender scan above is guarding an empty class name.
      expect(HAND_ROLLED.test(readSrc(CANONICAL))).toBe(true);
    });
  });
});

/**
 * Guard: no class table file may inline the proficiency-bonus formula.
 *
 * The canonical helper is `proficiencyBonus()` from `@/lib/proficiency`.
 * Every class table file (`src/data/classes/*.ts` + the pack’s) must import and call it —
 * never re-state `Math.ceil(level / 4) + 1` inline or via a local `pb()` copy.
 *
 * This locks the B5 hygiene fix (audit task #90): one formula, one place.
 */
describe("class-proficiency-bonus.guard", () => {
  const CLASSES_DIR = resolve(SRC, "data/classes");
  // The canonical helper that must be used instead.
  const PROFICIENCY_MODULE = resolve(SRC, "lib/proficiency.ts");

  /** Matches the inlined proficiency-bonus formula (the forbidden pattern). */
  const INLINE_PB = /Math\.ceil\s*\(\s*level\s*\/\s*4\s*\)\s*\+\s*1/;

  describe("class-table proficiency-bonus — canonical helper, no inline formula", () => {
    it("no src/data/classes/*.ts file contains the inline Math.ceil(level/4)+1 formula", () => {
      const offenders = srcFiles({ under: CLASSES_DIR, exts: [".ts"] }).filter(
        (f) => f !== PROFICIENCY_MODULE && INLINE_PB.test(readSrc(f))
      );
      expect(
        offenders,
        "Use proficiencyBonus(level) from @/lib/proficiency — never inline Math.ceil(level/4)+1"
      ).toHaveLength(0);
    });
  });
});

/**
 * Guard (TB5): the cockpit's `CombatHeader` is PURE identity + the reference-vitals
 * strip — it must NEVER import a combat-SESSION control. Combat controls belong WITH
 * the combat economy on the Play tab (golden rule 6 — controls live with what they
 * change; never scatter or duplicate a control), so the live round, the roll-to-total
 * initiative ENTRY, the your-turn cue, and the shared turn-advance (End Turn routes
 * through `advanceEncounterTurn` in an encounter) render on the turn meter
 * ({@link ThisTurnTracker}), never in the identity
 * band. The header keeps only the 5 REFERENCE vitals (HP · AC · Init-BONUS · Speed · PB)
 * as `StatBadge` tiles — the Init tile is the DERIVED bonus (a reference stat like AC/PB),
 * not a roll/round/turn control.
 *
 * This pins that boundary at SOURCE level so the clutter can't creep back: `CombatHeader.tsx`
 * is forbidden from importing —
 *   • `@/features/campaigns/party-encounter`       (InitVital roll entry · EncounterTurnControls)
 *   • `@/features/campaigns/global-combat-context`  } the shell-level live combat status
 *   • `@/features/campaigns/global-combat`          } store/context + its producer
 *   • `@/features/campaigns/campaign-io`           (advanceEncounterTurn — shared turn-advance)
 *   • `@/stores/combatStore`                       (the combat-session turn store)
 *
 * Every import is resolved (alias OR relative) so the boundary can't be spelled around —
 * mirroring `architecture-direction.guard`.
 */
describe("combat-header-identity-only.guard", () => {
  const HEADER = join(SRC, "features", "character", "center", "CombatHeader.tsx");

  /** The combat-SESSION modules the identity header must never reach. */
  const FORBIDDEN = [
    join(SRC, "features", "campaigns", "party-encounter.tsx"),
    join(SRC, "features", "campaigns", "global-combat-context.ts"),
    join(SRC, "features", "campaigns", "global-combat.tsx"),
    join(SRC, "features", "campaigns", "campaign-io.ts"),
    join(SRC, "stores", "combatStore.ts"),
  ];

  /** Every `from "…"` / `import("…")` specifier in a source file. */
  function importSpecs(source: string): string[] {
    const specs: string[] = [];
    const re = /(?:from|import)\s*\(?\s*["']([^"']+)["']/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(source)) !== null) {
      if (m[1]) specs.push(m[1]);
    }
    return specs;
  }

  /** Resolve an import spec from `fromFile` to an absolute source path (or null for a
   *  bare node_modules specifier). Mirrors `architecture-direction.guard`. */
  function resolveImport(fromFile: string, spec: string): string | null {
    let target: string;
    if (spec.startsWith("@/")) target = join(SRC, spec.slice(2));
    else if (spec.startsWith("./") || spec.startsWith("../"))
      target = resolve(dirname(fromFile), spec);
    else return null;
    for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
      if (existsSync(target + ext) && statSync(target + ext).isFile())
        return target + ext;
    }
    return target;
  }

  describe("CombatHeader stays identity-only — no combat-session control imports (TB5, golden rule 6)", () => {
    it("CombatHeader.tsx imports none of the in-combat / turn / initiative-entry modules", () => {
      const forbidden = new Set(FORBIDDEN);
      const source = readSrc(HEADER);
      const offenders: string[] = [];
      for (const spec of importSpecs(source)) {
        const resolved = resolveImport(HEADER, spec);
        if (resolved && forbidden.has(resolved)) offenders.push(`import "${spec}"`);
      }
      expect(
        offenders,
        `CombatHeader.tsx must stay PURE identity + the reference-vitals strip. A combat-` +
          `SESSION control (round / initiative ENTRY / your-turn cue / turn-advance / the ` +
          `combat store) belongs WITH the combat economy on the Play tab (ThisTurnTracker), ` +
          `not in the identity header (golden rule 6). Move the control ` +
          `beside the turn meter — never import it here.`
      ).toEqual([]);
    });
  });
});

/**
 * D63 regression — every `var(--token)` used WITHOUT a fallback must reference a
 * custom property that is actually DEFINED (in a `.css` file) or INJECTED at
 * runtime (a `"--token"` string literal in a `.ts`/`.tsx` inline style /
 * `setProperty` call). An undefined `var()` with no fallback makes the WHOLE
 * declaration "invalid at computed-value time", so the property silently falls
 * back to its inherited/initial value — painting nothing.
 *
 * This is the class of bug behind #48 (light-theme skill proficiency dots were
 * invisible because the fill referenced an undefined `--gold-leaf-400`), plus the
 * broken wizard-step seals (`--bg-tertiary`/`--border`), the temp-HP tint
 * (`--info`), the session-delete hover (`--danger`), the option-detail reveal
 * animation (`--m-base`), and the carved scrollbar track (`--bg-primary`). One
 * guard pins them all so a stale/typo'd token reference can never ship invisible UI.
 */
describe("css-token-defined.guard", () => {
  /** Strip CSS block comments so a `var()` inside one is never mistaken for a use. */
  function stripCssComments(css: string): string {
    return css.replace(/\/\*[\s\S]*?\*\//g, "");
  }

  describe("css custom-property references resolve (no invisible-UI tokens)", () => {
    const files = srcFiles();
    const css = stripCssComments(
      files
        .filter((f) => extname(f) === ".css")
        .map((f) => readSrc(f))
        .join("\n")
    );
    const code = files
      .filter((f) => f.endsWith(".ts") || f.endsWith(".tsx"))
      .map((f) => readSrc(f))
      .join("\n");

    // Defined: any `--name:` declaration (includes the @theme `--color-*` maps).
    const defined = new Set([...css.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)].map((m) => m[1]));
    // Runtime-injected: a `"--name"` / `'--name'` / `` `--name` `` literal in TS/TSX
    // (inline `style` objects, `element.style.setProperty(...)`).
    const injected = new Set(
      [...code.matchAll(/["'`](--[a-zA-Z0-9-]+)["'`]/g)].map((m) => m[1])
    );
    // Tailwind v4 emits its own `--tw-*` internals outside our source.
    const isExternal = (name: string): boolean => name.startsWith("--tw-");

    it("every var(--x) without a fallback is defined or injected somewhere", () => {
      const missing = new Map<string, number>();
      // `var( --x )` followed immediately by `)` = no fallback; `,` = has fallback.
      for (const m of css.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)\s*([),])/g)) {
        const name = m[1];
        const sep = m[2];
        if (name === undefined || sep === undefined) continue;
        if (sep === ",") continue; // has a fallback → never invalid
        if (defined.has(name) || injected.has(name) || isExternal(name)) continue;
        missing.set(name, (missing.get(name) ?? 0) + 1);
      }
      expect(
        [...missing.entries()].map(([t, n]) => `${t} (×${n})`),
        "undefined CSS custom properties referenced without a fallback — these render as transparent/initial"
      ).toEqual([]);
    });
  });
});

/**
 * Guard: no source file under `src/` may contain a NUL byte (U+0000).
 *
 * A stray NUL is the signature of binary garbage smuggled into a text source —
 * git flags the file as binary, diffs become unreadable, and tooling (prettier,
 * grep, editors) misbehaves. It slipped in once as a raw `\x00` separator inside
 * a template literal (`useMemberCharacterDocs.ts` composite map key) — tsc, eslint
 * and prettier all tolerated it, so only this guard catches the class. A composite
 * key wanting a separator must use a printable, collision-free one (Firestore ids
 * cannot contain `/`), never a literal control byte.
 */
describe("no-binary-bytes.guard", () => {
  describe("no binary bytes in source", () => {
    it("no src file contains a NUL byte", () => {
      const offenders: string[] = [];
      for (const [path, content] of srcFileMap()) {
        if (content.includes("\u0000")) offenders.push(relative(SRC_ROOT, path));
      }
      expect(offenders, `NUL byte(s) found in: ${offenders.join(", ")}`).toEqual([]);
    });
  });
});

/**
 * §7 GUARD — no LocaleText `[locale]` indexing / `.en`·`.it` reads outside the
 * presenter layer (R6+R3 SLICE 7d).
 *
 * The engine (`src/lib` outside `lib/views`, `src/stores`, `src/data`,
 * `src/types`) and the UI (`src/features`, `src/components`, `src/hooks`,
 * `src/app`) must NOT localize SRD text by hand: no `<expr>[locale]` LocaleText
 * indexing and no `.en` / `.it` member reads. Localization happens ONLY in
 * `src/lib/views/**` (the presenter edge, via `localizeText`/`localizeSrd`) and
 * `src/i18n/**` (the resolver). This is what the strip makes enforceable — SRD
 * entity LocaleText no longer exists in the data, so a `.en`/`[locale]` read can only
 * be the engine reaching past the catalogue seam.
 *
 * WHITELIST — files that legitimately read INLINE LocaleText (the documented
 * language/tool/skill ROSTERS that stay inline, the generic SRD-token resolver,
 * the synthetic-grant `nameEn` fact, and a couple of local bilingual-literal
 * maps). New reads outside this set fail the guard.
 *
 * AST-driven (TS compiler API) so it can't be spelled around.
 */
describe("no-bitext-indexing.guard", () => {
  // Directories whose `.en`/`.it`/`[locale]` reads are the SANCTIONED presenter /
  // resolver edge — skipped wholesale.
  const ALLOWED_DIRS = [join("lib", "views"), join("i18n")];

  // Files that legitimately read inline-roster / local-literal LocaleText.
  const WHITELIST = new Set(
    [
      // language / tool / skill rosters (kept inline by design — 7b).
      "lib/lore-utils.ts",
      "lib/feat-language-choices.ts",
      "components/shared/SrdTagPicker.tsx",
      "components/sheet/ToolChoicePicker.tsx",
      "components/sheet/LanguageChoicePicker.tsx",
      "components/sheet/SkillOrToolPicker.tsx",
      // synthetic-grant `nameEn` fact (engine literal, not catalogue) — `g.name.en`.
      "lib/grants.ts",
      // engine-authored bilingual trigger-PHRASE tables (`p.en`/`p.it`) folded into
      // an engine `litText` — local literals, NOT SRD-catalogue LocaleText.
      "lib/smart-tracker.ts",
      // a local bilingual-literal label map (`labels[cat][locale]`), not SRD data.
      "features/character/center/tabs/FeaturesTab.tsx",
      // the dev-only design-system story page's local IT/EN sample copy (`T[lang]`).
      "app/routes/ui-stories.tsx",
    ].map((p) => p.split("/").join(sep))
  );

  function offenders(file: string): string[] {
    const text = readSrc(file);
    const sf = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );
    const found: string[] = [];
    const lineOf = (n: ts.Node): number =>
      sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

    const visit = (node: ts.Node): void => {
      // `.en` / `.it` property access.
      if (
        ts.isPropertyAccessExpression(node) &&
        (node.name.text === "en" || node.name.text === "it")
      ) {
        found.push(`L${lineOf(node)}: .${node.name.text}`);
      }
      // `<expr>[locale]` / `<expr>[lang]` element access by a locale-ish key.
      if (
        ts.isElementAccessExpression(node) &&
        ts.isIdentifier(node.argumentExpression) &&
        /^(locale|lang|language)$/.test(node.argumentExpression.text)
      ) {
        found.push(`L${lineOf(node)}: [${node.argumentExpression.text}]`);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    return found;
  }

  describe("§7 guard — no LocaleText indexing outside the presenter edge", () => {
    // Explicit timeout: whole-src AST walk (TypeScript compiler API) over every
    // .ts/.tsx under src/. Measured ~6.4 s under V8 coverage + parallel load;
    // grows with the SRD corpus. 30 s gives 4–5× headroom for CI contention.
    it("no engine/UI file localizes SRD LocaleText by hand (only lib/views + i18n + rosters)", () => {
      const violations: Record<string, string[]> = {};
      for (const file of srcFiles({ exts: [".ts", ".tsx"] })) {
        const rel = relative(SRC, file);
        if (ALLOWED_DIRS.some((d) => rel.startsWith(d + sep) || rel === d)) continue;
        if (rel.endsWith(".test.ts") || rel.endsWith(".test.tsx")) continue;
        // Only the engine + UI layers are gated (data/types declare LocaleText literals
        // covered by the sibling `no-srd-strings-in-data` guard).
        if (rel.startsWith("data" + sep) || rel.startsWith("types" + sep)) continue;
        if (WHITELIST.has(rel)) continue;
        const found = offenders(file);
        if (found.length) violations[rel] = found;
      }
      expect(violations).toEqual({});
    }, 30_000);
  });
});

/**
 * Guard (golden rule 7): the code speaks ONLY ids — a hardcoded SRD DISPLAY-NAME
 * string literal must NEVER live in TypeScript outside the i18n JSON. A localized name
 * written in code (a fixture seed, a stored field, a name-match) is a language LEAK and
 * a crash risk; this fails the build on any NEW one, so leaks are caught at build time,
 * not discovered at runtime (the `concentrationValue(id, "Hypnotic Pattern")` class).
 *
 * Scope: the RUNTIME path — `src/**` EXCEPT `src/i18n/**` (the strings live there), the
 * SRD data-authoring layer `src/data/**` (incl. the sync-guarded `srd-names.ts` LocaleText
 * source), and `*.test.*`. Only MULTI-WORD names are flagged: single common words that
 * are also SRD names ("Fly", "Aid", "Light", "Shield", "Bless") have too many legitimate
 * uses to flag without false positives — the multi-word constraint keeps it precise.
 *
 * There is no allowlist: every site speaks ids, so any hit fails the build.
 */
describe("no-srd-name-literals.guard", () => {
  /** Every MULTI-WORD EN SRD display name, lowercased → its `kind:id` (for the message). */
  function srdMultiWordNames(): Map<string, string> {
    const names = new Map<string, string>();
    for (const [path, content] of srcFileMap()) {
      if (!path.includes(`${SRC_ROOT}/i18n/en/srd/`) || !path.endsWith(".json")) continue;
      const kind = path.slice(path.lastIndexOf("/") + 1).replace(".json", "");
      const store = JSON.parse(content) as Record<string, unknown>;
      for (const [id, v] of Object.entries(store)) {
        if (typeof v !== "object" || v === null) continue;
        const name = (v as { name?: unknown }).name;
        if (typeof name === "string" && name.trim() && /\s/.test(name.trim())) {
          names.set(name.trim().toLowerCase(), `${kind}:${id}`);
        }
      }
    }
    return names;
  }

  /**
   * Scan the runtime path for whole string literals that EXACTLY equal a multi-word SRD
   * name. Walks the TypeScript AST (NOT a regex) so it sees through apostrophes
   * ("Hunter's Mark"), escapes, comments, and JSX by construction — no name is invisible.
   * Only plain string + no-substitution-template literals are checked; an interpolated
   * template's static parts never equal a full name (documented residual — the branded
   * id types are the backstop for runtime-constructed names, golden rule 7).
   */
  function findViolations(): { lit: string; id: string; loc: string }[] {
    const names = srdMultiWordNames();
    const out: { lit: string; id: string; loc: string }[] = [];
    for (const [path, content] of srcFileMap()) {
      if (!/\.tsx?$/.test(path)) continue;
      if (
        path.includes(`${SRC_ROOT}/i18n/`) ||
        path.includes(`${SRC_ROOT}/data/`) ||
        /\.test\./.test(path)
      ) {
        continue;
      }
      const rel = path.slice(SRC_ROOT.length + 1);
      const sf = ts.createSourceFile(
        path,
        content,
        ts.ScriptTarget.Latest,
        true,
        path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
      );
      const visit = (node: ts.Node): void => {
        if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
          const lit = node.text.trim();
          const id = names.get(lit.toLowerCase());
          if (id) {
            const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
            out.push({ lit, id, loc: `${rel}:${line}` });
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(sf);
    }
    return out;
  }

  describe("guard: no hardcoded SRD display-name literals in the runtime path (GR7)", () => {
    const violations = findViolations();

    it("finds NO SRD-name literal in the runtime path", () => {
      expect(
        violations,
        `Hardcoded SRD display name(s) in code — store an id and localize from i18n ` +
          `(golden rule 7):\n${violations.map((v) => `  ${v.loc}  "${v.lit}" → ${v.id}`).join("\n")}`
      ).toEqual([]);
    });

    it("sees through apostrophes (AST, not regex) — the old regex hole stays closed", () => {
      // Regression: an inner-quote-excluding regex made every apostrophe SRD name
      // ("Hunter's Mark", "Arcane Hand", …) invisible. The AST extracts the FULL literal.
      const sf = ts.createSourceFile(
        "t.ts",
        `const x = "War God's Blessing";`,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TS
      );
      const lits: string[] = [];
      const visit = (n: ts.Node): void => {
        if (ts.isStringLiteral(n)) lits.push(n.text);
        ts.forEachChild(n, visit);
      };
      visit(sf);
      expect(lits).toContain("War God's Blessing");
      // And the SRD name set DOES carry apostrophe names, so such a literal would be flagged.
      expect([...srdMultiWordNames().keys()].some((n) => n.includes("'"))).toBe(true);
    });
  });
});

/**
 * GUARD: no inline display text anywhere in `src/` outside the catalogues.
 *
 * Code stores ids and mechanics; its words live in the catalogues
 * (`src/i18n/<locale>/srd/<kind>.json` for rules text, `src/i18n/<locale>/ui/*.json`
 * for app chrome), keyed by those ids, so a new language is a new catalogue
 * folder and never a code edit. This guard fails if inline text reappears in any
 * source file:
 *   - a `LocaleText` leaf: an object literal with text under two or more
 *     registered locale codes (`{ en: "…", it: "…" }`, or per-locale template
 *     functions `{ en: (x) => "…", it: (x) => "…" }`), OR
 *   - a locale-code property (`en:`, `it:`, any registered code) whose value is
 *     a natural-language string (multi-word).
 * The locale codes come from the registry (`@/lib/locale`), so a third language
 * is caught without touching this file.
 *
 * Not scanned: `src/i18n/**`, the catalogues and their resolver, where the words
 * live. There is no allowlist: a file that needs words adds a catalogue key.
 *
 * AST-driven (TS compiler API), so it can't be spelled around by formatting.
 */
describe("no-srd-strings-in-data.guard", () => {
  const I18N_DIR = resolve(SRC_ROOT, "i18n");

  const LOCALE_CODES: ReadonlySet<string> = new Set(LOCALES);

  /** A natural-language string: multi-word (a space between word chars), not a slug/id/enum. */
  function isNaturalLanguage(s: string): boolean {
    return /\w\s+\w/.test(s);
  }

  /** A string or template literal (`${n} temporary HP` is text with a hole). */
  function isTextLiteral(
    e: ts.Expression
  ): e is ts.StringLiteralLike | ts.TemplateExpression {
    return (
      ts.isStringLiteral(e) ||
      ts.isNoSubstitutionTemplateLiteral(e) ||
      ts.isTemplateExpression(e)
    );
  }

  /** A per-locale template function, `(x) => "…"`, whose body is a text literal. */
  function isTextFunction(e: ts.Expression): boolean {
    return (
      (ts.isArrowFunction(e) || ts.isFunctionExpression(e)) &&
      ts.isExpression(e.body) &&
      isTextLiteral(e.body)
    );
  }

  /** A text literal's words, a template's holes read as one placeholder word. */
  function literalText(e: ts.StringLiteralLike | ts.TemplateExpression): string {
    if (!ts.isTemplateExpression(e)) return e.text;
    return [e.head.text, ...e.templateSpans.map((span) => `x${span.literal.text}`)].join(
      ""
    );
  }

  function propName(p: ts.ObjectLiteralElementLike): string | undefined {
    if (!ts.isPropertyAssignment(p)) return undefined;
    return ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)
      ? p.name.text
      : undefined;
  }

  function offenders(file: string): string[] {
    const text = readSrc(file);
    const sf = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );
    const found: string[] = [];

    function lineOf(node: ts.Node): number {
      return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    }

    const visit = (node: ts.Node): void => {
      if (ts.isObjectLiteralExpression(node)) {
        const localized = node.properties.filter((p) => {
          const name = propName(p);
          return (
            name !== undefined &&
            LOCALE_CODES.has(name) &&
            ts.isPropertyAssignment(p) &&
            (isTextLiteral(p.initializer) || isTextFunction(p.initializer))
          );
        });
        if (localized.length >= 2) {
          found.push(
            `L${lineOf(node)}: inline text { ${localized.map(propName).join(", ")} }`
          );
        }
      }
      if (ts.isPropertyAssignment(node)) {
        const name = propName(node);
        if (
          name !== undefined &&
          LOCALE_CODES.has(name) &&
          isTextLiteral(node.initializer) &&
          isNaturalLanguage(literalText(node.initializer))
        ) {
          const text = literalText(node.initializer);
          found.push(`L${lineOf(node)}: ${name}: "${text.slice(0, 40)}…"`);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    return found;
  }

  describe("guard: no inline display text in src/ outside the catalogues", () => {
    // Explicit timeout: whole src AST walk (TypeScript compiler API), at risk
    // of the 5 s default under V8 coverage + parallel load.
    it("every source file stores ids, never inline text", () => {
      const violations: Record<string, string[]> = {};
      for (const file of srcFiles({ under: SRC_ROOT, exts: [".ts", ".tsx"] })) {
        const base = relative(SRC_ROOT, file);
        if (!relative(I18N_DIR, file).startsWith("..")) continue;
        const found = offenders(file);
        if (found.length) violations[base] = found;
      }
      expect(violations).toEqual({});
    }, 30_000);
  });
});

/**
 * Inverted-inset touch-target guard (owner-reported "dead circle" family,
 * 2026-06-11).
 *
 * The project's invisible hit-slop idiom expands a small control to the 44px
 * `--touch-min` floor with an absolutely positioned pseudo-element:
 *
 *   inset: calc((var(--touch-min) - <size>) / -2);
 *
 * The divisor MUST be **-2**: a negative inset grows the box outward by half the
 * deficit on each side. Dividing by **+2** inverts the sign — a positive inset
 * SHRINKS the hit box inward by the same amount, silently making the control
 * harder to hit than its bare visual (the `.search .clear-btn` / `.seg button` /
 * `.fchip` / `.uc-prep` defect this guard was written against). The mistake is
 * invisible in review (the calc reads plausibly) and in axe (no contrast/name
 * failure), so it can only be pinned structurally: any `--touch-min` arithmetic
 * divided by positive 2 in a stylesheet fails here.
 */
describe("touch-target-inset.guard", () => {
  describe("touch-target hit-slop insets divide by -2 (never +2)", () => {
    it("no stylesheet computes a --touch-min inset with a positive /2 divisor", () => {
      const cssFiles = srcFiles().filter((f) => extname(f) === ".css");
      expect(cssFiles.length).toBeGreaterThan(0);

      const offenders: string[] = [];
      for (const file of cssFiles) {
        const css = readSrc(file);
        const lines = css.split("\n");
        lines.forEach((line, i) => {
          // The defect shape: a calc() that references --touch-min and divides by
          // POSITIVE 2 (any whitespace). The correct idiom divides by -2.
          if (/calc\([^;]*var\(--touch-min\)[^;]*\/\s*2\s*\)/.test(line)) {
            offenders.push(`${file.slice(srcRoot.length + 1)}:${i + 1} → ${line.trim()}`);
          }
        });
      }

      expect(
        offenders,
        `inverted hit-slop inset (divide by -2, not 2 — a positive inset SHRINKS the target):\n${offenders.join("\n")}`
      ).toEqual([]);
    });
  });
});
