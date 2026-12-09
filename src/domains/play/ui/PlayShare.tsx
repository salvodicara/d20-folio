/**
 * «Condividi» from the sheet's ⋯ menu (parity checklist gap 6). Pattern source: D&D
 * Beyond's and Google Docs' share window: one link anyone can open read-only, created,
 * copied (or handed to the phone's share sheet) and revoked in one place. It runs the
 * classic sheet's own sharing write (`useShareCharacter`: the `shared` flag and its
 * public projection), so the link is the same on both sheets. The link IS the sheet's
 * address, so turning sharing back on brings the same link back; the copy says so.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { copyWithToast, shareOrCopy } from "@/components/shared/copy-to-clipboard";
import { useShareCharacter } from "@/features/character/use-share-character";
import { useCharacterStore } from "@/stores/characterStore";
import { Button, Dialog, Field } from "@/ui";

export function PlayShare({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { shared, link, setShared, pending } = useShareCharacter();
  const name = useCharacterStore((s) => s.character?.character.name ?? "");
  const [revoking, setRevoking] = useState(false);
  const [copied, setCopied] = useState(false);
  // «Copiato» on the button for a moment: the toast can sit under a phone's sheet
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(id);
  }, [copied]);
  // the phone's own share sheet, where there is one, leads (WhatsApp, Telegram…)
  const canShare =
    typeof (navigator as Navigator & { share?: unknown }).share === "function";
  const copy = () => {
    copyWithToast(link, t("share.linkCopied"));
    setCopied(true);
  };
  const nativeShare = () =>
    void shareOrCopy(link, {
      title: t("share.shareTitle", { name }),
      text: t("share.shareText", { name }),
      copiedToast: t("share.linkCopied"),
    });
  return (
    <Dialog
      open
      onClose={onClose}
      color="abi"
      title={t("play.share.title", { name })}
      closeLabel={t("common.close")}
      // before a link exists «Crea il link» leads alone and the ✕ closes; «Fatto»
      // comes with the link
      actions={shared ? <Button onClick={onClose}>{t("common.done")}</Button> : undefined}
    >
      {shared ? (
        <>
          <div className="f-ask">
            <p className="f-help">{t("play.share.on")}</p>
            <Field
              label={t("play.share.link")}
              readOnly
              value={link}
              onFocus={(e) => e.currentTarget.select()}
            />
            <div className="f-acts">
              {canShare && (
                <Button kind="primary" onClick={nativeShare}>
                  {t("common.share")}
                </Button>
              )}
              <Button
                kind={canShare ? "ghost" : "primary"}
                icon={copied ? "u-check" : "u-copy"}
                onClick={copy}
              >
                {t(copied ? "play.share.copied" : "share.copyLink")}
              </Button>
            </div>
          </div>
          {/* the danger is one step away from copying, as Google Docs keeps it */}
          <div className="f-ask">
            {revoking ? (
              <>
                <p className="f-help" role="alert">
                  {t("play.share.revokeHelp")}
                </p>
                <div className="f-acts">
                  <Button kind="ghost" onClick={() => setRevoking(false)}>
                    {t("common.cancel")}
                  </Button>
                  <Button
                    kind="danger"
                    busy={pending}
                    onClick={() => {
                      setShared(false);
                      setRevoking(false);
                    }}
                  >
                    {t("play.share.revoke")}
                  </Button>
                </div>
              </>
            ) : (
              <div className="f-acts">
                <Button kind="quiet" onClick={() => setRevoking(true)}>
                  {t("play.share.revoke")}
                </Button>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="f-ask">
          <p className="f-help">{t("play.share.off")}</p>
          <div className="f-acts">
            <Button
              kind="primary"
              icon="u-link"
              busy={pending}
              onClick={() => setShared(true)}
            >
              {t("play.share.create")}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
