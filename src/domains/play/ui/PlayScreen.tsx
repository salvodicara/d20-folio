/**
 * The new character sheet's Play screen (approved prototype x-play), behind VITE_NEW_UI.
 * It loads the character exactly as today's sheet does (the live doc with its combat
 * state, the session-log recorder, pickups collected on load) and shows it through the
 * engine's pure views only. This first slice is the identity band: portrait in its HP
 * ring, name and identity line, what is going on, the six abilities, the four header
 * numbers and HP.
 */
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useMatch, useNavigate, useParams } from "react-router";

import {
  levelUpCue,
  playHeaderView,
  type PlayHeaderView,
} from "@/domains/play/play-header-view";
import { hpTone, stripShown } from "@/domains/play/play-strip";
import { PlayCentre, type CentreTab } from "@/domains/play/ui/PlayCentre";
import { PlayEffects } from "./PlayEffects";
import { useSheetPortrait } from "./PlayPortrait";
import { PlayAbilitySave } from "./PlayAbilitySave";
import { PlayNumberPane } from "./PlayNumberPane";
import type { SheetNumberKey } from "@/domains/play/play-number-view";
import { PlayInspiration } from "./PlayInspiration";
import { PlayConcentration } from "./PlayConcentration";
import { PlayConditions } from "@/domains/play/ui/PlayConditions";
import { PlayDown } from "@/domains/play/ui/PlayDown";
import { PlayConcentrationSave } from "@/domains/play/ui/PlayConcentrationSave";
import { PlayHitReaction } from "@/domains/play/ui/PlayHitReaction";
import { ActionRepeatSaves } from "@/domains/combat/ui/ActionRepeatSaves";
import { RepeatSavePrompts } from "@/domains/combat/ui/RepeatSavePrompt";
import { SoloRepeatSavePrompts } from "@/domains/combat/ui/SoloRepeatSavePrompt";
import { PlayHp } from "@/domains/play/ui/PlayHp";
import { PlayLeft } from "@/domains/play/ui/PlayLeft";
import { PlayPrompts } from "@/domains/play/ui/PlayPrompts";
import { HelpedCheck } from "@/domains/combat/ui/HelpedCheck";
import { NextAttackNotes } from "@/domains/combat/ui/NextAttackNote";
import { PlaySpeciesChoices } from "@/domains/play/ui/PlaySpeciesChoices";
import { playSpellsView } from "@/domains/play/play-spells-view";
import { PlayRest } from "@/domains/play/ui/PlayRest";
import { PlayShare } from "@/domains/play/ui/PlayShare";
import { PlaySnapshots } from "@/domains/play/ui/PlaySnapshots";
import { PlayTime } from "@/domains/play/ui/PlayTime";
import { PlayXpDialog, PlayXpLine } from "@/domains/play/ui/PlayXp";
import { PlayRight } from "@/domains/play/ui/PlayRight";
import { useAttachedCampaign } from "@/domains/play/use-attached-campaign";
import { ItemResourceCommandProvider } from "@/features/character/center/ItemResourceCommandProvider";
import { TurnEconomyProvider } from "@/features/character/center/TurnEconomyProvider";
import { useSheetCombat } from "@/features/character/center/turn-state";
import { useFormActions } from "@/features/character/center/tabs/spells/use-form-actions";
import { useSheetExport } from "@/features/character/center/use-sheet-export";
import { useCollectPickups } from "@/features/character/useCollectPickups";
import { useSessionLogPlayerRecorder } from "@/features/character/useSessionLogPlayerRecorder";
import { useCharacterSubscription } from "@/hooks/useCharacterSubscription";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useLocale } from "@/hooks/useLocale";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useSheetReadonly } from "@/hooks/useSheetReadonly";
import { primaryClassId, totalLevel } from "@/lib/classes";
import { asLocale, type Locale } from "@/lib/locale";
import { localeDistance } from "@/lib/utils";
import { useCombatStatusStore } from "@/features/campaigns/global-combat-context";
import { useAuthStore } from "@/stores/authStore";
import { useUndoStore } from "@/stores/undoStore";
import { useToasts } from "@/hooks/useToasts";
import { useUndoActions } from "@/hooks/useUndoActions";
import { useUndoRedoShortcut } from "@/hooks/useUndoRedoShortcut";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import type { CharacterDoc } from "@/types/character";
import {
  Button,
  Chip,
  HpRing,
  Icon,
  ICON_NAMES,
  type IconName,
  Menu,
  PhoneBar,
  type PageMenuAction,
  usePageMenuActions,
  useShellMenu,
  StatBadge,
  Toast,
} from "@/ui";
import type { CampaignDoc } from "@/types/campaign";
import type { RestKind } from "@/lib/play/rest-preview";

