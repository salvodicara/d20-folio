/**
 * «Bio», the Play screen's centre tab after «Privilegi» (parity checklist gap 5).
 * Pattern source: D&D Beyond's Background tab (details, personality, appearance,
 * backstory, read in place) and its Description editor (each part edited in its own
 * form); the 2026-10-23 direction's story tab. Four sections headed as the other
 * centre tabs head their groups, each with «Modifica» for the owner; an empty detail
 * is left out, an empty section says so. The portrait is its own change (gap 5,
 * part two).
 */
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import {
  identityPatch,
  lorePatch,
  saveBio,
  type BioIdentity,
} from "@/domains/play/play-bio-edit";
import { useSheetReadonly } from "@/hooks/useSheetReadonly";
import { ALIGNMENT_IDS, asAlignmentId } from "@/lib/lore-utils";
import type { CharacterDoc, CharacterLore } from "@/types/character";
import { Button, Choice, Dialog, Field, TextArea } from "@/ui";

type Part = "character" | "personality" | "appearance" | "backstory";

const PART_LABEL: Record<Part, string> = {
  character: "create.screen.character",
  personality: "lore.personality",
  appearance: "lore.appearance",
  backstory: "lore.backstory",
};

const PERSONALITY = ["traits", "ideals", "bonds", "flaws"] as const;
const APPEARANCE = ["age", "height", "weight", "eyes", "hair", "skin"] as const;
/** The lore fields each window edits: a save writes only its own. */
const PART_LORE: Record<Exclude<Part, "character">, readonly (keyof CharacterLore)[]> = {
  personality: PERSONALITY,
  appearance: APPEARANCE,
  backstory: ["backstory"],
};

