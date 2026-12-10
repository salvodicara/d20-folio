/**
 * The product's name, written once for the app. The owner may rename the app, and a
 * rename starts here. The Firebase project id (`d20-folio`, in URLs and config) is not
 * the name and can never change.
 *
 * A few copies cannot import this constant: `index.html`, the i18n catalogues and the
 * Cloud Functions' own `BRAND` (functions/src/og-i18n.ts, a separate package).
 * tests/unit/brand-name.guard.test.ts lists each of them and fails while any copy
 * disagrees, so a rename is: change this line, then fix what the guard names.
 */
export const BRAND_NAME = "d20 Folio";