// «Sali di livello» loads only when it opens.
const LevelUpScreen = lazy(() =>
  import("@/domains/leveling/ui/LevelUpScreen").then((m) => ({
    default: m.LevelUpScreen,
  }))
);

type Section =
  | "actions"
  | "spells"
  | "inventory"
  | "resources"
  | "features"
  | "proficiencies"
  | "bio"
  | "notes"
  | "fight";
/** The sections the centre panel shows, each on its own tab. */
const CENTRE_SECTIONS = [
  "actions",
  "spells",
  "inventory",
  "features",
  "bio",
  "notes",
] as const;
type CentreSection = (typeof CENTRE_SECTIONS)[number];
const isCentre = (id: Section): id is CentreSection =>
  (CENTRE_SECTIONS as readonly string[]).includes(id);
const SECTION_KEY: Record<Section, string> = {
  actions: "combat.actions",
  spells: "character.tabs.spells",
  inventory: "character.tabs.inventory",
  resources: "play.sections.resources",
  features: "play.sections.features",
  proficiencies: "play.sections.proficiencies",
  bio: "character.tabs.bio",
  notes: "notes.combatRubric",
  fight: "play.sections.fight",
};
const SECTION_ICON: Record<Section, IconName> = {
  actions: "g-mace",
  spells: "g-effect",
  inventory: "g-item",
  resources: "g-gem",
  // the character's own class crest when there is one (sectionIcon)
  features: "g-create",
  proficiencies: "g-combat",
  bio: "g-compass",
  notes: "u-edit",
  fight: "g-journal",
};

/** A section's tile icon; «Privilegi e tratti» wears the character's class crest. */
function sectionIcon(id: Section, classId: string): IconName {
  const crest = `g-class-${classId}`;
  return id === "features" && (ICON_NAMES as readonly string[]).includes(crest)
    ? (crest as IconName)
    : SECTION_ICON[id];
}

const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/** The undo and redo keys, as a menu entry's trailing hint, on a device with a
 *  keyboard and a fine pointer only (a phone has neither). */
function undoKeyHints(): { undo: string; redo: string } {
  const fine =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: fine)").matches;
  if (!fine) return { undo: "", redo: "" };
  return /Mac|iPhone|iPad/.test(navigator.platform)
    ? { undo: " · ⌘Z", redo: " · ⌘⇧Z" }
    : { undo: " · Ctrl+Z", redo: " · Ctrl+Shift+Z" };
}

export function PlayScreen() {
  const { characterId } = useParams<{ characterId: string }>();
  const { t } = useTranslation();
  useCharacterSubscription(characterId);
  useSessionLogPlayerRecorder(characterId);
  useCollectPickups(characterId);
  const campaign = useAttachedCampaign(characterId ?? "");
  return (
    <PlaySheet
      characterId={characterId}
      campaign={campaign}
      back={{ to: "/characters", label: t("nav.characters") }}
    />
  );
}

/**
 * The Play sheet itself, for whoever loaded the character into the store: the owner's
 * route above, or the DM's read-only view of a party member (`MemberSheetScreen`),
 * which brings its own campaign and its way back.
 */