export function PlayBio({ doc }: { doc: CharacterDoc }) {
  const { t } = useTranslation();
  const readonly = useSheetReadonly();
  const [editing, setEditing] = useState<Part | null>(null);
  const cd = doc.character;
  const { lore } = cd;
  const rows = (keys: readonly (keyof CharacterLore)[]) =>
    keys.filter((k) => lore[k].trim()).map((k) => [t(`lore.${k}`), lore[k]] as const);
  const section = (part: Part, body: ReactNode, empty: boolean) => (
    <BioSection
      key={part}
      title={t(PART_LABEL[part])}
      onEdit={readonly ? undefined : () => setEditing(part)}
    >
      {empty ? <p className="f-help">{t("play.bio.empty")}</p> : body}
    </BioSection>
  );
  // the name leads (it is edited here too), then the details and the motto
  const character: [string, string][] = [
    [t("character.name"), cd.name],
    [t("lore.player"), cd.playerName.trim()],
    // an empty alignment (a character never given one) is left out, as classic does
    [t("lore.alignment"), cd.alignment ? t(`lore.alignments.${cd.alignment}`) : ""],
    [t("lore.quote"), cd.quote.trim()],
  ];
  return (
    <div className="f-bio">
      {section("character", <List rows={character.filter(([, v]) => v)} />, false)}
      {section(
        "personality",
        <List rows={rows(PERSONALITY)} />,
        !rows(PERSONALITY).length
      )}
      {section(
        "appearance",
        // short values side by side, as D&D Beyond's characteristics
        <List rows={rows(APPEARANCE)} grid />,
        !rows(APPEARANCE).length
      )}
      {section(
        "backstory",
        <p className="f-prose f-item-notes">{lore.backstory.trim()}</p>,
        !lore.backstory.trim()
      )}
      {editing && <BioEditor doc={doc} part={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** One part: its heading (with «Modifica» on the same rule), then what is written. */
function BioSection({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit?: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <section className="f-bio-part" aria-labelledby={id}>
      {/* the rule carries the heading and «Modifica» side by side; the heading's
          name stays the part's own */}
      <div className="f-act-gh">
        <h3 id={id} className="f-bio-h">
          {title}
        </h3>
        {onEdit && (
          <Button
            kind="quiet"
            aria-haspopup="dialog"
            aria-label={`${t("common.edit")}: ${title}`}
            onClick={onEdit}
          >
            {t("common.edit")}
          </Button>
        )}
      </div>
      {children}
    </section>
  );
}

/** Labelled lines, as the Proficiencies panel lists its own. */
function List({
  rows,
  grid,
}: {
  rows: readonly (readonly [string, string])[];
  grid?: boolean;
}) {
  if (rows.length === 0) return null;
  return (
    <dl className="f-prof-l" data-grid={grid || undefined}>
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="f-lbl">{label}</dt>
          <dd className="f-item-notes">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The window for one part: its fields, «Salva» as one undoable write. Closing with
 *  unsaved writing asks first. */
function BioEditor({
  doc,
  part,
  onClose,
}: {
  doc: CharacterDoc;
  part: Part;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const cd = doc.character;
  const start: BioIdentity = {
    name: cd.name,
    playerName: cd.playerName,
    alignment: cd.alignment,
    quote: cd.quote,
  };
  // what the window opened with: a sync from another device while it is open does
  // not make it look changed
  const [opened] = useState(() => ({ identity: start, lore: cd.lore }));
  const [identity, setIdentity] = useState<BioIdentity>(start);
  const [lore, setLore] = useState<CharacterLore>(cd.lore);
  const [asking, setAsking] = useState(false);
  const title = t(PART_LABEL[part]);
  const idPatch = part === "character" ? identityPatch(identity) : null;
  const blocked = part === "character" && idPatch === null;
  // changed as it would be saved: spaces alone are no change
  const dirty =
    part === "character"
      ? (Object.keys(start) as (keyof BioIdentity)[]).some(
          (k) => identity[k].trim() !== opened.identity[k].trim()
        )
      : PART_LORE[part].some((k) => lore[k].trim() !== opened.lore[k].trim());
  // a second request while asking is the answer «Abbandona»: Esc, Esc closes, as the
  // browser itself closes a modal on a repeated Esc
  const requestClose = () => {
    if (dirty && !asking) setAsking(true);
    else onClose();
  };
  const save = () => {
    const patch =
      part === "character"
        ? idPatch
        : lorePatch(
            cd.lore,
            Object.fromEntries(PART_LORE[part].map((k) => [k, lore[k]]))
          );
    if (!patch) return;
    saveBio(patch, t("play.bio.saved", { part: title }));
    onClose();
  };
  const loreField = (key: keyof CharacterLore, long: boolean) =>
    long ? (
      <TextArea
        key={key}
        label={t(`lore.${key}`)}
        rows={key === "backstory" ? 10 : 3}
        value={lore[key]}
        onChange={(e) => setLore({ ...lore, [key]: e.target.value })}
      />
    ) : (
      <Field
        key={key}
        label={t(`lore.${key}`)}
        autoComplete="off"
        value={lore[key]}
        onChange={(e) => setLore({ ...lore, [key]: e.target.value })}
      />
    );
  return (
    <Dialog
      open
      onClose={requestClose}
      color="abi"
      title={title}
      closeLabel={t("common.close")}
      actions={
        asking ? (
          <>
            <Button kind="ghost" onClick={() => setAsking(false)}>
              {t("play.bio.keepWriting")}
            </Button>
            <Button kind="danger" onClick={onClose}>
              {t("common.discard")}
            </Button>
          </>
        ) : (
          <>
            <Button kind="ghost" onClick={requestClose}>
              {t("common.cancel")}
            </Button>
            <Button kind="primary" disabled={blocked} onClick={save}>
              {t("common.save")}
            </Button>
          </>
        )
      }
    >
      <form
        className="f-stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!blocked) save();
        }}
      >
        {asking && (
          <p className="f-note" data-c="ini" role="alert">
            {t("play.bio.unsaved")}
          </p>
        )}
        {part === "character" && (
          <>
            <Field
              label={t("character.name")}
              autoComplete="off"
              required
              value={identity.name}
              error={blocked ? t("common.nameRequired") : undefined}
              onChange={(e) => setIdentity({ ...identity, name: e.target.value })}
            />
            <Field
              label={t("lore.player")}
              autoComplete="off"
              value={identity.playerName}
              onChange={(e) => setIdentity({ ...identity, playerName: e.target.value })}
            />
            {/* the alignment grid every table knows: law across, good to evil down */}
            <div className="f-field" role="group" aria-label={t("lore.alignment")}>
              <span className="f-lbl">{t("lore.alignment")}</span>
              <div className="f-align">
                {ALIGNMENT_IDS.map((id) => (
                  <Choice
                    key={id}
                    color="abi"
                    on={identity.alignment === id}
                    onClick={() =>
                      setIdentity({ ...identity, alignment: asAlignmentId(id) })
                    }
                  >
                    {t(`lore.alignments.${id}`)}
                  </Choice>
                ))}
              </div>
            </div>
            <TextArea
              label={t("lore.quote")}
              rows={2}
              value={identity.quote}
              onChange={(e) => setIdentity({ ...identity, quote: e.target.value })}
            />
          </>
        )}
        {part === "personality" && PERSONALITY.map((k) => loreField(k, true))}
        {part === "appearance" && (
          <>
            <div className="f-form-pair" data-n="3">
              {(["age", "height", "weight"] as const).map((k) => loreField(k, false))}
            </div>
            {(["eyes", "hair", "skin"] as const).map((k) => loreField(k, false))}
          </>
        )}
        {part === "backstory" && loreField("backstory", true)}
      </form>
    </Dialog>
  );
}
