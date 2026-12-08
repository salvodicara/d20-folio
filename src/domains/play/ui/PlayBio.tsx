/**
 * «Bio», the Play screen's centre tab after «Privilegi» (parity checklist gap 5).
 * Pattern source: D&D Beyond's Background tab (details, personality, appearance,
 * backstory, read in place) and its Description editor (each part edited in its own
 * form); the 2026-10-23 direction's «Storia» tab. Four sections, each with «Modifica»
 * for the owner; an empty detail is left out, an empty section says so. The portrait
 * is its own change (gap 5, part two).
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
import type { Locale } from "@/lib/locale";
import { ALIGNMENT_IDS, asAlignmentId } from "@/lib/lore-utils";
import type { CharacterDoc, CharacterLore } from "@/types/character";
import { Button, Chip, Dialog, Field, TextArea } from "@/ui";

type Part = "character" | "personality" | "appearance" | "backstory";

const PART_LABEL: Record<Part, string> = {
  character: "create.screen.character",
  personality: "lore.personality",
  appearance: "lore.appearance",
  backstory: "lore.backstory",
};

const PERSONALITY = ["traits", "ideals", "bonds", "flaws"] as const;
const APPEARANCE = ["age", "height", "weight", "eyes", "hair", "skin"] as const;

export function PlayBio({ doc }: { doc: CharacterDoc; locale: Locale }) {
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
  const character = [
    [t("lore.player"), cd.playerName.trim()],
    [t("lore.alignment"), t(`lore.alignments.${cd.alignment}`)],
  ].filter(([, v]) => v) as [string, string][];
  return (
    <div>
      {section(
        "character",
        <>
          <List rows={character} />
          {cd.quote.trim() && <p className="f-bio-text">“{cd.quote.trim()}”</p>}
        </>,
        false
      )}
      {section(
        "personality",
        <List rows={rows(PERSONALITY)} />,
        !rows(PERSONALITY).length
      )}
      {section("appearance", <List rows={rows(APPEARANCE)} />, !rows(APPEARANCE).length)}
      {section(
        "backstory",
        <p className="f-bio-text">{lore.backstory.trim()}</p>,
        !lore.backstory.trim()
      )}
      {editing && <BioEditor doc={doc} part={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** One part: its heading with «Modifica» on the same row, then what is written. */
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
    <section className="f-ask" aria-labelledby={id}>
      <div className="f-ask-row">
        <h3 id={id} className="f-lbl">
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
function List({ rows }: { rows: readonly (readonly [string, string])[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="f-prof-l">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="f-lbl">{label}</dt>
          <dd className="f-bio-text">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The window for one part: its fields, «Salva» as one undoable write. */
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
  const [identity, setIdentity] = useState<BioIdentity>({
    name: cd.name,
    playerName: cd.playerName,
    alignment: cd.alignment,
    quote: cd.quote,
  });
  const [lore, setLore] = useState<CharacterLore>(cd.lore);
  const title = t(PART_LABEL[part]);
  const idPatch = part === "character" ? identityPatch(identity) : null;
  const blocked = part === "character" && idPatch === null;
  const save = () => {
    const patch = part === "character" ? idPatch : lorePatch(cd.lore, lore);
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
      onClose={onClose}
      color="abi"
      title={title}
      closeLabel={t("common.close")}
      actions={
        <>
          <Button kind="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button kind="primary" disabled={blocked} onClick={save}>
            {t("common.save")}
          </Button>
        </>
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
            <div className="f-ask" role="group" aria-label={t("lore.alignment")}>
              <span className="f-lbl">{t("lore.alignment")}</span>
              <div className="f-chips">
                {ALIGNMENT_IDS.map((id) => (
                  <Chip
                    key={id}
                    pressed={identity.alignment === id}
                    onClick={() =>
                      setIdentity({ ...identity, alignment: asAlignmentId(id) })
                    }
                  >
                    {t(`lore.alignments.${id}`)}
                  </Chip>
                ))}
              </div>
            </div>
            <Field
              label={t("lore.quote")}
              autoComplete="off"
              value={identity.quote}
              onChange={(e) => setIdentity({ ...identity, quote: e.target.value })}
            />
          </>
        )}
        {part === "personality" && PERSONALITY.map((k) => loreField(k, true))}
        {part === "appearance" && (
          <div className="f-form-pair">{APPEARANCE.map((k) => loreField(k, false))}</div>
        )}
        {part === "backstory" && loreField("backstory", true)}
      </form>
    </Dialog>
  );
}