export function PlaySheet({
  characterId,
  campaign,
  back,
}: {
  characterId: string | undefined;
  campaign: CampaignDoc | null;
  /** The way back; `crumb` also draws it above the sheet on a laptop (the DM's view of
   *  a member, D&D Beyond's «back to campaign»), where the owner has the app's nav. */
  back: { to: string; label: string; crumb?: boolean };
}) {
  const { t } = useTranslation();
  const locale = asLocale(useLocale().language);
  const doc = useCharacterStore((s) => s.character);
  const [toast, setToast] = useState<string | null>(null);
  const error = useCharacterStore((s) => s.error);
  useDocumentTitle(doc?.character.name);
  const openMenu = useShellMenu();
  const fight = useSheetCombat();
  // A fight, the table's or a solo one (started, or past round 1): no rest in it.
  const soloFight = useCombatStore((s) => s.fightStarted || s.round > 1);
  const inFight = !!fight || soloFight;
  // The phone shows one section at a time (D&D Beyond's model), picked from «Sezioni».
  const [section, setSection] = useState<Section>("actions");
  // the sections' container, scrolled into view when the phone picks one (#1472)
  const playRef = useRef<HTMLDivElement>(null);
  const [sectionsOpen, setSectionsOpen] = useState(false);
  // The centre's tab: its own on a laptop; the phone's «Privilegi e tratti» opens it.
  const [centreTab, setCentreTab] = useState<CentreTab>("actions");
  const [resting, setResting] = useState<RestKind | null>(null);
  const [passing, setPassing] = useState(false);
  const readonly = useSheetReadonly();
  const navigate = useNavigate();
  const levelling = useMatch("/characters/:characterId/level-up") !== null;
  // «Sali di livello» lives in the menu (⋯), so the rest row stays one line (x-play)
  const levelUp =
    doc && doc.id === characterId && !readonly && totalLevel(doc.character) < 20
      ? () => void navigate(`/characters/${doc.id}/level-up`)
      : null;
  // the owner's sheet tools, after «Sali di livello» (D&D Beyond's sheet menu: backups,
  // export): its saved copies, and the sheet as a PDF or a file
  const uid = useAuthStore((st) => st.user?.uid);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [xpOpen, setXpOpen] = useState(false);
  const sheetExport = useSheetExport();
  const owner = !!doc && doc.id === characterId && !readonly && !!uid;
  // the portrait's add / change / reposition / remove, the owner's only (classic parity)
  const portrait = useSheetPortrait(owner);
  // undo and redo past the toast (every editor's Edit menu, and ⌘Z / ⌘⇧Z), naming
  // what they take back or put again
  // the new UI's windows are native <dialog>s: no ⌘Z while any is open
  useUndoRedoShortcut(readonly, { anyDialog: true });
  const { triggerUndo, triggerRedo } = useUndoActions();
  const { toastMessage } = useToasts();
  const undoTop = useUndoStore((s) => s.past.at(-1));
  const redoTop = useUndoStore((s) => s.future.at(-1));
  // a keyboard's shortcut beside the entry, so it can be learned (not on touch)
  const keys = undoKeyHints();
  const undoActions: PageMenuAction[] = owner
    ? [
        ...(undoTop
          ? [
              {
                label: `${t("combat.undoControl", { action: toastMessage(undoTop.label) })}${keys.undo}`,
                onSelect: () => void triggerUndo(),
              },
            ]
          : []),
        ...(redoTop
          ? [
              {
                label: `${t("combat.redoControl", { action: toastMessage(redoTop.label) })}${keys.redo}`,
                onSelect: () => void triggerRedo(),
              },
            ]
          : []),
      ]
    : [];
  // The phone keeps its hero compact (#1473, D&D Beyond's phone header): the two rests
  // stay in the header, passing time joins «Sali di livello» in the ⋮ menu.
  const phone = useMediaQuery("(max-width: 800px)");
  // The menu keeps «Sali di livello» only where nothing else shows it: the header's
  // button (a milestone table out of a fight, on a laptop) or the note (an XP table
  // that earned it). The phone's header has no level-up button, so its menu keeps it.
  const cue = levelUp && doc ? levelUpCue(doc) : null;
  const levelUpShown = cue === "xp-ready" || (cue === "milestone" && !inFight && !phone);
  const sheetActions: PageMenuAction[] = [
    ...undoActions,
    ...(levelUp && !levelUpShown
      ? [
          {
            label: t("levelUp.screen.levelUp"),
            icon: "g-create" as const,
            onSelect: levelUp,
          },
        ]
      : []),
    // a milestone table starts tracking XP here (D&D Beyond: the advancement setting);
    // once set, the header's XP line opens the same window
    ...(doc && !readonly && doc.character.experience === undefined
      ? [
          {
            label: t("character.xpAria"),
            icon: "u-edit" as const,
            onSelect: () => setXpOpen(true),
          },
        ]
      : []),
    ...(phone && !inFight && !readonly
      ? [
          {
            label: t("play.time.title"),
            icon: "u-time" as const,
            onSelect: () => setPassing(true),
          },
        ]
      : []),
    ...(owner
      ? [
          {
            label: t("snapshots.title"),
            icon: "u-time" as const,
            onSelect: () => setSnapshotsOpen(true),
          },
          // D&D Beyond's sheet menu: share, beside the exports
          {
            label: t("common.share"),
            icon: "u-link" as const,
            onSelect: () => setSharing(true),
          },
          {
            label: t("roster.exportPdf"),
            icon: "u-export" as const,
            onSelect: () => void sheetExport.exportPdf(),
          },
          {
            label: t("play.saveCopyFile"),
            icon: "u-download" as const,
            onSelect: () => void sheetExport.exportJson(),
          },
        ]
      : []),
    // the portrait's entries last: rarely used, and the medal is their first way in
    ...portrait.actions,
  ];
  usePageMenuActions(sheetActions);

  if (!doc || doc.id !== characterId) {
    return (
      <main id="main" className="f-page f-sheet">
        <p role="status">{t(error ? "character.notFound" : "character.loading")}</p>
      </main>
    );
  }
  // «Sali di livello» takes the whole page (the moment, not a dialog over the sheet).
  if (levelling && !readonly && totalLevel(doc.character) < 20) {
    return (
      <Suspense fallback={null}>
        <LevelUpScreen
          doc={doc}
          locale={locale}
          onClose={() => void navigate(`/characters/${doc.id}`, { replace: true })}
        />
      </Suspense>
    );
  }
  const view = playHeaderView(doc, locale);
  // The header's between-fights row, on a laptop and on a phone (D&D Beyond's phone
  // header keeps Short / Long Rest one tap away). A table that levels by milestone gets
  // «Sali di livello» first (D&D Beyond's milestone header); an XP table gets the note
  // under the header instead. In a fight the whole row leaves: no rest, no passing time
  // (the rounds keep it) and no levelling until it ends, as BG3 closes its camp in combat;
  // a dead button never holds the header's prime spot. The ⋯ menu keeps «Sali di livello».
  const rests = !inFight && (
    <>
      {!phone && levelUp && view.levelUpCue === "milestone" && (
        <Button icon="g-create" onClick={levelUp}>
          {t("levelUp.screen.levelUp")}
        </Button>
      )}
      <Button
        icon="g-rest-short"
        data-rest=""
        aria-haspopup="dialog"
        onClick={() => setResting("short")}
      >
        {t("play.rest.short")}
      </Button>
      <Button
        icon="g-rest-long"
        data-rest=""
        aria-haspopup="dialog"
        onClick={() => setResting("long")}
      >
        {t("play.rest.long")}
      </Button>
      {!phone && (
        <Button icon="u-time" aria-haspopup="dialog" onClick={() => setPassing(true)}>
          {t("play.time.title")}
        </Button>
      )}
    </>
  );
  // A caster gets the spells section, as its centre gets the tab.
  const hasSpells = playSpellsView(doc, locale).groups.length > 0;
  // D&D Beyond's phone sections, in its order (#1472): actions, spells (a caster's),
  // inventory, resources and skills, features and traits, proficiencies and training,
  // the background (bio), notes, then the fight and the session report (always there:
  // a solo hero's report).
  const sections: Section[] = [
    "actions",
    ...(hasSpells ? (["spells"] as const) : []),
    "inventory",
    "resources",
    "features",
    "proficiencies",
    "bio",
    "notes",
    "fight",
  ];
  const openSection = (id: Section) => {
    setSection(id);
    // a centre section opens the centre on its own tab
    if (isCentre(id)) setCentreTab(id);
  };
  // The centre's sections: the one marked current follows its open tab.
  const current: Section = isCentre(section) ? centreTab : section;
  return (
    <main id="main" className="f-page f-sheet">
      <PhoneBar>
        <Link className="f-tb-back" to={back.to} aria-label={back.label}>
          <Icon name="u-back" size={20} />
        </Link>
        <span className="f-tb-gap" />
        <button
          type="button"
          className="f-tb-back"
          aria-label={t("shell.menu")}
          aria-haspopup="dialog"
          onClick={openMenu}
        >
          <Icon name="u-more" size={20} />
        </button>
      </PhoneBar>
      {back.crumb && (
        <div className="f-crumbs">
          <Link className="f-crumb" to={back.to}>
            <Icon name="u-back" size={16} />
            {back.label}
          </Link>
          {/* someone else's sheet: every control is read-only, and it says so */}
          {readonly && <Chip>{t("dmView.readonly")}</Chip>}
        </div>
      )}
      <PlayHeader
        doc={doc}
        view={view}
        locale={locale}
        campaign={campaign}
        rests={rests}
        actions={sheetActions}
        onXp={() => setXpOpen(true)}
        onPortrait={portrait.onMedal}
        portraitBusy={portrait.busy}
      />
      {portrait.ui}
      {/* an XP table that reached the next level: the note, its one action */}
      {levelUp && view.levelUpCue === "xp-ready" && (
        <div className="f-note f-save-due" data-c="res" role="status">
          <p>{t("character.levelUpReady")}</p>
          <div className="f-acts">
            <Button kind="primary" onClick={levelUp}>
              {t("levelUp.screen.levelUp")}
            </Button>
          </div>
        </div>
      )}
      <PlaySpeciesChoices doc={doc} locale={locale} readonly={readonly} />
      {/* The engine's turn context, the same one the cockpit mounts, so a turn is
          committed one way only; its questions are drawn here (PlayPrompts). */}
      <ItemResourceCommandProvider renderPrompts={false}>
        <TurnEconomyProvider renderPrompts={false}>
          <div className="f-play" data-section={current} ref={playRef}>
            <PlayLeft doc={doc} locale={locale} />
            <PlayCentre
              doc={doc}
              locale={locale}
              campaign={campaign}
              onShortRest={readonly || inFight ? undefined : () => setResting("short")}
              tab={centreTab}
              onTab={setCentreTab}
            />
            <PlayRight campaign={campaign} locale={locale} onToast={setToast} />
          </div>
          <PlayPrompts locale={locale} />
          {passing && (
            <PlayTime doc={doc} locale={locale} onClose={() => setPassing(false)} />
          )}
          {uid && !readonly && sharing && <PlayShare onClose={() => setSharing(false)} />}
          {!readonly && xpOpen && (
            <PlayXpDialog doc={doc} locale={locale} onClose={() => setXpOpen(false)} />
          )}
          {uid && !readonly && snapshotsOpen && (
            <PlaySnapshots
              uid={uid}
              doc={doc}
              locale={locale}
              open
              onClose={() => setSnapshotsOpen(false)}
            />
          )}
          {resting && (
            <PlayRest
              doc={doc}
              kind={resting}
              locale={locale}
              onClose={() => setResting(null)}
            />
          )}
        </TurnEconomyProvider>
      </ItemResourceCommandProvider>
      <nav className="f-secbar" aria-label={t("palette.groupSections")}>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setSectionsOpen(true)}
        >
          <Icon name="u-sections" size={24} />
          {t("palette.groupSections")}
        </button>
      </nav>
      <Menu
        open={sectionsOpen}
        onClose={() => setSectionsOpen(false)}
        title={t("palette.groupSections")}
      >
        {sections.map((id) => (
          <button
            key={id}
            type="button"
            className="f-menu-it"
            aria-current={current === id || undefined}
            onClick={() => {
              openSection(id);
              setSectionsOpen(false);
              // the section opens in view, under the phone bar, not behind the hero
              // (#1472); a centre tab opens on its own content, past the turn strip
              const pane = isCentre(id)
                ? playRef.current?.querySelector(".f-centre-pane")
                : null;
              (pane ?? playRef.current)?.scrollIntoView({ block: "start" });
            }}
          >
            <Icon name={sectionIcon(id, primaryClassId(doc.character))} />
            {t(SECTION_KEY[id])}
          </button>
        ))}
      </Menu>
      {toast && <Toast>{toast}</Toast>}
    </main>
  );
}

