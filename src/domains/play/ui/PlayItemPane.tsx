/**
 * The Play inventory's two panes (#1230), on D&D Beyond's model (Pattern source: its
 * sheet opens an item's pane from the row, with the item's details and Quantity, and
 * the coins' «Manage Coin» pane from the coin total).
 *
 * - The item pane: what it is (its line, the weight, the cost, a homebrew item's
 *   notes), how many (a stepper that never
 *   goes below 1), on or off for armor and wearable items, attunement, and «Rimuovi»
 *   with its undo; a priced catalogue item also sells, one at a time, for half its
 *   price (the classic's `sellItem`; BG3's trade shows the price on the button). A
 *   read-only sheet (a shared link, the DM's view) shows the details alone.
 * - «Personalizza» (D&D Beyond's Customize), on request: the classic card's edits.
 * - The coin pane: the total in gold, each coin with what it is worth, and one adjust
 *   row (a field per coin) that adds or takes in one move, undoable. A coin never
 *   goes below 0.
 *
 * Both write through the shared inventory moves, the same ones the classic sheet uses.
 */
import { Fragment, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { highlightRulesText } from "@/components/shared/highlightRulesText";
import { InlineMarkdown } from "@/components/shared/InlineMarkdown";
import { RuleWord } from "@/components/shared/RuleWord";
import { weaponChipTerm } from "@/components/shared/weapon-chip-term";
import { signed } from "@/domains/creation/creation-view";
import type { PlayInventoryView, PlayItem } from "@/domains/play/play-inventory-view";
import {
  adjustCoins,
  deleteItem,
  setItemQuantity,
  toggleEquipped,
  updateItemField,
} from "@/features/character/inventory-commands";
import { sellItem } from "@/features/character/center/purchase-offer";
import type { Locale } from "@/lib/locale";
import { coinsText } from "@/lib/play/purchase";
import type { WeaponChipVM } from "@/lib/views/weapon-facts-view";
import { formatWeight } from "@/lib/utils";
import { Button, Chip, Dialog, Field, Stepper, TextArea } from "@/ui";

import { PlayAttuneRow } from "./PlayAttune";

const COINS = ["pp", "gp", "ep", "sp", "cp"] as const;
type Coin = (typeof COINS)[number];
/** What one coin is worth in gold (SRD: 1 pp = 10 gp, 1 gp = 2 ep = 10 sp = 100 cp). */
const IN_GP: Record<Coin, number> = { pp: 10, gp: 1, ep: 0.5, sp: 0.1, cp: 0.01 };

export function PlayItemPane({
  item,
  locale,
  readonly,
  onClose,
}: {
  item: PlayItem;
  locale: Locale;
  readonly: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [customizing, setCustomizing] = useState(false);
  const { list, idx } = item.source;
  const { attack, line } = item;
  // D&D Beyond's subtitle under the name: «Wondrous item, uncommon (requires
  // attunement)»
  const subtitle = item.magic
    ? [
        t(`magicItems.type_${item.magic.type}`),
        item.magic.rarity ? t(`magicItems.rarity_${item.magic.rarity}`) : null,
        item.attune ? t("magicItems.attunementRequired") : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;
  // «l'uno» only when there are several
  const several = item.quantity > 1;
  const damageOf = (dice: string) =>
    attack ? `${dice} ${t(`srd.damage_${attack.damageType}`)}` : dice;
  // each property and mastery opens its rule (the classic sheet's glossed chips)
  const glossed = (chips: WeaponChipVM[]) =>
    chips.map((chip, i) => {
      const term = weaponChipTerm(chip);
      return (
        <Fragment key={`${chip.kind}:${chip.label}`}>
          {i > 0 && ", "}
          {term ? (
            <RuleWord term={term} title={chip.label}>
              {chip.label}
            </RuleWord>
          ) : (
            chip.label
          )}
        </Fragment>
      );
    });
  const facts: [label: string, value: ReactNode][] = [];
  if (attack) {
    facts.push([
      t("play.inv.toHit"),
      [signed(attack.toHit), attack.proficient ? null : t("play.inv.untrained")]
        .filter(Boolean)
        .join(" · "),
    ]);
    if (attack.range) facts.push([t("spells.range"), attack.range]);
    if (attack.twoHanded) {
      facts.push(
        [t("equipment.damageOneHanded"), damageOf(attack.damage)],
        [t("equipment.damageTwoHanded"), damageOf(attack.twoHanded)]
      );
    } else {
      facts.push([t("equipment.damage"), damageOf(attack.damage)]);
    }
    const properties = [
      ...(attack.category ? [attack.category] : []),
      ...attack.properties,
    ];
    if (properties.length > 0) {
      facts.push([t("equipment.properties"), glossed(properties)]);
    }
    if (attack.mastery.length > 0) {
      facts.push([t("play.hit.mastery"), glossed(attack.mastery)]);
    }
  }
  // anything else names its one number at the table
  if (line?.kind === "ac") facts.push([t("character.armorClass"), String(line.base)]);
  if (line?.kind === "ac-bonus") {
    facts.push([t("character.armorClass"), signed(line.bonus)]);
  }
  if (line?.kind === "heal") facts.push([t("combat.heal"), line.dice]);
  if (line?.kind === "charges") {
    facts.push([t("equipment.charges"), `${String(line.current)}/${String(line.max)}`]);
  }
  if (item.stealthDisadvantage) {
    facts.push([t("equipment.stealth"), t("common.disadvantage")]);
  }
  if (item.weight > 0) {
    const weight = formatWeight(item.weight, locale);
    facts.push([
      t("equipment.weight"),
      several ? t("play.inv.weightEach", { weight }) : weight,
    ]);
  }
  if (item.cost) {
    const cost = t(`equipment.coinAmount.${item.cost.unit}`, {
      amount: item.cost.amount,
    });
    facts.push([t("equipment.cost"), several ? t("play.inv.costEach", { cost }) : cost]);
  }
  const equipChip = item.equip ? (
    <Chip
      pressed={item.equip.equipped}
      onClick={() => toggleEquipped(idx, t, { name: item.name })}
    >
      {t(item.equip.equipped ? "equipment.equipped" : "equipment.equip")}
    </Chip>
  ) : null;
  return (
    <Dialog
      open
      onClose={onClose}
      color="res"
      title={item.name}
      closeLabel={t("common.close")}
      actions={
        readonly ? undefined : (
          <>
            <Button
              kind="quiet"
              icon="u-delete"
              onClick={() => {
                deleteItem(list, idx, item.name, t);
                onClose();
              }}
            >
              {t("play.inv.removeItem")}
            </Button>
            {/* BG3's trade: the price on the button; one of a stack at a time */}
            {item.saleCp > 0 && (
              <Button
                kind="ghost"
                title={t("equipment.sellHint")}
                onClick={() => {
                  sellItem(list, idx, item.name, t);
                  // the last one left the sheet: its row index is gone
                  if (item.quantity <= 1) onClose();
                }}
              >
                {t("equipment.sell", { price: coinsText(item.saleCp, t) })}
              </Button>
            )}
          </>
        )
      }
    >
      <div className="f-stack">
        {subtitle && <p className="f-help">{subtitle}</p>}
        {facts.length > 0 && (
          <dl className="f-facts">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="f-lbl">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="f-field">
          <span className="f-lbl">{t("common.quantity")}</span>
          {readonly ? (
            <b>{item.quantity}</b>
          ) : (
            <Stepper
              value={item.quantity}
              min={1}
              max={999}
              label={t("common.quantity")}
              less={t("play.inv.oneLess")}
              more={t("play.inv.oneMore")}
              onChange={(n) => setItemQuantity(list, idx, n)}
            />
          )}
        </div>
        {!readonly &&
          (item.attune ? (
            // wearing it and attuning to it are one row of choices
            <PlayAttuneRow attune={item.attune} name={item.name} locale={locale}>
              {equipChip}
            </PlayAttuneRow>
          ) : (
            equipChip && <div className="f-chips">{equipChip}</div>
          ))}
        {item.own.notes && !customizing && (
          <p className="f-item-notes">{item.own.notes}</p>
        )}
        {/* D&D Beyond's «Customize»: the row's own name, numbers and notes, on request */}
        {!readonly && (
          <div className="f-chips">
            <Chip expanded={customizing} onClick={() => setCustomizing(!customizing)}>
              {t("common.customize")}
            </Chip>
          </div>
        )}
        {!readonly && customizing && <ItemCustomize item={item} />}
        {/* the rules text last, under the controls: a long magic item never pushes
            them off a phone */}
        {item.description && (
          <InlineMarkdown
            text={item.description}
            className="f-cmp-prose"
            highlight={highlightRulesText(locale, { tappable: true })}
          />
        )}
        {item.notes && <p className="f-item-notes">{item.notes}</p>}
      </div>
    </Dialog>
  );
}

/**
 * The classic card's edit fields, written through the same `updateItemField` when a
 * box loses focus: a homebrew row's name (emptied, it keeps the old one) and a
 * homebrew weapon's damage die (emptied, 1d8) and attack ability; every row's notes.
 */
function ItemCustomize({ item }: { item: PlayItem }) {
  const { t } = useTranslation();
  const { list, idx } = item.source;
  const { homebrew, weapon, notes } = item.own;
  const write = (field: string, value: string) =>
    updateItemField(list, idx, field, value);
  return (
    <div className="f-stack">
      {homebrew && (
        <Field
          label={t("common.name")}
          defaultValue={item.name}
          autoComplete="off"
          onBlur={(e) => write("name", e.target.value.trim() || item.name)}
        />
      )}
      {weapon && (
        <>
          <Field
            label={t("play.inv.damageDie")}
            defaultValue={weapon.damageDie}
            autoComplete="off"
            placeholder="1d8"
            onBlur={(e) => write("damageDie", e.target.value.trim() || "1d8")}
          />
          <div className="f-field">
            <span className="f-lbl">{t("play.inv.attackAbility")}</span>
            <div className="f-chips">
              {(["STR", "DEX"] as const).map((ability) => (
                <Chip
                  key={ability}
                  pressed={weapon.attackStat === ability}
                  onClick={() => write("attackStat", ability)}
                >
                  {t(`abilities.${ability}`)}
                </Chip>
              ))}
            </div>
          </div>
        </>
      )}
      <TextArea
        label={t("play.inv.notes")}
        defaultValue={notes}
        placeholder={t("common.notesPlaceholder")}
        rows={2}
        onBlur={(e) => write("notes", e.target.value)}
      />
    </div>
  );
}

export function PlayCoinPane({
  coins,
  locale,
  readonly,
  onClose,
}: {
  coins: PlayInventoryView["coins"];
  locale: Locale;
  readonly: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Record<Coin, string>>({
    pp: "",
    gp: "",
    ep: "",
    sp: "",
    cp: "",
  });
  const amounts = COINS.map(
    (c) => [c, Math.max(0, Math.floor(Number(draft[c]) || 0))] as const
  );
  const any = amounts.some(([, n]) => n > 0);
  const total = COINS.reduce((sum, c) => sum + coins[c] * IN_GP[c], 0);
  const listed = amounts
    .filter(([, n]) => n > 0)
    .map(([c, n]) => `${String(n)} ${t(`equipment.currencyAbbr.${c}`)}`)
    .join(", ");
  const move = (sign: 1 | -1) => {
    const delta = Object.fromEntries(
      amounts.filter(([, n]) => n > 0).map(([c, n]) => [c, sign * n])
    );
    if (
      adjustCoins(
        delta,
        t(sign > 0 ? "play.coins.addedToast" : "play.coins.takenToast", { coins: listed })
      )
    ) {
      setDraft({ pp: "", gp: "", ep: "", sp: "", cp: "" });
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      color="res"
      title={t("common.coins")}
      closeLabel={t("common.close")}
      actions={
        readonly ? undefined : (
          <>
            <Button kind="ghost" disabled={!any} onClick={() => move(-1)}>
              {t("play.coins.take")}
            </Button>
            <Button kind="primary" disabled={!any} onClick={() => move(1)}>
              {t("common.add")}
            </Button>
          </>
        )
      }
    >
      <div className="f-stack">
        <p className="f-help">
          {t("play.coins.total", {
            gp: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(total),
          })}
        </p>
        <ul className="f-coin-list">
          {COINS.map((c) => (
            <li key={c}>
              <span className="f-coin" data-coin={c}>
                <b>{coins[c]}</b> {t(`equipment.currencyAbbr.${c}`)}
              </span>
              {c !== "gp" && <span className="f-quiet">{t(`play.coins.rate.${c}`)}</span>}
            </li>
          ))}
        </ul>
        {!readonly && (
          <div className="f-field">
            <span className="f-lbl">{t("play.coins.adjust")}</span>
            <div className="f-coin-inputs">
              {COINS.map((c) => (
                <Field
                  key={c}
                  label={t(`equipment.currencyAbbr.${c}`)}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={draft[c]}
                  onChange={(e) => setDraft({ ...draft, [c]: e.target.value })}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
