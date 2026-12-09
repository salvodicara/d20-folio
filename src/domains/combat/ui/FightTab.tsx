/**
 * The campaign's Scontro tab (approved prototype camp-fight / camp-fight-idle) on the
 * owner's combat lifecycle: the first roll starts a fight, anyone passes or steps back a
 * turn, ends it and reopens it, each with its undo. While a fight runs: the initiative
 * list with the round always in sight and whose turn it is (the engine's order, frozen
 * once turns begin), and what has happened so far. Otherwise: how a fight starts, the
 * last fight to reopen, and the past fights from the play logs.
 */
import { useEffectsOnParty } from "@/features/campaigns/effects-on-party";
import { Fragment, lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import type { PartyChip } from "@/domains/campaign/party-rows-view";
import { fightControls, type FightControls } from "@/domains/combat/fight-controls";
import { fightRows } from "@/domains/combat/fight-rows-view";
import { satOutIds, sitOutControl } from "@/domains/combat/fight-participation";
import { useCampaignStore } from "@/features/campaigns/campaignStore";
import { pastFights } from "@/domains/combat/past-fights-view";
import { ActionRepeatSaves } from "@/domains/combat/ui/ActionRepeatSaves";
import { monsterSpellDc } from "@/domains/combat/monster-zones-view";
import { MonsterZoneCast, MonsterZoneHits } from "@/domains/combat/ui/MonsterZones";
import { getMonster } from "@/data/monsters";
import { RepeatSavePrompts } from "@/domains/combat/ui/RepeatSavePrompt";
import { NextAttackNotes } from "@/domains/combat/ui/NextAttackNote";
import { FightFoot } from "@/domains/combat/ui/FightFoot";
import { FightLine, type FightLineDm } from "@/domains/combat/ui/FightLine";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useActsAsDm } from "@/domains/campaign/dm-access";
import { DmHitDialog } from "@/domains/combat/ui/DmHitDialog";
import { useMonsterUses } from "@/domains/combat/ui/use-monster-uses";
import { useMonsterActions } from "@/domains/combat/ui/use-monster-actions";
import { useEndFight } from "@/domains/combat/ui/use-end-fight";
import { InitiativeDialog } from "@/domains/combat/ui/InitiativeDialog";
import { initiativePlace, lineNeighbourPlace } from "@/domains/combat/initiative-edit";
import { useMonsterCard } from "@/domains/combat/ui/use-monster-card";
import { dmTargets, planDmHit } from "@/domains/combat/dm-hit-plan";
import type { FightRow } from "@/domains/combat/fight-rows-view";
import { RollDialog } from "@/domains/combat/ui/FightActions";
import { partyBonuses } from "@/domains/combat/party-bonuses";
import { FightFeed } from "@/domains/combat/ui/FightFeed";
import { alertSwapAllies, withSwappedInitiatives } from "@/domains/combat/alert-swap";
import { alertSwapMove } from "@/features/campaigns/combat-lifecycle-io";
import { characterHoldsFeat } from "@/lib/character-build";
import { useTurnAdvanceShortcut } from "@/hooks/useTurnAdvanceShortcut";
import {
  dmMoves,
  moves,
  useEndedCombat,
  useFightMove,
  type Toaster,
} from "@/domains/combat/ui/fight-moves";
import { sessionNumbers } from "@/domains/chronicle/diary-view";
import { isAttached, missingRollers } from "@/features/campaigns/combat-lifecycle";
import { encounterRollFor } from "@/lib/play/encounter";
import { buildEncounterView, type PcLive } from "@/features/campaigns/encounter-view";
import { derivePcLive, hydrateMemberDoc } from "@/features/campaigns/party-stats";
import { useMemberCharacterDocs } from "@/features/campaigns/useMemberCharacterDocs";
import { usePartyCombatStates } from "@/features/campaigns/usePartyCombatStates";
import { useSessionReports } from "@/features/campaigns/useSessionReports";
import type { Locale } from "@/lib/locale";
import { buildReport, foldSession } from "@/lib/session-log";
import { concentrationLabel } from "@/lib/views/concentration-label";
import { useAuthStore } from "@/stores/authStore";
import type { CampaignDoc, EncounterState } from "@/types/campaign";
import { Button, Panel } from "@/ui";

