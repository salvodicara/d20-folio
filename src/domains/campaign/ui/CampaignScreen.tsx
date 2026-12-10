// The new campaign page (approved prototype camp-*.html, 2026-11-02), behind VITE_NEW_UI.
// It reads the core only: the campaign store, the members' live docs and pure view models.
import { DiaryTab } from "@/domains/chronicle/ui/DiaryTab";
import { FightTab } from "@/domains/combat/ui/FightTab";
import { NotesTab } from "@/domains/notes/ui/NotesTab";
import { RulesTab } from "@/domains/campaign/ui/RulesTab";
import { Coins } from "@/domains/treasury/ui/Coins";
import { TreasuryTab } from "@/domains/treasury/ui/TreasuryTab";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useParams, useSearchParams } from "react-router";

import { PERSONAL_CAMPAIGN_ID } from "@/app/_data/personal-campaign";
import { useCampaignStore } from "@/features/campaigns/campaignStore";
import { inviteLinkFromCode } from "@/features/campaigns/invite-code";
import { useCampaignSubscription } from "@/features/campaigns/useCampaignSubscription";
import { useSessionLogMirror } from "@/features/campaigns/useSessionLogMirror";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useLocale } from "@/hooks/useLocale";
import { asLocale, intlTag, type Locale } from "@/lib/locale";
import { useAuthStore } from "@/stores/authStore";
import type { CampaignDoc } from "@/types/campaign";
import { Button, Chip, HpRing, initialOf, Panel, Tabs, Toast } from "@/ui";

import { partyRows, type PartyRow } from "../party-rows-view";
import { useLiveDocs } from "./use-party";
import { PartyTable } from "./PartyTable";
import { partySummaryView } from "../party-summary-view";
import { NextSessionDialog } from "./NextSessionDialog";
import { dmpcFootShown } from "@/domains/campaign/dmpc-foot";
import { DmpcControl } from "./DmpcControl";
import { attachCharacter } from "../attach-character";
import { useCharacters } from "@/hooks/useCharacters";
import { saveNextSession } from "@/domains/chronicle/session-moves";
import { ManageCampaignDialog } from "./ManageCampaignDialog";
import { crestImageStyle } from "../banner-crop";
import { LastTimeCard } from "@/domains/chronicle/ui/LastTimeCard";
import { useActsAsDm } from "../dm-access";

type Tab = "party" | "fight" | "journal" | "treasure" | "notes" | "rules";

export function CampaignScreen() {
  const { campaignId } = useParams();
  if (!campaignId || campaignId === PERSONAL_CAMPAIGN_ID)
    return <Navigate to="/campaigns" replace />;
  return <Campaign campaignId={campaignId} />;
}

