/**
 * Options to pick, each saying what it does (owner's pick 2026-11-05, the level-up
 * «Momento BG3»; owner 2026-11-05: «like BG3's tooltips, so the choice is
 * informed»):
 *
 *   - BG3's feat and subclass lists: an icon per option, a gold frame and a tick when
 *     chosen, and the inspect card beside the list, updated on hover;
 *   - D&D Beyond's builder: a name filter and level chips on a long spell list.
 *
 * The card (`optionInfo`) shows the name, subtitle, effect, «In breve», chips and the
 * text: on a wide screen beside the grid with the full text open, scrolling inside
 * the card; on a phone under the grid after a tap, the full text behind «Leggi tutto».
 * Options without art (skills, tools) are chips with the same card.
 * Shared by the level-up, creation and «Scelte da completare».
 */
import {
  createElement,
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";

import { BlockMarkdown } from "@/components/shared/BlockMarkdown";
import { FolioBookIcon, FolioFeatIcon } from "@/components/shared/folio-icons";
import { spells as allSpells } from "@/data/spells";
import { optionInfo, type InfoKind } from "@/domains/spells/option-info";
import {
  filterSpellRows,
  spellPickRows,
  SPELL_FILTER_FROM,
} from "@/domains/spells/spell-pick-rows";
import { SpellArt } from "@/domains/spells/ui/SpellArt";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { Locale } from "@/lib/locale";
import { tieLast, tieTails } from "@/lib/text-ties";
import { Art, Button, Chip, Filters, Icon, type ArtKind } from "@/ui";

const SCHOOL = new Map(allSpells.map((s) => [s.id, s.school]));
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];

/** Which painted art an option kind wears on its card. */
const CARD_ART: Partial<Record<InfoKind, ArtKind>> = {
  feat: "feat",
  weapon: "equipment",
};

/** One option to pick: its id, its name, and the number it changes, if any. */
export interface PickOption {
  id: string;
  label: string;
  note?: string;
  /** It cannot be taken now (a score already at 20): it keeps its place, greyed. */
  disabled?: boolean;
}

