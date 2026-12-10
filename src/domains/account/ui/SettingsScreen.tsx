/**
 * «Impostazioni» on the new frame (D&D Beyond's account settings: short labelled
 * panels). The new UI is dark-only, so there is no theme to pick: the language, the
 * signed-in account with «Esci», «Aiuto» (the classic's bug reporter and the «?»
 * shortcuts sheet) and the admin console link for the admin. The same
 * seams the old page used (`useLocale`, `authStore`, `signOut`), one source of truth.
 */
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";

import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useLocale } from "@/hooks/useLocale";
import { signOut } from "@/lib/auth";
import { LOCALES } from "@/lib/locale";
import { useNewUiSwitch } from "@/features/account/useNewUiSwitch";
import { openReport } from "@/features/report/open-report";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { useAuthStore } from "@/stores/authStore";
import { useUIStore } from "@/stores/uiStore";
import { Button, Chip, Panel } from "@/ui";
import { MyDataPanel } from "./MyDataPanel";
import { initialOf } from "@/ui/initial";

export function SettingsScreen() {
  const { t } = useTranslation();
  useDocumentTitle(t("nav.settings"));
  const navigate = useNavigate();
  const { language, setLanguage } = useLocale();
  const isAdmin = useIsAdmin();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const name = profile?.displayName || user?.email || t("settings.noIdentity");
  const email = profile?.displayName ? user?.email : null;
  const newUi = useNewUiSwitch();
  const setShortcutsOpen = useUIStore((s) => s.setShortcutsOpen);
  // a touch screen has no keys to advertise (the classic's rule)
  const coarse = useCoarsePointer();
  // a working page: no room band above it, the panels come first
  return (
    <>
      <main id="main" className="f-page f-settings">
        <header className="f-ph">
          <h1>{t("nav.settings")}</h1>
        </header>
        <Panel color="abi" title={t("settings.language")}>
          <p className="f-help">{t("settings.languageHelp")}</p>
          <div className="f-chips" role="group" aria-label={t("settings.language")}>
            {LOCALES.map((code) => (
              <Chip
                key={code}
                pressed={language === code}
                onClick={() => setLanguage(code)}
              >
                {code.toUpperCase()}
              </Chip>
            ))}
          </div>
        </Panel>
        {/* #1233: the way back to the classic interface (and the player's saved choice);
            an admin's until the go/no-go (coordinator, 2026-12-07), and the way back for whoever is opted in: never a trap. */}
        {(isAdmin || newUi.optedIn) && (
          <Panel color="abi" title={t("settings.newUi")}>
            <p className="f-help">{t("settings.newUiHelp")}</p>
            <div className="f-chips" role="group" aria-label={t("settings.newUi")}>
              <Chip pressed={!newUi.optedIn} onClick={() => newUi.choose(false)}>
                {t("settings.uiClassic")}
              </Chip>
              <Chip pressed={newUi.optedIn} onClick={() => newUi.choose(true)}>
                {t("settings.uiNew")}
              </Chip>
            </div>
          </Panel>
        )}
        <Panel color="grp" title={t("common.account")}>
          <div className="f-acct">
            <span className="f-av" aria-hidden>
              {initialOf(name)}
            </span>
            <span className="f-acct-id">
              <b>{name}</b>
              {email && <span>{email}</span>}
            </span>
            <Button icon="u-sign-out" onClick={() => void signOut()}>
              {t("nav.signOut")}
            </Button>
          </div>
        </Panel>
        {/* #1341 — the player's own copy of everything, and the erasure of the account. */}
        {user?.email && (
          <MyDataPanel
            profile={{
              uid: user.uid,
              email: user.email,
              displayName: profile?.displayName ?? "",
              createdAt: profile?.createdAt ?? new Date(0),
            }}
          />
        )}
        {/* gap 26: the classic's reporter and the «?» sheet, as D&D Beyond's and
            Discord's account pages offer help */}
        <Panel color="log" title={t("play.help.title")}>
          <p className="f-help">{t("settings.helpHelp")}</p>
          <div className="f-chips">
            <Button icon="u-bug" onClick={() => void openReport()}>
              {t("nav.report")}
            </Button>
            {!coarse && (
              <Button icon="u-keyboard" onClick={() => setShortcutsOpen(true)}>
                {t("shortcuts.title")}
              </Button>
            )}
          </div>
        </Panel>
        {isAdmin && (
          <Panel color="log" title={t("nav.admin")}>
            <Button icon="u-settings" onClick={() => void navigate("/admin")}>
              {t("settings.openAdmin")}
            </Button>
          </Panel>
        )}
      </main>
    </>
  );
}
