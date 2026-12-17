/**
 * The lore at the end of a catalogue entry's detail (requirements principle 7: the
 * rules first, then the full text, then the lore, collapsed). A native <details>, so
 * it opens with a tap or the keyboard and needs no state. The lore is our own short
 * text, never copied from a book. An entry with no lore yet draws nothing.
 */
import { useTranslation } from "react-i18next";

import { InlineMarkdown } from "./InlineMarkdown";

export function LoreSection({ text }: { text: string | undefined }) {
  const { t } = useTranslation();
  if (!text) return null;
  return (
    <details className="md-lore">
      <summary>
        <span className="beast-ref-label">{t("compendium.lore")}</span>
      </summary>
      <InlineMarkdown text={text} />
    </details>
  );
}