export function PickGrid({
  label,
  options,
  picked,
  spells,
  art,
  info,
  chips,
  count,
  locale,
  searchLabel,
  startAll,
  fallback,
  onToggle,
}: {
  label: string;
  /** Each option; `note` is the number it changes («DES · +7 → +11», «8 → 10»),
   *  shown under its name and read as its description. */
  options: ReadonlyArray<PickOption>;
  picked: readonly string[];
  /** The options are spells: school art, level badge, filters. */
  spells?: boolean;
  /** The catalogue whose painted art the (non-spell) options wear. */
  art?: ArtKind;
  /** What the card reads the options as (spells imply "spell"); none = no card. */
  info?: InfoKind;
  /** Draw the options as chips (skills, tools, languages): no art, same card. */
  chips?: boolean;
  /** How many to pick: the learned row shows that many slots (BG3). */
  count?: number;
  locale: Locale;
  /** The name filter's label for a long list that isn't spells («Cerca armi»). */
  searchLabel?: string;
  /** Open on «Tutti»: the list is the hero's own (the spells a swap may replace). */
  startAll?: boolean;
  /** The art an option without its own painting wears (a subclass: its class's
   *  crest); the feat ribbon only when none is given. */
  fallback?: ReactNode;
  onToggle: (id: string) => void;
}) {
  // a borrowed painting is dimmed: a stand-in, never a highlight
  const noArt = fallback ? (
    <span className="f-art-stand">{fallback}</span>
  ) : (
    createElement(FolioFeatIcon, { "aria-hidden": true })
  );
  const noteId = useId();
  const { t } = useTranslation();
  const wide = useMediaQuery("(min-width: 1101px)");
  const kind: InfoKind | undefined = spells ? "spell" : info;
  const spellRows = useMemo(
    () =>
      spells
        ? spellPickRows(
            options.map((o) => o.id),
            locale
          )
        : [],
    [spells, options, locale]
  );
  const byId = new Map(spellRows.map((s) => [s.id, s]));
  const [query, setQuery] = useState("");
  const filtering = spellRows.length > SPELL_FILTER_FROM;
  const levels = [...new Set(spellRows.map((r) => r.level))].sort((a, b) => a - b);
  // A long list to learn from opens on its newest level (BG3's spellbook tab), «Tutti»
  // one tap away; the hero's own list opens on «Tutti» (D&D Beyond), so a swap offers
  // every spell known, not only the newest level's (audit #1484).
  const [level, setLevel] = useState<number | null>(() =>
    filtering && !startAll && levels.length > 1 ? (levels.at(-1) ?? null) : null
  );
  const [focus, setFocus] = useState<string | null>(null);
  // A long list of other options (about 38 weapons to master) narrows by name too.
  const byName = !spells && options.length > SPELL_FILTER_FROM;
  const needle = query.trim().toLocaleLowerCase(locale);
  const searchText = byName
    ? (searchLabel ?? t("common.search"))
    : t("spells.pick.search");
  // A long list narrows by name and level; the picks stay on top whatever the filter.
  const shown: readonly PickOption[] = byName
    ? [
        ...options.filter((o) => picked.includes(o.id)),
        ...options.filter(
          (o) =>
            !picked.includes(o.id) &&
            (needle === "" || o.label.toLocaleLowerCase(locale).includes(needle))
        ),
      ]
    : filtering
      ? [
          ...options.filter((o) => picked.includes(o.id)),
          ...filterSpellRows(spellRows, query, level)
            .filter((r) => !picked.includes(r.id))
            .map((r) => ({ id: r.id, label: r.name })),
        ]
      : options;
  const levelName = (n: number) =>
    n === 0 ? t("spells.cantrip") : t("spells.level", { level: n });
  // A wide screen's list of named rows opens its side card on the first option, its row
  // marked (BG3's inspect panel on the highlighted entry): no hover needed. Chips have no
  // row to mark, so their card opens on a tap, a focus or a hover.
  const inspectedId =
    focus ?? picked[0] ?? (wide && kind && !chips ? (shown[0]?.id ?? null) : null);
  const card = kind && inspectedId ? optionInfo(kind, inspectedId, locale) : null;
  // Hover reads an option on a wide screen (BG3's tooltip); a tap reads it on a phone.
  const reads = (id: string) => ({
    onMouseEnter: wide && kind ? () => setFocus(id) : undefined,
    onFocus: kind ? () => setFocus(id) : undefined,
  });
  const toggle = (id: string) => {
    onToggle(id);
    if (kind) setFocus(id);
  };
  const names = new Map(options.map((o) => [o.id, o.label]));
  // «Scelte: 1 di 2», D&D Beyond's builder counter: told apart when still owed.
  const cap =
    count !== undefined && count > 0 ? (
      <p
        className="f-help f-slots-cap"
        data-state={picked.length >= count ? "done" : "owed"}
      >
        {t("spells.pick.slots", {
          picked: String(Math.min(picked.length, count)),
          count: String(count),
        })}
      </p>
    ) : null;
  const chipRow = (
    <div
      className="f-chips"
      role="group"
      aria-label={label}
      // every option has its numbers: a phone lines them up as rows to compare
      data-numbered={shown.length > 0 && shown.every((o) => o.note) ? "" : undefined}
    >
      {shown.map((o) => (
        <span key={o.id} {...reads(o.id)}>
          <Chip
            pressed={picked.includes(o.id)}
            description={o.note}
            disabled={o.disabled}
            onClick={() => toggle(o.id)}
          >
            {o.label}
          </Chip>
        </span>
      ))}
    </div>
  );
  // BG3's spellbook: one row per spell level (T, I, II…); other kinds one row.
  const groups: [number | null, PickOption[]][] = spells
    ? [...new Set(shown.map((o) => byId.get(o.id)?.level ?? 0))]
        .sort((a, b) => a - b)
        .map((lv) => [lv, shown.filter((o) => (byId.get(o.id)?.level ?? 0) === lv)])
    : [[null, [...shown]]];
  /** One named tile: the art, its name beside it, BG3's selected frame when picked. */
  const slot = (o: PickOption, inPicked = false) => {
    const on = picked.includes(o.id);
    const spell = byId.get(o.id);
    const school = SCHOOL.get(o.id);
    return (
      <Fragment key={o.id}>
        <button
          type="button"
          className="f-slot"
          aria-pressed={on}
          aria-label={o.label}
          aria-describedby={o.note ? `${noteId}-${o.id}` : undefined}
          // the row the card reads (BG3's highlighted entry), told apart from a pick
          data-inspected={(kind && !inPicked && o.id === inspectedId) || undefined}
          onClick={() => toggle(o.id)}
          {...reads(o.id)}
        >
          <span className="f-slot-art" aria-hidden="true">
            {spell && school ? (
              <SpellArt id={o.id} school={school} size="fill" />
            ) : (
              <Art kind={art ?? "feat"} id={o.id} fallback={noArt} />
            )}
          </span>
          {on && (
            <span className="f-slot-tick" aria-hidden="true">
              <Icon name="u-check" />
            </span>
          )}
          {/* the name at every width (critique D7): never an icon alone */}
          <span className="f-slot-n" aria-hidden="true">
            {o.label.replace(/\//g, "/\u200b")}
            {o.note && (
              <span id={`${noteId}-${o.id}`} className="f-slot-note">
                {o.note}
              </span>
            )}
          </span>
        </button>
        {!wide && !inPicked && o.id === inspectedId && inspectCard}
      </Fragment>
    );
  };
  // DDB opens the card in place: on a phone it sits right under the option tapped.
  const inspectCard =
    card && kind && inspectedId ? (
      <Inspect
        key={`${inspectedId}:${String(wide)}`}
        card={card}
        art={
          kind === "spell" && SCHOOL.get(inspectedId) ? (
            <SpellArt
              id={inspectedId}
              school={SCHOOL.get(inspectedId) ?? "evocation"}
              size="lg"
            />
          ) : CARD_ART[kind] ? (
            <span className="f-spellart" data-size="lg">
              <Art kind={CARD_ART[kind] ?? "feat"} id={inspectedId} fallback={noArt} />
            </span>
          ) : null
        }
        open={wide}
      />
    ) : null;
  return (
    <>
      {(filtering || byName) && (
        <div className="f-lvl-tools">
          {/* The compendium's search box: an icon, the hint inside the field. */}
          <label className="f-srch">
            <Icon name="u-search" />
            <input
              type="search"
              autoComplete="off"
              value={query}
              placeholder={searchText}
              aria-label={searchText}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {levels.length > 1 && (
            // one row that scrolls sideways on a phone (D&D Beyond's spell-level filter)
            <Filters label={t("spells.pick.byLevel")}>
              <Chip pressed={level === null} onClick={() => setLevel(null)}>
                {t("common.all")}
              </Chip>
              {levels.map((n) => (
                <Chip
                  key={n}
                  pressed={level === n}
                  onClick={() => setLevel(level === n ? null : n)}
                >
                  {levelName(n)}
                </Chip>
              ))}
            </Filters>
          )}
        </div>
      )}
      {/* BG3 shows the inspect card beside the list: a side column on a wide screen. */}
      {/* The side column is always there for named rows on a wide screen: a card appearing
          on hover would shift the grid under the pointer. Chips read their card under
          them instead, so no empty column waits beside them. */}
      <div
        className="f-pick"
        data-inspect={!chips && (card || (wide && kind)) ? "" : undefined}
      >
        {chips ? (
          <div className="f-slotbook">
            {cap}
            {chipRow}
          </div>
        ) : (
          <div className="f-slotbook" role="group" aria-label={label}>
            {cap}
            {count !== undefined && count > 1 && (
              // BG3's learned row: the picks so far, then empty slots up to the count.
              // A one-pick list (a subclass) shows its pick ticked in the list alone.
              <div className="f-slotrow f-slotrow-picked">
                {/* The spellbook's icon for spells; other picks need none. */}
                {spells && (
                  <span className="f-slotrow-l" aria-hidden="true">
                    {createElement(FolioBookIcon)}
                  </span>
                )}
                <div className="f-slots-run">
                  {picked.map((id) => slot({ id, label: names.get(id) ?? id }, true))}
                  {Array.from({ length: Math.max(0, count - picked.length) }, (_, n) => (
                    <span key={`empty-${String(n)}`} className="f-slot" data-empty="" />
                  ))}
                </div>
              </div>
            )}
            {groups.map(([lv, items]) => (
              <div key={String(lv)} className="f-slotrow">
                {lv !== null && groups.length > 1 && (
                  <span className="f-slotrow-l" title={levelName(lv)}>
                    {lv === 0 ? "T" : ROMAN[lv]}
                  </span>
                )}
                <div className="f-slots-run">{items.map((o) => slot(o))}</div>
              </div>
            ))}
          </div>
        )}
        {(wide || chips) && inspectCard}
      </div>
    </>
  );
}

/** The option read last: art, subtitle, effect, «In breve», chips, the text. */
function Inspect({
  card,
  art,
  open,
}: {
  card: NonNullable<ReturnType<typeof optionInfo>>;
  art: ReactNode;
  /** The full text starts open (the wide screen's side card). */
  open: boolean;
}) {
  const { t } = useTranslation();
  const [full, setFull] = useState(open);
  // The wide card scrolls inside: its cut bottom fades, so the text never just stops
  // mid-line (audit #1487); the fade goes once the end is in view.
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !open) return;
    const mark = () => {
      el.dataset.more = String(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
    };
    mark();
    el.addEventListener("scroll", mark, { passive: true });
    const seen = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(mark);
    seen?.observe(el);
    return () => {
      el.removeEventListener("scroll", mark);
      seen?.disconnect();
    };
  }, [open, card]);
  return (
    <article ref={ref} className="f-lvl-inspect" aria-live="polite">
      {art}
      <div>
        <h3>{tieLast(card.name)}</h3>
        <p className="f-row-s">{card.sub}</p>
        {card.effect && <p className="f-lvl-effect">{card.effect}</p>}
        {card.gist && (
          <p className="f-lvl-gist">
            <span className="f-lbl">{t("levelUp.screen.gist")}</span>
            {tieLast(card.gist)}
          </p>
        )}
        {card.chips.length > 0 && (
          <p className="f-lvl-facts">
            {card.chips.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </p>
        )}
        {card.text &&
          (open ? (
            <BlockMarkdown className="f-prose" text={tieTails(card.text, 3)} />
          ) : (
            <>
              <Button kind="quiet" aria-expanded={full} onClick={() => setFull(!full)}>
                {full ? t("common.showLess") : t("levelUp.screen.readAll")}
              </Button>
              {full && <BlockMarkdown className="f-prose" text={tieTails(card.text)} />}
            </>
          ))}
      </div>
    </article>
  );
}
