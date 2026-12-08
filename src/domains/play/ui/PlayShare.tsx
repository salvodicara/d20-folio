/**
 * «Condividi» from the sheet's ⋯ menu (parity checklist gap 6). Pattern source: D&D
 * Beyond's and Google Docs' share window: one link anyone can open read-only, created,
 * copied (or handed to the phone's share sheet) and revoked in one place. It runs the
 * classic sheet's own sharing write (`useShareCharacter`: the `shared` flag and its
 * public projection), so the link is the same on both sheets.
 */
import { useTranslation } from "react-i18next";

import { copyWithToast, shareOrCopy } from "@/components/shared/copy-to-clipboard";
import { useShareCharacter } from "@/features/character/use-share-character";
import { useCharacterStore } from "@/stores/characterStore";
import { Button, Dialog, Field } from "@/ui";

export function PlayShare({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { shared, link, setShared } = useShareCharacter();
  const name = useCharacterStore((s) => s.character?.character.name ?? "");
  // the phone's own share sheet, where there is one
  const canShare =
    typeof (navigator as Navigator & { share?: unknown }).share === "function";
  return (
    <Dialog
      open
      onClose={onClose}
      color="abi"
      title={t("common.share")}
      closeLabel={t("common.close")}
      actions={
        <Button kind="primary" onClick={onClose}>
          {t("common.done")}
        </Button>
      }
    >
      <div className="f-stack">
        {shared ? (
          <>
            <p className="f-help">{t("share.visibilityHint")}</p>
            <Field
              label={t("play.share.link")}
              readOnly
              value={link}
              onFocus={(e) => e.currentTarget.select()}
            />
            <div className="f-acts">
              <Button
                kind="primary"
                icon="u-copy"
                onClick={() => copyWithToast(link, t("share.linkCopied"))}
              >
                {t("share.copyLink")}
              </Button>
              {canShare && (
                <Button
                  icon="u-link"
                  onClick={() =>
                    void shareOrCopy(link, {
                      title: t("share.shareTitle", { name }),
                      text: t("share.shareText", { name }),
                      copiedToast: t("share.linkCopied"),
                    })
                  }
                >
                  {t("common.share")}
                </Button>
              )}
            </div>
            <div className="f-ask">
              <p className="f-help">{t("play.share.revokeHelp")}</p>
              <div className="f-acts">
                <Button kind="danger" onClick={() => setShared(false)}>
                  {t("play.share.revoke")}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            <p className="f-help">{t("play.share.off")}</p>
            <div className="f-acts">
              <Button kind="primary" icon="u-link" onClick={() => setShared(true)}>
                {t("play.share.create")}
              </Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