function Campaign({ campaignId }: { campaignId: string }) {
  const { t } = useTranslation();
  const locale = asLocale(useLocale().language);
  useCampaignSubscription(campaignId);
  const campaign = useCampaignStore((s) => s.campaign);
  const error = useCampaignStore((s) => s.error);
  const uid = useAuthStore((s) => s.user?.uid);
  // The DM's app writes the fight into the session log; the new page must keep doing it.
  useSessionLogMirror(campaignId, uid, campaign?.dmUid);
  useDocumentTitle(campaign?.name);
  const [tab, setTab] = useState<Tab>("party");
  const [, setParams] = useSearchParams();
  // «L'ultima volta» opens its evening in the Diario (which reads ?session=…)
  const openEvening = (id: string) => {
    setParams((p) => {
      p.set("session", id);
      return p;
    });
    setTab("journal");
  };
  const [toast, setToastState] = useState<{ text: string; undo?: () => void } | null>(
    null
  );
  const setToast = (text: string, undo?: () => void) => setToastState({ text, undo });

  if (!campaign || campaign.id !== campaignId) {
    return (
      <main id="main" className="f-page">
        <p role="status">
          {t(error ? "campaignScreen.notFound" : "campaignScreen.loading")}
        </p>
      </main>
    );
  }

  const copyInvite = () => {
    void navigator.clipboard
      .writeText(inviteLinkFromCode(campaign.inviteCode))
      .then(() => {
        setToast(t("campaignScreen.inviteCopied"));
      });
  };

  return (
    <>
      <main id="main" className="f-page">
        <Header
          campaign={campaign}
          locale={locale}
          onCopyInvite={copyInvite}
          compact={tab !== "party"}
        />
        <Tabs
          label={t("campaignScreen.tabsLabel")}
          items={[
            { id: "party" as const, label: t("campaignHub.party") },
            { id: "fight" as const, label: t("campaignScreen.tabFight") },
            { id: "journal" as const, label: t("campaignHub.workspaceJournal") },
            { id: "treasure" as const, label: t("campaignHub.treasury") },
            { id: "notes" as const, label: t("notes.combatRubric") },
            { id: "rules" as const, label: t("campaignScreen.tableRules.tab") },
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === "party" ? (
          <PartyTab
            campaign={campaign}
            locale={locale}
            uid={uid}
            onOpenFight={() => setTab("fight")}
            onOpenEvening={openEvening}
          />
        ) : tab === "fight" ? (
          <FightTab campaign={campaign} locale={locale} onToast={setToast} />
        ) : tab === "treasure" ? (
          <TreasuryTab campaign={campaign} locale={locale} onToast={setToast} />
        ) : tab === "notes" ? (
          <NotesTab campaign={campaign} onToast={setToast} />
        ) : tab === "rules" ? (
          <RulesTab campaign={campaign} onToast={setToast} />
        ) : (
          <DiaryTab campaign={campaign} locale={locale} onToast={setToast} />
        )}
      </main>
      {toast && (
        <Toast
          action={toast.undo && t("common.undo")}
          onAction={() => {
            toast.undo?.();
            setToastState(null);
          }}
        >
          {toast.text}
        </Toast>
      )}
    </>
  );
}

/** The campaign page's identity: crest, name, characters and Master, the next session. */
export function Header({
  campaign,
  locale,
  onCopyInvite,
  compact = false,
}: {
  campaign: CampaignDoc;
  locale: Locale;
  onCopyInvite: () => void;
  /** A tab page past the landing one: on a phone the header shrinks to the crest and
   *  the name, so the tab's content starts on the first screen (a working page). */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  // The DM (or an app admin) sets the next session and manages the campaign; players only read.
  const isDm = useActsAsDm(campaign);
  const dm = campaign.memberDetails[campaign.dmUid]?.displayName;
  const characters = Object.values(campaign.memberDetails).filter(
    (m) => m.character
  ).length;
  // a date already past is not a next session: it reads «da decidere» until a new one
  const [now] = useState(Date.now);
  const [dating, setDating] = useState(false);
  const [managing, setManaging] = useState(false);
  const next =
    campaign.nextSessionAt && campaign.nextSessionAt > now
      ? new Date(campaign.nextSessionAt).toLocaleString(intlTag(locale), {
          weekday: "long",
          day: "numeric",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
        })
      : null;
  return (
    <section className="f-hero" data-identity data-compact={compact || undefined}>
      <span className="f-crest">
        <img
          src={campaign.bannerUrl ?? "/assets/backgrounds/room-war-room.webp"}
          alt=""
          style={
            campaign.bannerUrl ? crestImageStyle(campaign.bannerCrop ?? null) : undefined
          }
        />
      </span>
      <div className="f-hero-id">
        <h1>{campaign.name}</h1>
        <div className="f-hero-sub">
          {[
            t("roster.count", { count: characters }),
            dm && t("campaignScreen.master", { name: dm }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
        <div className="f-kv">
          <span className="f-lbl">{t("campaignHub.nextSession")}</span>
          <b>{next ?? t("campaignScreen.noNextSession")}</b>
          {isDm && (
            <Button kind="quiet" icon="u-time" onClick={() => setDating(true)}>
              {next
                ? t("campaignHub.nextSessionChange")
                : t("campaignHub.nextSessionSet")}
            </Button>
          )}
        </div>
        {dating && (
          <NextSessionDialog
            at={next ? (campaign.nextSessionAt ?? null) : null}
            onSave={saveNextSession}
            onClose={() => setDating(false)}
          />
        )}
      </div>
      <div className="f-hero-acts">
        <Button icon="u-link" onClick={onCopyInvite}>
          {t("campaignScreen.copyInvite")}
        </Button>
        {isDm && (
          <Button icon="u-settings" onClick={() => setManaging(true)}>
            {t("campaignScreen.manage")}
          </Button>
        )}
      </div>
      {managing && (
        <ManageCampaignDialog uid={campaign.dmUid} onClose={() => setManaging(false)} />
      )}
    </section>
  );
}

function PartyTab({
  campaign,
  locale,
  uid,
  onOpenFight,
  onOpenEvening,
}: {
  campaign: CampaignDoc;
  locale: Locale;
  uid: string | undefined;
  onOpenFight: () => void;
  onOpenEvening: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { characters: roster } = useCharacters();
  // The DM's own seat (the DMPC); the whole-party table is also an admin's, as on the classic.
  const isDm = uid !== undefined && uid === campaign.dmUid;
  const managing = useActsAsDm(campaign);
  // My own character in the campaign: attach, swap or let it go (the DM's is the DMPC)
  const me = uid !== undefined ? campaign.memberDetails[uid] : undefined;
  const mine =
    me && uid ? (
      <DmpcControl
        characterId={me.characterId}
        {...(me.character?.name ? { name: me.character.name } : {})}
        roster={roster}
        inCombat={Boolean(campaign.encounter)}
        {...(isDm ? {} : { attachLabel: t("campaignHub.attachCharacter") })}
        onAttach={(id) => void attachCharacter(id, uid, roster, t)}
      />
    ) : null;
  const live = useLiveDocs(campaign);
  const rows = partyRows(campaign, live, locale);
  // The DM's whole-party table, from the same live sheets as the rows above.
  const table = useMemo(
    () =>
      partySummaryView(
        campaign,
        Object.fromEntries(
          Object.entries(live).map(([uid, doc]) => [
            uid,
            doc ? { status: "ready" as const, doc } : { status: "loading" as const },
          ])
        )
      ),
    [campaign, live]
  );
  const encounter = campaign.encounter;
  return (
    <div className="f-stack">
      <div className="f-split">
        <div className="f-stack">
          <Panel
            color="grp"
            title={t("campaignHub.party")}
            aside={rows.length > 0 && t("campaignScreen.partyHint")}
            // the DM's own character, or a player's once attached (a player with none
            // attaches from their own row); between fights only, so no empty box mid-fight
            foot={
              dmpcFootShown({
                isDm,
                hasCharacter: Boolean(me?.character),
                inFight: Boolean(campaign.encounter),
              }) && mine
            }
          >
            {rows.length === 0 && (
              <p className="f-note">{t("campaignScreen.noCharacters")}</p>
            )}
            {rows.map((row) => (
              <PartyLine
                key={row.uid}
                row={row}
                href={`/campaigns/${campaign.id}/sheets/${row.uid}`}
                {...(row.noCharacter && row.uid === uid ? { attach: mine } : {})}
              />
            ))}
          </Panel>
          <Panel color="tes" title={t("campaignScreen.chest")}>
            <Coins treasury={campaign.treasury} />
          </Panel>
        </div>
        {/* the side column: the fight, then where the table stopped last time */}
        <div className="f-stack f-camp-side">
          <FightCard round={encounter ? encounter.round : null} onOpen={onOpenFight} />
          <LastTimeCard campaignId={campaign.id} locale={locale} onOpen={onOpenEvening} />
        </div>
      </div>
      {/* the DM's whole-party table, the screen's full width: every column fits */}
      {managing && (table.rows.length > 0 || table.loading > 0) && (
        <Panel color="grp" title={t("campaignHub.partySummary")}>
          <PartyTable view={table} locale={locale} />
        </Panel>
      )}
    </div>
  );
}

/** Gruppo's fight card (#1434): a running fight leads the page (on a phone it moves first)
 *  with one action that opens it; with no fight it says how one starts. */
export function FightCard({
  round,
  onOpen,
}: {
  round: number | null;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Panel color="ini" title={t("campaignScreen.tabFight")}>
      {round === null ? (
        <p>{t("campaignScreen.fightIdle")}</p>
      ) : (
        <div className="f-camp-live" data-live="">
          <p>{t("campaignScreen.fightRunning", { round })}</p>
          <Button kind="primary" icon="u-next" onClick={onOpen}>
            {t("campaignScreen.openFight")}
          </Button>
        </div>
      )}
    </Panel>
  );
}

function PartyLine({
  row,
  href,
  attach,
}: {
  row: PartyRow;
  href: string;
  /** On my own row with no character: the attach. */
  attach?: ReactNode;
}) {
  const { t } = useTranslation();
  if (row.noCharacter) {
    // a player who joined with no character yet: named, with the way in on their own row
    return (
      <div className="f-row" data-no-character="">
        {/* no HP ring: there is no character to be hurt yet */}
        <span className="f-av f-row-av" aria-hidden="true">
          {initialOf(row.name)}
        </span>
        <div className="f-row-main">
          <div className="f-row-t">{row.name}</div>
          <div className="f-row-s">{t("campaignHub.attachNone")}</div>
        </div>
        {attach && <div className="f-row-end">{attach}</div>}
      </div>
    );
  }
  const hp = row.hp;
  const share = hp && hp.max > 0 ? hp.current / hp.max : 1;
  if (row.loading) {
    return (
      <Link className="f-row" to={href} aria-busy="true">
        <HpRing hp={0} max={0} size={48} />
        <div className="f-row-main">
          <span className="f-skel" style={{ width: "50%" }} />
          <span className="f-skel" style={{ width: "30%" }} />
          <span className="f-sr">{t("character.loading")}</span>
        </div>
      </Link>
    );
  }
  return (
    <Link className="f-row" to={href}>
      <HpRing
        hp={hp?.current ?? 0}
        max={hp?.max ?? 0}
        temp={hp?.temp}
        size={48}
        portrait={row.portraitUrl ?? undefined}
        crop={row.portraitCrop}
        name={row.name}
      />
      <div className="f-row-main">
        <div className="f-row-t">{row.name}</div>
        <div className="f-row-s">
          {[row.classLine, row.player].filter(Boolean).join(" · ")}
        </div>
      </div>
      {row.chips.length > 0 && (
        <div className="f-chips">
          {row.chips.map((c) => (
            <Chip key={c.kind + c.label} kind={c.kind}>
              {c.label}
            </Chip>
          ))}
        </div>
      )}
      <div className="f-row-end">
        <Stat
          value={hp ? `${hp.current}/${hp.max}` : "—"}
          label={t("units.hp")}
          hp={hp ? (share > 0.5 ? "ok" : share > 0.25 ? "low" : "bad") : undefined}
        />
        <Stat value={row.ac ?? "—"} label={t("stats.ac")} />
        <Stat value={row.perception ?? "—"} label={t("campaignHub.passivePerception")} />
      </div>
    </Link>
  );
}

function Stat({
  value,
  label,
  hp,
}: {
  value: string | number;
  label: string;
  hp?: "ok" | "low" | "bad";
}) {
  return (
    <div className="f-stat">
      <div className="f-stat-v" data-hp={hp}>
        {value}
      </div>
      <div className="f-lbl">{label}</div>
    </div>
  );
}
