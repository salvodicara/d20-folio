/**
 * The new sheet's rules reference (#1609; parity with the classic sheet's
 * SituationalRules): from the situations row, «Rules Reference» opens a read-only
 * dialog with the SRD cover, mounted combat, underwater combat and travel pace
 * entries, in English and Italian. The expected lines come from the data tables.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { PlaySituations } from "@/domains/play/ui/PlaySituations";
import { COVER_REFERENCE, coverKey } from "@/data/cover";
import {
  MOUNTED_COMBAT_REFERENCE,
  UNDERWATER_COMBAT_REFERENCE,
} from "@/data/combat-variants";
import { TRAVEL_PACE_REFERENCE, travelPaceKey } from "@/data/travel-pace";
import { localizeSrd } from "@/i18n/resolver";
import type { Locale } from "@/lib/locale";
import { useCharacterStore } from "@/stores/characterStore";
import { makeCharacterDoc } from "./_helpers";

const rule = (key: string, field: string, locale: Locale) =>
  localizeSrd("rule", key, field, locale);

function openReference(title: string): HTMLElement {
  render(<PlaySituations />);
  fireEvent.click(screen.getByRole("button", { name: title }));
  const dialog = screen.getByRole("dialog");
  expect(dialog.textContent).toContain(title);
  return dialog;
}

describe("PlayRulesReference", () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false;
    };
    useCharacterStore.getState().setCharacter(makeCharacterDoc({}));
    useCharacterStore.setState({ readonly: false });
  });
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it.each([
    ["en", "Rules Reference", "400 ft per minute", "30 mi per day"],
    ["it", "Regole di Riferimento", "120 m al minuto", "48 km al giorno"],
  ] as const)(
    "%s: cover, mounted, underwater and travel pace",
    async (locale, title, minute, day) => {
      await i18n.changeLanguage(locale);
      const text = openReference(title).textContent;

      for (const c of COVER_REFERENCE) {
        expect(text).toContain(rule(coverKey(c.id), "name", locale));
        expect(text).toContain(rule(coverKey(c.id), "summary", locale));
      }
      for (const n of [...MOUNTED_COMBAT_REFERENCE, ...UNDERWATER_COMBAT_REFERENCE]) {
        expect(text).toContain(rule(n.key, "name", locale));
        expect(text).toContain(rule(n.key, "summary", locale));
      }
      for (const p of TRAVEL_PACE_REFERENCE)
        expect(text).toContain(rule(travelPaceKey(p.id), "name", locale));
      expect(text).toContain(minute);
      expect(text).toContain(day);
    }
  );

  it("is read-only: the dialog offers nothing but closing it", () => {
    const dialog = openReference("Rules Reference");
    const buttons = [...dialog.querySelectorAll("button")].map(
      (b) => b.getAttribute("aria-label") ?? b.textContent
    );
    expect(buttons).toEqual(["Close"]);
  });
});
