import { useState, type CSSProperties, type ReactNode } from "react";

import { artUrl, type ArtKind } from "./art-url";
import { usePackIcons } from "./pack-icons";

/** A painting still loading: invisible, 1 px, at its own static place (no offsets), so
 *  lazy loading still waits for its row. Inline, so it holds on the classic screens too. */
const WAITING: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  opacity: 0,
  pointerEvents: "none",
};

/**
 * A painted icon, loaded when it scrolls into view and cached by the service worker on
 * first view. Its glyph (`fallback`) shows until the painting has loaded, so a slot never
 * draws an empty square (BG3, #1475); an entry whose icon is not painted keeps the glyph.
 */
export function Art({
  kind,
  id,
  fallback,
  className,
}: {
  kind: ArtKind;
  id: string;
  fallback: ReactNode;
  className?: string;
}) {
  const pack = usePackIcons();
  // A pack entry's icon comes from the pack; every other one from /assets/art.
  const src = pack?.[`${kind}/${id}`] ?? artUrl(kind, id);
  const [failed, setFailed] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  if (failed === src) return <>{fallback}</>;
  return (
    <>
      {loaded !== src && fallback}
      <img
        className={className ? `f-art ${className}` : "f-art"}
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        // while it loads it waits invisible at its place (so lazy loading still waits for
        // the row to scroll into view), the glyph standing in
        data-loading={loaded === src ? undefined : ""}
        style={loaded === src ? undefined : WAITING}
        onLoad={() => setLoaded(src)}
        onError={() => setFailed(src)}
      />
    </>
  );
}
