/**
 * «Condividi» on the new Play screen (parity checklist gap 6). Pattern source: D&D
 * Beyond's and Google Docs' share window: a link anyone can open read-only, created,
 * copied and revoked in one place. It uses the classic sheet's own sharing write
 * (`setCharacterSharing`, the `shared` flag and its public projection).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
const setCharacterSharing = vi.fn(() => Promise.resolve());
vi.mock("@/lib/firestore", async (orig) => ({
  ...(await orig<object>()),
  setCharacterSharing: (...args: unknown[]) => setCharacterSharing(...(args as [])),
}));
import { act, fireEvent, render, screen, within } from "@testing-library/react";

import { MemoryRouter } from "react-router";

import { PlaySheet } from "@/domains/play/ui/PlayScreen";
import { PlayShare } from "@/domains/play/ui/PlayShare";
import i18n from "@/i18n";
import { useAuthStore } from "@/stores/authStore";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import type { CharacterDoc } from "@/types/character";
import { PageBarSlot, type PageMenuAction } from "@/ui/shell-bar";
import { makeCharacterDoc } from "./_helpers";

const live = () => useCharacterStore.getState().character as CharacterDoc;

const open = () => {
  render(<PlayShare onClose={() => {}} />);
  return screen.getByRole("dialog", { name: /^Share · / });
};

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  setCharacterSharing.mockClear();
  useToastStore.setState({ toasts: [] });
  useAuthStore.setState({ user: { uid: "owner-1" } as never });
  useCharacterStore.setState({
    character: { ...makeCharacterDoc(), id: "char-1", shared: false },
    loading: false,
    error: null,
    readonly: false,
  });
});

describe("where it lives", () => {
  class FakeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  const sheetMenu = () => {
    let actions: PageMenuAction[] = [];
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    render(
      <PageBarSlot.Provider
        value={{
          slot: null,
          openMenu: () => undefined,
          setPageActions: (a) => {
            actions = a;
          },
        }}
      >
        <MemoryRouter>
          <PlaySheet
            characterId="char-1"
            campaign={null}
            back={{ to: "/characters", label: "Characters" }}
          />
        </MemoryRouter>
      </PageBarSlot.Provider>
    );
    return () => actions;
  };

  it("the owner's sheet menu has «Share», which opens the window", () => {
    const actions = sheetMenu();
    const share = actions().find((a) => a.label === "Share");
    expect(share).toBeTruthy();
    act(() => share?.onSelect());
    expect(screen.getByRole("dialog", { name: /^Share · / })).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it("a read-only sheet's menu has no «Share»", () => {
    useCharacterStore.setState({ readonly: true });
    const actions = sheetMenu();
    expect(actions().some((a) => a.label === "Share")).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe("a sheet not shared yet", () => {
  it("says what a link does, and creates it", async () => {
    const dialog = open();
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Create the link" }));
      await Promise.resolve();
    });
    expect(setCharacterSharing).toHaveBeenCalledWith(
      "owner-1",
      expect.objectContaining({ id: "char-1" }),
      true
    );
    expect(live().shared).toBe(true);
  });
});

describe("the window's one way out before a link exists", () => {
  // «Create the link» leads alone; the ✕ closes. «Done» comes once there is a link
  // (browser check: a full-width «Done» outweighed «Create the link» on a phone).
  it("is the ✕: no «Done» beside «Create the link»", () => {
    const dialog = open();
    expect(within(dialog).queryByRole("button", { name: "Done" })).toBeNull();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeTruthy();
  });

  it("a shared sheet has «Done»", () => {
    useCharacterStore.setState({ character: { ...live(), shared: true } });
    const dialog = open();
    expect(within(dialog).getByRole("button", { name: "Done" })).toBeTruthy();
  });
});

describe("a shared sheet", () => {
  beforeEach(() => {
    useCharacterStore.setState({ character: { ...live(), shared: true } });
  });

  it("shows the link, read-only, and copies it", () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    const dialog = open();
    const field = within(dialog).getByRole("textbox", { name: "Link" });
    expect((field as HTMLInputElement).value).toMatch(/\/view\/owner-1\/char-1$/);
    expect(field).toHaveAttribute("readonly");
    fireEvent.click(within(dialog).getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenCalledWith((field as HTMLInputElement).value);
    expect(JSON.stringify(useToastStore.getState().toasts)).toContain(
      "Share link copied"
    );
  });

  it("revokes it in two steps: whoever has the link no longer sees the sheet", async () => {
    const dialog = open();
    fireEvent.click(within(dialog).getByRole("button", { name: "Revoke the link" }));
    // one step away: it says the same link comes back if turned on again
    expect(
      within(dialog).getByText(/Turn it back on and the same link works again/)
    ).toBeTruthy();
    expect(setCharacterSharing).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Revoke the link" }));
      await Promise.resolve();
    });
    expect(setCharacterSharing).toHaveBeenCalledWith("owner-1", expect.anything(), false);
    expect(live().shared).toBe(false);
  });

  it("the copy button says it copied", () => {
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn(() => Promise.resolve()) },
    });
    const dialog = open();
    fireEvent.click(within(dialog).getByRole("button", { name: "Copy link" }));
    expect(within(dialog).getByRole("button", { name: "Copied" })).toBeTruthy();
  });

  it("where the phone has a share sheet, «Share» leads; without one, copying does", () => {
    const nav = navigator as Navigator & { share?: unknown };
    nav.share = vi.fn(() => Promise.resolve());
    const dialog = open();
    expect(within(dialog).getByRole("button", { name: "Share" })).toBeTruthy();
    Reflect.deleteProperty(nav, "share");
  });

  it("no share sheet: no «Share» button", () => {
    const dialog = open();
    expect(within(dialog).queryByRole("button", { name: "Share" })).toBeNull();
  });
});

describe("a failed write", () => {
  it("toasts and leaves the sheet private", async () => {
    setCharacterSharing.mockImplementationOnce(() =>
      Promise.reject(new Error("offline"))
    );
    const dialog = open();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Create the link" }));
      await Promise.resolve();
    });
    expect(live().shared).toBe(false);
    expect(within(dialog).getByRole("button", { name: "Create the link" })).toBeTruthy();
    expect(JSON.stringify(useToastStore.getState().toasts)).toContain(
      "change sharing for"
    );
  });
});