function PlayHeader({
  doc,
  view,
  locale,
  campaign,
  rests,
  actions,
  onXp,
  onPortrait,
  portraitBusy = false,
}: {
  doc: CharacterDoc;
  view: PlayHeaderView;
  locale: Locale;
  campaign: CampaignDoc | null;
  rests: ReactNode;
  /** the character's other actions (the same list the phone's shell menu shows) */
  actions: PageMenuAction[];
  /** opens «Experience points» from the XP line */
  onXp: () => void;
  /** The owner's tap on the medal: the portrait's choices (absent when read-only). */
  onPortrait?: () => void;
  /** The portrait is being saved or removed. */
  portraitBusy?: boolean;
}) {
  const { t } = useTranslation();
  const readonly = useSheetReadonly();
  // The player's own combatant: a repeat save due on it waits here.
  const fight = useCombatStatusStore((st) => st.status);
  const uid = useAuthStore((st) => st.user?.uid);
  // «Danni e cure», and which of its actions leads (the button that opened it).
  const [hpOpen, setHpOpen] = useState<false | "damage" | "heal">(false);
  const [moreOpen, setMoreOpen] = useState(false);
  // the menu opens under its ⋯, never over it (D&D Beyond's character menu)
  const moreRef = useRef<HTMLButtonElement>(null);
  // The number whose pane is open (D&D Beyond: tap a number, see where it comes from).
  const [numberOpen, setNumberOpen] = useState<SheetNumberKey | null>(null);
  // The phone's band is D&D Beyond's: a smaller portrait beside the name.
  const narrow = useMediaQuery("(max-width: 800px)");
  const tiny = useMediaQuery("(max-width: 400px)");
  // The phone's slim strip shows once the whole band has scrolled up out of view.
  const band = useRef<HTMLElement>(null);
  const [strip, setStrip] = useState(false);
  useEffect(() => {
    const el = band.current;
    if (!narrow || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry)
        setStrip(
          stripShown({
            isIntersecting: entry.isIntersecting,
            bottom: entry.boundingClientRect.bottom,
          })
        );
    });
    io.observe(el);
    return () => {
      io.disconnect();
      setStrip(false);
    };
  }, [narrow]);
  const medal = (
    <HpRing
      hp={view.hp.current}
      max={view.hp.max}
      temp={view.hp.temp}
      size={tiny ? 86 : narrow ? 88 : 120}
      portrait={view.portraitUrl ?? undefined}
      crop={view.portraitCrop}
      name={view.name}
      ornate
    />
  );
  return (
    <>
      <section
        ref={band}
        className="f-hero f-char"
        data-identity=""
        aria-label={view.name}
      >
        <div className="f-char-medal">
          {onPortrait ? (
            // D&D Beyond's portrait edit: the owner taps the portrait itself. The badge
            // invites a first portrait; once there is one it shows only on hover or focus,
            // and while a save runs it turns, so the HP ring is never dimmed or covered.
            <button
              type="button"
              className="f-char-portrait"
              aria-label={t(
                view.portraitUrl ? "portrait.menu.edit" : "portrait.sheet.add"
              )}
              aria-haspopup="dialog"
              aria-busy={portraitBusy || undefined}
              disabled={portraitBusy}
              data-has={view.portraitUrl ? "" : undefined}
              onClick={onPortrait}
            >
              {medal}
              <span className="f-char-portrait-badge" aria-hidden="true">
                <Icon name={view.portraitUrl ? "u-edit" : "u-add"} size={14} />
              </span>
            </button>
          ) : (
            medal
          )}
        </div>
        <div className="f-char-id">
          <h1>{view.name}</h1>
          {/* the phone keeps the prototype's short line (x-play-m): classes and species */}
          <p className="f-hero-sub">
            {(tiny ? view.identityShort : view.identity).join(" · ")}
            {/* the XP line rides the identity line's cell, so no header grid changes */}
            <PlayXpLine doc={doc} locale={locale} readonly={readonly} onOpen={onXp} />
          </p>
          {/* D&D Beyond's header buttons: the rests, the campaign. */}
          {((!readonly && rests) || campaign) && (
            <div className="f-char-acts">
              {!readonly && rests}
              {campaign && (
                <Link
                  className="f-btn f-char-camp"
                  data-kind="ghost"
                  to={`/campaigns/${campaign.id}`}
                  title={campaign.name}
                >
                  <Icon name="g-campaign" />
                  <span>{campaign.name}</span>
                </Link>
              )}
            </div>
          )}
          {(!readonly ||
            view.form ||
            view.concentration ||
            view.effects > 0 ||
            view.conditions > 0 ||
            doc.session.inspiration ||
            Boolean(doc.session.bardicInspirationDie)) && (
            <div className="f-char-chips">
              {/* What the character is now (a form, a held spell) on its own line, then
                the three status chips always on one line, so the row never reflows. */}
              {(view.form || view.concentration) && (
                <div className="f-chips">
                  {/* In a form the sheet is the beast's: say so first (the source, then it). */}
                  {view.form && (
                    <Chip kind="form">{`${view.form.source}: ${view.form.beast}`}</Chip>
                  )}
                  {view.form && !readonly && <RevertForm />}
                  <PlayConcentration doc={doc} locale={locale} />
                </div>
              )}
              <div className="f-chips f-chips-status">
                <PlayInspiration doc={doc} />
                <PlayEffects doc={doc} locale={locale} />
                <PlayConditions doc={doc} locale={locale} />
              </div>
            </div>
          )}
        </div>
        <dl className="f-abilities f-char-abil">
          {view.abilities.map((a) => (
            <div key={a.id} className="f-ability" data-save={a.save || undefined}>
              <dt className="f-lbl">{t(`abilities.${a.id}_short`)}</dt>
              <dd>
                <button
                  type="button"
                  className="f-ab-open"
                  aria-haspopup="dialog"
                  aria-label={`${t(`abilities.${a.id}`)} ${String(a.score)} (${signed(a.mod)})`}
                  onClick={() => setNumberOpen({ kind: "ability", ability: a.id })}
                >
                  <b>{signed(a.mod)}</b>
                  <span>{a.score}</span>
                </button>
              </dd>
              <PlayAbilitySave
                ability={a}
                onOpen={() => setNumberOpen({ kind: "save", ability: a.id })}
              />
            </div>
          ))}
        </dl>
        <div className="f-char-stats">
          <StatBadge
            shape="shield"
            value={String(view.numbers.ac)}
            label={t("stats.ac")}
            onOpen={() => setNumberOpen({ kind: "ac" })}
          />
          <StatBadge
            shape="hex"
            value={signed(view.numbers.initiative)}
            label={t("character.vitals.initAria")}
            onOpen={() => setNumberOpen({ kind: "initiative" })}
          />
          <StatBadge
            shape="hex"
            value={localeDistance(view.numbers.speedFt, locale)}
            label={t("character.speed")}
            onOpen={() => setNumberOpen({ kind: "speed" })}
          />
          {/* D&D Beyond's mobile sheet keeps the Proficiency Bonus in its top strip too. */}
          <StatBadge
            shape="hex"
            value={signed(view.numbers.proficiency)}
            label={t("play.proficiency")}
            onOpen={() => setNumberOpen({ kind: "proficiency" })}
          />
        </div>
        {/* The Hit Points open «Danni e cure» (a read-only sheet only shows them). */}
        {readonly ? (
          <div className="f-char-hp">
            <HpReadout view={view} />
          </div>
        ) : (
          <div className="f-char-hp">
            <button
              type="button"
              className="f-char-hp-open"
              aria-haspopup="dialog"
              aria-label={`${t("play.hp.title")}: ${String(view.hp.current)} / ${String(view.hp.max)}`}
              onClick={() => setHpOpen("damage")}
            >
              <HpReadout view={view} />
            </button>
            {/* D&D Beyond's two buttons under the Hit Points; both open «Danni e cure». */}
            <div className="f-char-hp-acts">
              <Button
                kind="danger"
                icon="g-hp-damage"
                aria-haspopup="dialog"
                onClick={() => setHpOpen("damage")}
              >
                {t("mechanics.cast.optionDamage")}
              </Button>
              <Button
                kind="heal"
                icon="g-hp-heal"
                aria-haspopup="dialog"
                onClick={() => setHpOpen("heal")}
              >
                {t("combat.heal")}
              </Button>
            </div>
            <PlayDown doc={doc} />
            {/* What waits on this character (a save due, Help's Advantage): one
              container with its own row on a phone, never a stray grid cell. */}
            <div className="f-char-notes">
              <PlayHitReaction />
              <PlayConcentrationSave doc={doc} />
              {uid && <RepeatSavePrompts targetIds={[`pc-${uid}`]} locale={locale} />}
              <SoloRepeatSavePrompts />
              {fight && (
                <HelpedCheck
                  campaignId={fight.campaignId}
                  effectOps={fight.encounter.effectOps}
                  targetId={fight.myId}
                />
              )}
              {fight && (
                <NextAttackNotes
                  campaignId={fight.campaignId}
                  effectOps={fight.encounter.effectOps}
                  targetIds={[fight.myId]}
                  locale={locale}
                />
              )}
              {fight?.isMyTurn && (
                <ActionRepeatSaves
                  campaignId={fight.campaignId}
                  effectOps={fight.encounter.effectOps}
                  targetId={fight.myId}
                  locale={locale}
                  spendAction
                />
              )}
            </div>
          </div>
        )}
        {hpOpen && (
          <PlayHp
            doc={doc}
            locale={locale}
            intent={hpOpen}
            onClose={() => setHpOpen(false)}
            onOpenMax={() => {
              setHpOpen(false);
              setNumberOpen({ kind: "maxHp" });
            }}
          />
        )}
        {numberOpen && (
          <PlayNumberPane
            key={JSON.stringify(numberOpen)}
            numberKey={numberOpen}
            doc={doc}
            locale={locale}
            readonly={readonly}
            onClose={() => setNumberOpen(null)}
          />
        )}
        {/* the character's other actions (⋯, D&D Beyond's header menu): «Sali di livello» */}
        {actions.length > 0 && (
          <>
            <button
              ref={moreRef}
              type="button"
              className="f-btn f-char-more"
              data-kind="ghost"
              aria-label={t("shell.menu")}
              aria-haspopup="dialog"
              onClick={() => setMoreOpen(true)}
            >
              <Icon name="u-more" />
            </button>
            <Menu
              open={moreOpen}
              onClose={() => setMoreOpen(false)}
              title={view.name}
              anchor={moreRef}
            >
              {actions.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  className="f-menu-it"
                  onClick={() => {
                    setMoreOpen(false);
                    a.onSelect();
                  }}
                >
                  {a.icon && <Icon name={a.icon} />}
                  {a.label}
                </button>
              ))}
            </Menu>
          </>
        )}
      </section>
      {/* D&D Beyond's phone strip: the band scrolled away, one slim row sticks to the
        top with the Hit Points (they open «Danni e cure»), the AC and Danni / Cura.
        It keeps its box while hidden, so showing it never moves the page. */}
      {narrow && (
        <div
          className="f-strip"
          role="region"
          aria-label={t("play.strip")}
          data-on={strip || undefined}
          // hidden in place (the box stays, see ui.css): out of the tab order and unread
          aria-hidden={!strip || undefined}
          inert={!strip}
        >
          {readonly ? (
            <span className="f-strip-hp">
              <StripHp view={view} />
            </span>
          ) : (
            <button
              type="button"
              className="f-strip-hp"
              aria-haspopup="dialog"
              aria-label={`${t("play.hpTitle")}: ${String(view.hp.current)} / ${String(view.hp.max)}`}
              onClick={() => setHpOpen("damage")}
            >
              <StripHp view={view} />
            </button>
          )}
          <button
            type="button"
            className="f-strip-ac"
            aria-haspopup="dialog"
            aria-label={`${t("stats.ac")} ${String(view.numbers.ac)}`}
            onClick={() => setNumberOpen({ kind: "ac" })}
          >
            <b>{view.numbers.ac}</b>
            <span className="f-lbl">{t("stats.ac")}</span>
          </button>
          {!readonly && (
            <span className="f-strip-acts">
              <Button
                kind="danger"
                icon="g-hp-damage"
                aria-haspopup="dialog"
                onClick={() => setHpOpen("damage")}
              >
                {t("mechanics.cast.optionDamage")}
              </Button>
              <Button
                kind="heal"
                icon="g-hp-heal"
                aria-haspopup="dialog"
                onClick={() => setHpOpen("heal")}
              >
                {t("combat.heal")}
              </Button>
            </span>
          )}
        </div>
      )}
    </>
  );
}