// The add-monsters sheet carries the bestiary: it loads when the DM opens it.
const AddMonstersDialog = lazy(() =>
  Promise.all([
    import("@/domains/combat/ui/AddMonstersDialog"),
    import("@/i18n").then((i) => i.ensureSrdKind("monster")),
  ]).then(([m]) => ({ default: m.AddMonstersDialog }))
);

export function FightTab({
  campaign,
  locale,
  onToast,
}: {
  campaign: CampaignDoc;
  locale: Locale;
  onToast: Toaster;
}) {
  const { t } = useTranslation();
  const uid = useAuthStore((s) => s.user?.uid);
  const isDm = useActsAsDm(campaign);
  const encounter = campaign.encounter ?? null;
  const now = useMinute();
  const ended = useEndedCombat(campaign.id);
  const party = useParty(campaign, encounter, locale);
  const move = useFightMove(onToast);
  const [rolling, setRolling] = useState(false);
  if (!uid) return null;
  const myId = `pc-${uid}`;
  const controls = fightControls(
    encounter,
    ended,
    {
      uid,
      isDm,
      hasCharacter: isAttached(campaign.memberDetails[uid]),
      rolled: campaign.encounterInit?.[uid] != null,
      satOut: !!campaign.encounterSkipped?.[uid],
      missing: missingRollers({ ...campaign, encounter }).length,
    },
    now
  );
  const bonuses = partyBonuses(party.pcs);
  const roll = rolling && (
    <RollDialog
      // Null until the party's sheets are read: the roll orders the fight by everyone's
      // bonus and reports its total, so it waits for them (rehearsal, 2026-11-13).
      bonus={party.ready ? (bonuses[myId] ?? 0) : null}
      onClose={() => setRolling(false)}
      onRoll={(d20) =>
        move(
          moves.roll(campaign.id, uid, d20, bonuses),
          t("fight.rollDone", { total: d20 + (bonuses[myId] ?? 0) })
        )
      }
    />
  );
  const actions = {
    roll: () => setRolling(true),
    pass: () =>
      move(
        moves.pass(campaign.id, uid, isDm, encounter?.currentCombatantId ?? null),
        t("fight.passDone")
      ),
    back: () =>
      move(
        moves.back(campaign.id, uid, isDm, encounter?.currentCombatantId ?? null),
        t("fight.backDone")
      ),
    end: (reason?: FightControls["suggestEnd"]) =>
      move(moves.end(campaign.id, reason ?? undefined), t("fight.endDone")),
    reopen: () => move(moves.reopen(campaign.id), t("fight.reopenDone")),
    rollMissing: () =>
      move(moves.rollMissing(campaign.id, uid, bonuses), t("fight.rollMissingDone")),
  };
  return (
    <>
      {encounter ? (
        <LiveFight
          campaign={campaign}
          encounter={encounter}
          party={party}
          controls={controls}
          actions={actions}
          isDm={isDm}
          uid={uid}
          locale={locale}
          onToast={onToast}
        />
      ) : (
        <IdleFight campaign={campaign} controls={controls} actions={actions} />
      )}
      {roll}
    </>
  );
}

