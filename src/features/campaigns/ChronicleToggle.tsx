/**
 * The fight feed's header: its sigil, title and line count, folding the feed open and
 * shut. Its own module so the feed stays a list of lines.
 */
import { ChevronDown, ScrollText } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Icon } from "@/components/ui/icon";

export function ChronicleToggle({
  open,
  count,
  onToggle,
}: {
  open: boolean;
  count: number;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="encounter-chronicle-toggle"
    >
      <span className="encounter-chronicle-sigil" aria-hidden>
        <Icon as={ScrollText} size="sm" decorative />
      </span>
      <span className="encounter-chronicle-title">{t("combatChronicle.feedTitle")}</span>
      {count > 0 && <span className="encounter-chronicle-count">{count}</span>}
      <Icon
        as={ChevronDown}
        size="sm"
        className={
          open ? "encounter-chronicle-chevron is-open" : "encounter-chronicle-chevron"
        }
        decorative
      />
    </button>
  );
}
