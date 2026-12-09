/**
 * Gap 26 of the new-UI parity list: the new frame offers what the classic offers for
 * help. The «?» key opens a keyboard-shortcuts sheet (GitHub's and Linear's pattern)
 * that lists only the keys the new UI really answers; «Report a bug» opens the classic's
 * reporter from the account menu and from Settings (D&D Beyond's and Discord's account
 * menu). The new UI is dark only by design (owner): no theme control anywhere in it.
 */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  openReport: vi.fn(() => Promise.resolve()),
  openReportAfterPaint: vi.fn(),
  coarse: false,
}));

vi.mock("@/lib/firebase", () => ({ db: {}, auth: {} }));
vi.mock("@/lib/auth", () => ({ signOut: vi.fn() }));
vi.mock("@/features/campaigns/global-combat", () => ({ GlobalCombatMount: () => null }));
vi.mock("@/features/account/library-mount", () => ({ LibraryMount: () => null }));
vi.mock("@/features/report/open-report", () => ({
  openReport: h.openReport,
  openReportAfterPaint: h.openReportAfterPaint,
}));
vi.mock("@/hooks/useCoarsePointer", () => ({ useCoarsePointer: () => h.coarse }));
vi.mock("@/hooks/useIsAdmin", () => ({ useIsAdmin: () => false }));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      user: { uid: "u1", email: "player@example.com", displayName: "Player" },
      profile: { displayName: "Player", newUi: true },
    }),
}));

import { NewAppShell } from "@/app/NewAppShell";
import { SettingsScreen } from "@/domains/account/ui/SettingsScreen";
import { useUIStore } from "@/stores/uiStore";

function shell() {
  return render(
    <MemoryRouter initialEntries={["/settings"]}>
      <Routes>
        <Route element={<NewAppShell />}>
          <Route path="*" element={<input aria-label="A field" />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

function openAccountMenu() {
  fireEvent.click(screen.getByRole("button", { name: "Your account" }));
}

function pressQuestionMark(target: Element = document.body) {
  act(() => {
    fireEvent.keyDown(target, { key: "?", shiftKey: true });
  });
}

/** The sheet's dialog, once its lazy chunk has loaded. */
async function sheet() {
  return within(
    await screen.findByRole("dialog", { name: "Keyboard shortcuts" }, { timeout: 5000 })
  );
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  h.openReport.mockClear();
  h.openReportAfterPaint.mockClear();
  h.coarse = false;
  useUIStore.setState({ shortcutsOpen: false });
});

afterEach(() => {
  useUIStore.setState({ shortcutsOpen: false });
});

describe("the «?» key on the new frame", () => {
  it("opens the keyboard-shortcuts sheet", async () => {
    shell();
    pressQuestionMark();
    expect(await sheet()).toBeTruthy();
  });

  it("stays a typed character inside a field", () => {
    shell();
    pressQuestionMark(screen.getByRole("textbox", { name: "A field" }));
    expect(useUIStore.getState().shortcutsOpen).toBe(false);
  });

  it("lists only the keys the new UI answers", async () => {
    shell();
    pressQuestionMark();
    const s = await sheet();
    const labels = s.getAllByRole("term").map((el) => el.textContent);
    expect(labels).toEqual([
      "Open search",
      "Show keyboard shortcuts",
      "Close the topmost layer",
      "Undo last action",
      "Redo last undone action",
      "Previous / next turn",
      "Move the selection",
      "Open the selected result",
    ]);
    // the classic's keys the new frame does not bind
    for (const gone of [
      "Toggle the command palette",
      "Go to Characters",
      "Go to Settings",
      "Toggle edit mode",
      "Previous / next tab",
      "Jump to first / last",
    ])
      expect(s.queryByText(gone)).toBeNull();
    // ⌘K only: the new frame does not bind «/»
    expect(s.queryByText("/")).toBeNull();
  });
});

describe("the new frame's account menu", () => {
  it("opens the classic's reporter, after the menu has closed", () => {
    shell();
    openAccountMenu();
    fireEvent.click(screen.getByRole("button", { name: "Report a bug" }));
    expect(h.openReportAfterPaint).toHaveBeenCalledTimes(1);
    expect(h.openReport).not.toHaveBeenCalled();
  });

  it("opens the shortcuts sheet", async () => {
    shell();
    openAccountMenu();
    fireEvent.click(screen.getByRole("button", { name: "Keyboard shortcuts" }));
    expect(await sheet()).toBeTruthy();
  });

  it("on a touch screen, advertises no keys", () => {
    h.coarse = true;
    shell();
    openAccountMenu();
    expect(screen.queryByRole("button", { name: "Keyboard shortcuts" })).toBeNull();
    expect(screen.getByRole("button", { name: "Report a bug" })).toBeTruthy();
  });

  it("shows no theme or appearance control (dark only, by design)", () => {
    shell();
    openAccountMenu();
    expect(
      screen.queryByRole("button", { name: /theme|appearance|tema|aspetto/i })
    ).toBeNull();
  });
});

describe("the new Settings screen", () => {
  function settings() {
    return render(
      <MemoryRouter>
        <SettingsScreen />
      </MemoryRouter>
    );
  }

  it("opens the classic's reporter", () => {
    settings();
    fireEvent.click(screen.getByRole("button", { name: "Report a bug" }));
    expect(h.openReport).toHaveBeenCalledTimes(1);
  });

  it("opens the shortcuts sheet", async () => {
    settings();
    fireEvent.click(screen.getByRole("button", { name: "Keyboard shortcuts" }));
    await waitFor(() => expect(useUIStore.getState().shortcutsOpen).toBe(true));
  });

  it("on a touch screen, advertises no keys", () => {
    h.coarse = true;
    settings();
    expect(screen.queryByRole("button", { name: "Keyboard shortcuts" })).toBeNull();
  });

  it("shows no theme or appearance control (dark only, by design)", () => {
    settings();
    expect(screen.queryByText(/theme|appearance|tema|aspetto/i)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /light|dark|system|chiaro|scuro/i })
    ).toBeNull();
  });
});
