import type { CSSProperties } from "react";

import { PORTRAIT_FACE_BIAS_Y } from "@/lib/portrait-crop";

/** An uncropped portrait keeps the face in view, as the classic sheet frames it. */
export const FACE_POSITION: CSSProperties = {
  objectPosition: `50% ${String(PORTRAIT_FACE_BIAS_Y * 100)}%`,
};