/** The strip's Hit Points: current (in the band's colour) / max, temporary beside. */
function StripHp({ view }: { view: PlayHeaderView }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="f-lbl">{t("stats.hp")}</span>
      <b data-hp={hpTone(view.hp.current, view.hp.max)}>{view.hp.current}</b>
      <span>{"/ " + String(view.hp.max)}</span>
      {view.hp.temp > 0 && (
        <span className="f-char-temp">{`+${String(view.hp.temp)}`}</span>
      )}
    </>
  );
}

/** The header's Hit Points: label, temporary HP, current / max (phrasing only, so it
 *  can sit inside the button that opens «Danni e cure»). */
function HpReadout({ view }: { view: PlayHeaderView }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="f-char-hp-head">
        <span className="f-lbl">{t("play.hpTitle")}</span>
        {view.hp.temp > 0 && (
          <span className="f-char-temp">{t("play.temp", { count: view.hp.temp })}</span>
        )}
      </span>
      <span className="f-char-hp-v">
        <b data-hp={hpTone(view.hp.current, view.hp.max)}>{view.hp.current}</b>
        <span>{"/ " + String(view.hp.max)}</span>
      </span>
    </>
  );
}

/** Back to your own form in one tap, with its undo toast. */
function RevertForm() {
  const { t } = useTranslation();
  const { revert } = useFormActions();
  return <Chip onClick={revert}>{t("polymorph.revert")}</Chip>;
}
