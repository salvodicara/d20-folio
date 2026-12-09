import { cropToCssStyle, normalizePortraitCrop } from "@/lib/portrait-crop";
import type { PortraitCrop } from "@/types/character";

import { FACE_POSITION } from "./face-position";

/**
 * A portrait in a slot that sizes it (a fight line's art, the initiative token): the
 * player's crop when there is one, as the classic portrait draws it (the photo
 * over-sized and shifted inside a clipped box); else the whole photo, face in view.
 */
export function CropImg({
  src,
  crop,
  className,
  lazy,
}: {
  src: string;
  crop?: PortraitCrop | null;
  className?: string;
  lazy?: boolean;
}) {
  const framed = normalizePortraitCrop(crop);
  const load = lazy ? ({ loading: "lazy", decoding: "async" } as const) : {};
  if (!framed)
    return <img className={className} src={src} alt="" style={FACE_POSITION} {...load} />;
  return (
    <span className={className ? `f-crop ${className}` : "f-crop"}>
      <img src={src} alt="" style={cropToCssStyle(framed)} {...load} />
    </span>
  );
}