/** The time, refreshed every minute: enough for "nobody has touched the fight for an hour". */
function useMinute(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

interface Actions {
  roll: () => void;
  rollMissing: () => void;
  pass: () => void;
  back: () => void;
  end: (reason?: FightControls["suggestEnd"]) => void;
  reopen: () => void;
}

function LiveFight({
  campaign,
  encounter,
  party,
  controls,
  actions,
  isDm,
  uid,
  locale,
  onToast,
}: {
  campaign: CampaignDoc;
  encounter: EncounterState;
  party: Party;
  controls: FightControls;
  actions: Actions;
  isDm: boolean;
  uid: string;
  locale: Locale;
  onToast: Toaster;
}) {
  const { t } = useTranslation();
  const view = useMemo(
    () => buildEncounterView(encounter, party.pcs, isDm),
    [encounter, party.pcs, isDm]
  );
  // After an Alert swap each of the pair shows the other's number (the rule swaps them).
  const rows = fightRows(
    withSwappedInitiatives(view.rows, encounter.initiativeSwaps),
    view.currentId,
    party.concentration,
    locale,
    satOutIds(encounter, campaign.encounterSkipped)
  );
  // A hero sits out or comes back in (the classic's own write), with its undo: the
  // player for their own hero, the DM for any (Foundry's tracker, BG3's party).
  const me = { uid, isDm };
  const sitOut = (row: FightRow) => {
    const id = row.ids[0] ?? "";
    const control = sitOutControl(campaign, id, me);
    if (!control) return;
    control.toggle();
    onToast(
      t(control.satOut ? "fight.rejoinDone" : "fight.sitOutDone", { name: row.name }),
      () => {
        const live = useCampaignStore.getState().campaign;
        if (live) sitOutControl(live, id, me)?.toggle();
      }
    );
  };
  const mine = rows.find((row) => row.ids[0] === `pc-${uid}`);
  const suggest = controls.suggestEnd;
  // a phone keeps the turn's actions in one sticky bar at the thumb (#1501)
  const phone = useMediaQuery("(max-width: 640px)");
  // The DM's arrow keys pass the turn (→) and step it back (←), as on the classic screen.
  useTurnAdvanceShortcut({
    enabled: isDm && controls.pass,
    empty: encounter.combatants.length === 0,
    onNext: actions.pass,
    onPrev: controls.back ? actions.back : () => {},
  });
  const dm = useDmTools(
    campaign,
    encounter,
    view.rows,
    rows,
    uid,
    isDm,
    locale,
    onToast,
    // every hero's bonus: a typed d20 re-sorts them all before turns begin
    partyBonuses(party.pcs),
    party.alert,
    sitOut
  );
  // The DM's limited uses (Recharge, N/Day, legendary) under each monster line.
  const uses = useMonsterUses(campaign.id, encounter, uid, locale, onToast);
  // ...and its printed actions and traits (the classic one-tap monster actions).
  const acts = useMonsterActions(campaign.id, encounter, view.rows, uid, locale, onToast);
  // The DM ends with the write-up first (classic parity); anyone else ends at once.
  const writeUp = useEndFight(
    campaign,
    encounter,
    uid,
    isDm,
    locale,
    onToast,
    actions.end
  );
  const endFight = writeUp.end;
  // The monster whose turn it is: the DM may cast an area spell for it, from the head.
  const monsterTurn =
    isDm && encounter.currentCombatantId
      ? encounter.combatants.find(
          (c) => c.id === encounter.currentCombatantId && c.kind === "monster"
        )
      : undefined;
  return (
    <div className="f-split">
      <div className="f-stack">
        {suggest && (
          <div className="f-note f-suggest" role="status">
            <span>{t(`fight.suggest.${suggest}`)}</span>
            <Button onClick={() => endFight(suggest)}>{t("fight.end")}</Button>
          </div>
        )}
        <Panel
          color="ini"
          title={t("fight.listTitle", { round: encounter.round })}
          aside={
            isDm ? (
              <Button kind="quiet" icon="u-add" onClick={dm.openAdd}>
                {t("fight.dm.addMonsters")}
              </Button>
            ) : (
              t("fight.fighters", { count: view.rows.length })
            )
          }
          className="f-fight-pn"
          foot={
            <FightFoot
              phone={phone}
              controls={controls}
              actions={{
                pass: actions.pass,
                back: actions.back,
                roll: actions.roll,
                rollMissing: actions.rollMissing,
                end: () => endFight(),
              }}
              // the player's own hero (the DM's DMPC too) sits out or comes back in
              {...(mine
                ? {
                    more: [
                      {
                        key: "sitOut",
                        label: t(mine.satOut ? "fight.rejoin" : "fight.sitOut"),
                        run: () => sitOut(mine),
                      },
                    ],
                  }
                : {})}
            />
          }
        >
          {rows.map((row) => (
            <Fragment key={row.ids.join("+")}>
              <FightLine
                row={row}
                dm={dm.line(row)}
                {...(row.satOut && sitOutControl(campaign, row.ids[0] ?? "", me)
                  ? { onRejoin: () => sitOut(row) }
                  : {})}
                // the line's own tools, under its name (Foundry's and D&D Beyond's
                // encounter rows): the DM's printed actions and the limited uses, then the
                // area spell on the monster's turn
                action={
                  (isDm || monsterTurn) && (
                    <>
                      {isDm && acts.stripFor(row.ids)}
                      {isDm && uses.stripFor(row.ids)}
                      {monsterTurn && row.ids.includes(monsterTurn.id) && (
                        <MonsterZoneCast
                          campaignId={campaign.id}
                          monsterId={monsterTurn.id}
                          monsterName={
                            view.rows.find((r) => r.id === monsterTurn.id)?.name ?? ""
                          }
                          defaultDc={monsterSpellDc(
                            monsterStatBlockOf(encounter, monsterTurn.id)
                          )}
                          locale={locale}
                          onToast={onToast}
                        />
                      )}
                    </>
                  )
                }
              />
              <RepeatSavePrompts targetIds={row.ids} locale={locale} />
              {/* a monster's own next attack roll with Disadvantage (Ray of
                  Enfeeblement on a success, Sap): the DM spends it when rolling */}
              {isDm && (
                <NextAttackNotes
                  campaignId={campaign.id}
                  effectOps={encounter.effectOps}
                  targetIds={row.ids.filter(
                    (id) => view.rows.find((r) => r.id === id)?.kind === "monster"
                  )}
                  nameOf={(id) => view.rows.find((r) => r.id === id)?.name ?? ""}
                  locale={locale}
                />
              )}
              {/* zones the DM's monsters cast: their turn questions, and casting one */}
              {isDm && (
                <MonsterZoneHits
                  campaignId={campaign.id}
                  casterIds={row.ids}
                  rows={view.rows}
                  locale={locale}
                  onToast={onToast}
                />
              )}
              {/* the monster whose turn it is may spend its action to repeat a save */}
              {isDm &&
                encounter.currentCombatantId &&
                row.ids.includes(encounter.currentCombatantId) &&
                encounter.combatants.some(
                  (c) => c.id === encounter.currentCombatantId && c.kind === "monster"
                ) && (
                  <ActionRepeatSaves
                    campaignId={campaign.id}
                    effectOps={encounter.effectOps}
                    targetId={encounter.currentCombatantId}
                    locale={locale}
                  />
                )}
            </Fragment>
          ))}
        </Panel>
        <p className="f-quiet">{t("fight.anyonePasses")}</p>
        {dm.dialogs}
        {isDm && acts.dialog}
        {writeUp.dialog}
      </div>
      <FightFeed
        campaign={campaign}
        encounter={encounter}
        isDm={isDm}
        uid={uid}
        locale={locale}
        onToast={onToast}
      />
    </div>
  );
}

/**
 * The DM's tools on the live fight (owner's blocker, 2026-11-07): «Aggiungi mostri» in
 * the list's head, and «Danni e cure» from a tap on a line's HP (D&D Beyond's tracker;
 * the owner's pick, 2026-11-08). A group line brings all its creatures, each droppable.
 */
function useDmTools(
  campaign: CampaignDoc,
  encounter: EncounterState,
  fighters: ReturnType<typeof buildEncounterView>["rows"],
  /** The list's lines in turn order (a group is one line). */
  lines: readonly FightRow[],
  uid: string,
  isDm: boolean,
  locale: Locale,
  onToast: Toaster,
  /** Every hero's initiative bonus (the planner re-sorts them all on a roll). */
  bonuses: Readonly<Record<string, number>>,
  /** The heroes with the Alert feat. */
  alert: ReadonlySet<string>,
  /** A hero sits the fight out (the DM may, for any hero). */
  sitOut: (row: FightRow) => void
) {
  const { t } = useTranslation();
  const move = useFightMove(onToast);
  const [hitting, setHitting] = useState<readonly string[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [initFor, setInitFor] = useState<FightRow | null>(null);
  const targets = hitting ? dmTargets(fighters, hitting) : [];
  // The «Iniziativa» dialog's line: a hero's d20, and «Su» / «Giù» once the order
  // stands (before turns begin the numbers decide it).
  const hero =
    initFor?.kind === "pc" ? fighters.find((f) => f.id === initFor.ids[0]) : undefined;
  const settled = !encounter.clock || encounter.clock.turnsBegun;
  // An Alert hero who has rolled may swap places with a willing ally (2024 rule).
  const swapAllies =
    hero && hero.initiative !== null && alert.has(hero.id)
      ? alertSwapAllies(fighters, hero.id).flatMap((id) => {
          const ally = fighters.find((f) => f.id === id);
          return ally ? [ally] : [];
        })
      : [];
  const placeFor = (dir: "up" | "down") =>
    initFor && settled
      ? lineNeighbourPlace(encounter.order ?? [], lines, initFor.ids, dir)
      : null;
  const up = placeFor("up");
  const down = placeFor("down");
  const reorder = (place: { beforeId: string | null }) =>
    initFor &&
    move(
      dmMoves.reorder(campaign.id, uid, initFor.ids, place.beforeId),
      t("fight.dm.movedDone", { name: initFor.name })
    );
  const card = useMonsterCard(
    campaign.id,
    campaign.encounter as EncounterState,
    uid,
    locale,
    onToast
  );
  const line = (row: FightRow): FightLineDm | undefined => {
    if (!isDm) return undefined;
    const members = fighters.filter((f) => row.ids.includes(f.id));
    const hp = members.reduce(
      (sum, f) => ({ current: sum.current + f.currentHp, max: sum.max + f.maxHp }),
      { current: 0, max: 0 }
    );
    const label = t("fight.dm.hpFor", { name: row.name });
    // one AC for the line, or none when its creatures differ
    const acs = new Set(members.map((f) => f.ac));
    const [onlyAc] = [...acs];
    return {
      hp,
      ac: acs.size === 1 && onlyAc !== undefined && onlyAc > 0 ? onlyAc : null,
      label,
      onHp: () => setHitting(row.ids),
      // a monster's number, or a hero's d20 for a player without the app
      onInit: () => setInitFor(row),
      initLabel: t("fight.dm.initTitle", { name: row.name }),
    };
  };
  const dialogs = isDm && (
    <>
      {hitting && targets.length > 0 && (
        <DmHitDialog
          targets={targets}
          locale={locale}
          onClose={() => setHitting(null)}
          onCard={(target) => {
            setHitting(null);
            card.open(target.id);
          }}
          onDeathSave={(target, outcome) =>
            target.memberUid &&
            target.characterId &&
            move(
              dmMoves.deathSave(
                campaign.id,
                uid,
                {
                  memberUid: target.memberUid,
                  characterId: target.characterId,
                  maxHp: target.hp.max,
                },
                outcome
              ),
              t(`fight.dm.deathSaveDone.${outcome}`, { name: target.name })
            )
          }
          onHit={(chosenTargets, entry) => {
            move(
              dmMoves.hit(campaign.id, uid, planDmHit(chosenTargets, entry)),
              t(entry.kind === "heal" ? "fight.dm.healDone" : "fight.dm.hitDone", {
                amount: entry.amount,
                count: chosenTargets.length,
              })
            );
          }}
          onTempHp={(monsters, amount) =>
            move(
              dmMoves.tempHp(
                campaign.id,
                uid,
                monsters.map((m) => m.id),
                amount
              ),
              t("fight.dm.tempDone", { amount, count: monsters.length })
            )
          }
          onRemove={(monsters) =>
            move(
              dmMoves.remove(
                campaign.id,
                uid,
                monsters.map((m) => m.id)
              ),
              t("fight.dm.removeDone", { count: monsters.length })
            )
          }
          onShow={(monsters, mark, on) =>
            move(
              dmMoves.show(
                campaign.id,
                uid,
                monsters.map((m) => m.id),
                mark,
                on
              ),
              t(`fight.dm.showDone.${mark}.${on ? "on" : "off"}`, {
                count: monsters.length,
              })
            )
          }
          onCondition={(target, conditionId, active) =>
            move(
              dmMoves.condition(
                campaign.id,
                uid,
                { ...target, maxHp: target.hp.max },
                conditionId,
                active
              ),
              t(active ? "fight.dm.conditionOn" : "fight.dm.conditionOff", {
                name: target.name,
              })
            )
          }
        />
      )}
      {initFor && (
        <InitiativeDialog
          name={initFor.name}
          count={initFor.count}
          value={hero ? (hero.initiativeRoll ?? null) : initFor.initiative}
          {...(hero ? { hero: { bonus: hero.initiativeBonus ?? 0 } } : {})}
          {...(up ? { onUp: () => reorder(up) } : {})}
          {...(initFor.kind === "pc" && !initFor.satOut
            ? { onSitOut: () => sitOut(initFor) }
            : {})}
          {...(down ? { onDown: () => reorder(down) } : {})}
          {...(swapAllies.length > 0 && hero
            ? {
                alertSwap: {
                  allies: swapAllies.map((ally) => ({
                    id: ally.id,
                    label: `${ally.name} · ${String(ally.initiative)}`,
                  })),
                  onSwap: (allyId: string) =>
                    move(
                      () =>
                        alertSwapMove(campaign.id, {
                          uid,
                          sourceId: hero.id,
                          targetId: allyId,
                        }),
                      t("fight.dm.alertSwapDone", {
                        name: hero.name,
                        ally: fighters.find((f) => f.id === allyId)?.name ?? "",
                      })
                    ),
                },
              }
            : {})}
          onClose={() => setInitFor(null)}
          onSave={(value) =>
            hero?.memberUid
              ? move(
                  dmMoves.heroRoll(
                    campaign.id,
                    uid,
                    hero.memberUid,
                    value,
                    bonuses,
                    // the new total re-sorts the line, as a monster's number does
                    initiativePlace(
                      encounter,
                      fighters,
                      initFor.ids,
                      value + (hero.initiativeBonus ?? 0)
                    )
                  ),
                  t("fight.dm.heroRollDone", {
                    name: initFor.name,
                    total: value + (hero.initiativeBonus ?? 0),
                  })
                )
              : move(
                  dmMoves.initiative(
                    campaign.id,
                    uid,
                    initFor.ids,
                    value,
                    initiativePlace(encounter, fighters, initFor.ids, value)
                  ),
                  t("fight.dm.initDone", { name: initFor.name, value })
                )
          }
        />
      )}
      {card.dialog}
      {adding && (
        <Suspense fallback={null}>
          <AddMonstersDialog
            campaign={campaign}
            locale={locale}
            uid={uid}
            onClose={() => setAdding(false)}
            onAdd={(inputs, label) =>
              move(
                dmMoves.add(campaign.id, uid, inputs),
                t("fight.dm.addDone", { label })
              )
            }
          />
        </Suspense>
      )}
    </>
  );
  return { line, dialogs, openAdd: () => setAdding(true) };
}

interface Party {
  pcs: Record<string, PcLive>;
  concentration: Record<string, PartyChip[]>;
  /** Every character's sheet has been read (or failed to): the bonuses are known. */
  ready: boolean;
  /** The heroes with the Alert feat (its Initiative Swap, which the DM performs). */
  alert: ReadonlySet<string>;
}

/** Every character's live facts (the old hub's assembly: their sheet and combat state
 *  through `derivePcLive`): the fight's characters while one runs, else the party, whose
 *  initiative bonuses the first roll needs. */
function useParty(
  campaign: CampaignDoc,
  encounter: EncounterState | null,
  locale: Locale
): Party {
  const refs = useMemo(
    () =>
      encounter
        ? encounter.combatants.flatMap((c) =>
            c.kind === "pc" ? [{ uid: c.memberUid, characterId: c.characterId }] : []
          )
        : Object.entries(campaign.memberDetails).flatMap(([uid, m]) =>
            m.characterId ? [{ uid, characterId: m.characterId }] : []
          ),
    [encounter, campaign.memberDetails]
  );
  const docs = useMemberCharacterDocs(refs);
  const states = usePartyCombatStates(refs);
  const encounterInit = campaign.encounterInit;
  const effectsOn = useEffectsOnParty(campaign);
  return useMemo(() => {
    const pcs: Record<string, PcLive> = {};
    const concentration: Record<string, PartyChip[]> = {};
    // The heroes with the Alert feat (its Initiative Swap, which the DM performs).
    const alert = new Set<string>();
    for (const ref of refs) {
      const st = docs[ref.uid];
      if (st?.status !== "ready") continue;
      const pc = derivePcLive(
        st.doc,
        states[ref.uid],
        encounterRollFor(encounterInit, ref.uid),
        effectsOn(ref.uid)
      );
      if (pc) pcs[`pc-${ref.uid}`] = pc;
      const { character } = st.doc;
      if (characterHoldsFeat("alert", character)) alert.add(`pc-${ref.uid}`);
      // The same live doc the Gruppo panel reads (its combat state folded in).
      const spell = hydrateMemberDoc(st.doc, states[ref.uid])?.session.concentration;
      if (spell)
        concentration[`pc-${ref.uid}`] = [
          { kind: "conc", label: concentrationLabel(spell, locale) },
        ];
    }
    const ready = refs.every(
      (ref) => docs[ref.uid] && docs[ref.uid]?.status !== "loading"
    );
    return { pcs, concentration, ready, alert };
  }, [refs, docs, states, encounterInit, locale, effectsOn]);
}

function IdleFight({
  campaign,
  controls,
  actions,
}: {
  campaign: CampaignDoc;
  controls: FightControls;
  actions: Actions;
}) {
  const { t } = useTranslation();
  const reports = useSessionReports(campaign.id);
  const fights = useMemo(() => {
    const evenings = reports.logs.map((log) => ({
      id: log.id,
      sections: buildReport(foldSession(log.items, { dmUid: campaign.dmUid })),
    }));
    return pastFights(evenings, sessionNumbers(reports.logs.map((l) => l.id)));
  }, [reports.logs, campaign.dmUid]);
  return (
    <div className="f-split">
      <Panel
        color="ini"
        title={t("campaignScreen.tabFight")}
        foot={
          (controls.roll || controls.rollMissing || controls.reopen) && (
            <>
              {controls.roll && (
                <Button kind="primary" onClick={actions.roll}>
                  {t("campaignHub.encounterRollInitiative")}
                </Button>
              )}
              {controls.rollMissing && (
                <Button
                  kind={controls.roll ? "ghost" : "primary"}
                  onClick={actions.rollMissing}
                >
                  {t("fight.rollMissing")}
                </Button>
              )}
              {controls.reopen && (
                <Button icon="u-back" onClick={actions.reopen}>
                  {t("fight.reopen")}
                </Button>
              )}
            </>
          )
        }
      >
        <div className="f-empty">
          <b>{t("fight.idleTitle")}</b>
          <p>{t("fight.idleHelp")}</p>
        </div>
      </Panel>
      <Panel color="log" title={t("fight.pastTitle")}>
        {fights.length === 0 && <p className="f-quiet">{t("fight.pastEmpty")}</p>}
        {fights.map((f) => (
          <div key={f.encounterId} className="f-row">
            <div className="f-row-main">
              <div className="f-row-t">
                {f.foes.length
                  ? t("diary.fightWith", { foes: f.foes.join(", ") })
                  : t("campaignScreen.tabFight")}
              </div>
              <div className="f-row-s">
                {[
                  f.session && t("campaignHub.sessionN", { n: f.session }),
                  f.rounds > 0 && t("diary.rounds", { count: f.rounds }),
                  f.outcome && t(`fight.${f.outcome}`),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>
          </div>
        ))}
      </Panel>
    </div>
  );
}

/** A catalogue monster's stat block in the fight (none for homebrew or not found). */
function monsterStatBlockOf(encounter: EncounterState, id: string) {
  const c = encounter.combatants.find((x) => x.id === id);
  return c?.kind === "monster" && c.srdId ? getMonster(c.srdId) : undefined;
}
