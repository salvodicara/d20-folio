/**
 * The new UI's «?» keyboard-shortcuts sheet (GitHub's and Linear's pattern): a dialog
 * that lists, by where they work, only the keys the new frame answers
 * (`NEW_UI_SHORTCUTS`). Open state is `uiStore.shortcutsOpen`, so the «?» key, the
 * account menu and Settings drive the one sheet. Loaded lazily by `NewAppShell`.
 */
import { useTranslation } from "react-i18next";

import { shortcutLabel } from "@/lib/platform";
import type { ShortcutKeys } from "@/lib/shortcuts";
import { NEW_UI_SHORTCUTS } from "@/lib/shortcuts-registry";
import { useUIStore } from "@/stores/uiStore";
import { Dialog } from "@/ui";

function keyText(keys: ShortcutKeys): string {
  if (keys.kind === "combo") return shortcutLabel(keys.key, keys.shift);
  if (keys.kind === "seq") return `${keys.first} ${keys.second}`;
  return keys.key;
}

export default function NewShortcutsSheet() {
  const { t } = useTranslation();
  const open = useUIStore((s) => s.shortcutsOpen);
  const setOpen = useUIStore((s) => s.setShortcutsOpen);
  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title={t("shortcuts.title")}
      closeLabel={t("common.close")}
    >
      {NEW_UI_SHORTCUTS.map((section, i) => (
        <section key={section.group}>
          <h3 className={i === 0 ? "f-lbl" : "f-lbl f-lbl-rule"}>
            {t(section.titleKey)}
          </h3>
          <dl className="f-keys">
            {section.rows.map((row) => (
              <div key={row.id} className="f-keys-row">
                <dt>{t(row.labelKey)}</dt>
                <dd>
                  <kbd className="f-kbd">{keyText(row.keys)}</kbd>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </Dialog>
  );
}
