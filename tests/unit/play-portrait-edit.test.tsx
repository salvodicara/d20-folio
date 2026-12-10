/**
 * The portrait on the new sheet (classic parity: upload, re-crop, remove). The owner
 * taps the medal or opens ⋯; the cropper is the campaign picture's at a square shape;
 * the writes are the classic flow's (`usePortraitCrop`): the same storage path, the
 * same two stored fields (`portraitUrl`, `portraitCrop`), nothing new. A read-only
 * viewer (the DM looking at a member) gets nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));
const storage = vi.hoisted(() => ({
  compressPortrait: vi.fn(),
  uploadPortrait: vi.fn(),
  deletePortrait: vi.fn(),
}));
vi.mock("@/lib/storage", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...storage,
}));
const firestore = vi.hoisted(() => ({ updateCharacter: vi.fn() }));
vi.mock("@/lib/firestore", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...firestore,
}));
vi.mock("@/lib/image-crop", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  readFileAsDataUrl: () => Promise.resolve("data:image/jpeg;base64,AAAA"),
}));

import { PlaySheet } from "@/domains/play/ui/PlayScreen";
import { PageBarSlot } from "@/ui/shell-bar";
import type { PageMenuAction } from "@/ui/shell-bar";
import { useAuthStore } from "@/stores/authStore";
import { useCharacterStore } from "@/stores/characterStore";
import type { CharacterDoc } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

class FakeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const UID = "owner-uid";
const STORED = "https://storage.example/users/owner-uid/portraits/char.jpeg";
const base = makeCharacterDoc({ classId: "fighter", level: 3, name: "Brann" as never });
const withPortrait: CharacterDoc = {
  ...base,
  portraitUrl: "https://storage.example/old.jpeg",
  portraitCrop: { x: 0, y: 10, width: 100, height: 66.6667 },
};
let menu: PageMenuAction[] = [];
const blob = new Blob(["jpeg"], { type: "image/jpeg" });

function renderSheet(doc: CharacterDoc, readonly = false) {
  useCharacterStore.getState().setCharacter(doc);
  useCharacterStore.setState({ readonly, error: null } as never);
  render(
    <MemoryRouter>
      <PageBarSlot.Provider
        value={
          {
            pageActions: [],
            setPageActions: (a: PageMenuAction[]) => (menu = a),
          } as never
        }
      >
        <PlaySheet
          characterId={doc.id}
          campaign={null}
          back={{ to: "/characters", label: "Characters" }}
        />
      </PageBarSlot.Provider>
    </MemoryRouter>
  );
}
const labels = () => menu.map((a) => a.label);
const pick = (label: string) => {
  const action = menu.find((a) => a.label === label);
  if (!action) throw new Error(`no «${label}» in the menu`);
  act(() => action.onSelect());
};
/** The cropper reads the photo's size when it loads (jsdom never loads images). */
const loadCropper = async (name = "Frame the portrait") => {
  // the photo is read asynchronously first: allow for a busy machine
  const dialog = await screen.findByRole("dialog", { name }, { timeout: 5000 });
  const img = dialog.querySelector(".f-bcrop img");
  if (!img) throw new Error("no cropper image");
  Object.defineProperty(img, "naturalWidth", { value: 800 });
  Object.defineProperty(img, "naturalHeight", { value: 1200 });
  fireEvent.load(img);
  return dialog;
};

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  menu = [];
  storage.compressPortrait.mockResolvedValue(blob);
  storage.uploadPortrait.mockResolvedValue(STORED);
  storage.deletePortrait.mockResolvedValue(undefined);
  firestore.updateCharacter.mockResolvedValue(undefined);
  useAuthStore.setState({ user: { uid: UID } } as never);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("the portrait on the new sheet: who gets it", () => {
  it("the owner's ⋯ offers «Add a portrait» when there is none", () => {
    renderSheet(base);
    expect(labels()).toContain("Add a portrait");
    expect(labels()).not.toContain("Change portrait");
  });

  it("with a portrait: change, reposition, remove", () => {
    renderSheet(withPortrait);
    expect(labels()).toEqual(
      expect.arrayContaining(["Change portrait", "Reposition", "Remove portrait"])
    );
    expect(labels()).not.toContain("Add a portrait");
  });

  it("a read-only viewer gets no portrait entry and no medal button", () => {
    renderSheet(withPortrait, true);
    expect(labels().filter((l) => /portrait|Reposition/i.test(l))).toEqual([]);
    expect(screen.queryByRole("button", { name: "Edit portrait" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add a portrait" })).toBeNull();
  });

  it("tapping the medal opens the portrait's three choices", () => {
    renderSheet(withPortrait);
    fireEvent.click(screen.getByRole("button", { name: "Edit portrait" }));
    const sheet = screen.getByRole("dialog", { name: "Portrait" });
    expect(within(sheet).getByRole("img", { name: "Current portrait" })).toBeTruthy();
    for (const name of ["Change portrait", "Reposition", "Remove portrait"])
      expect(within(sheet).getByRole("button", { name })).toBeTruthy();
  });

  it("with no portrait the medal says what a tap does: «Add a portrait»", () => {
    renderSheet(base);
    expect(screen.getByRole("button", { name: "Add a portrait" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Edit portrait" })).toBeNull();
  });

  it("while a photo uploads the medal is busy and says so, and cannot be tapped", async () => {
    storage.uploadPortrait.mockReturnValue(new Promise(() => {}));
    renderSheet(withPortrait);
    pick("Change portrait");
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("no file input");
    fireEvent.change(input, {
      target: { files: [new File(["x"], "me.png", { type: "image/png" })] },
    });
    const dialog = await loadCropper();
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    const medal = await screen.findByRole("button", { name: "Edit portrait" });
    await waitFor(() => expect(medal).toBeDisabled());
    expect(medal.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("status").textContent).toContain("Saving the portrait");
  });
});

describe("the portrait on the new sheet: the same writes as classic", () => {
  it("«Reposition» → Save writes only `portraitCrop`, a pixel square, and uploads nothing", async () => {
    renderSheet(withPortrait);
    pick("Reposition");
    const dialog = await loadCropper("Reposition the portrait");
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(firestore.updateCharacter).toHaveBeenCalled());
    const [uid, id, patch] = firestore.updateCharacter.mock.calls[0] as [
      string,
      string,
      { portraitCrop: { width: number; height: number } },
    ];
    expect([uid, id]).toEqual([UID, withPortrait.id]);
    expect(Object.keys(patch)).toEqual(["portraitCrop"]);
    expect(
      (patch.portraitCrop.width * 800) / (patch.portraitCrop.height * 1200)
    ).toBeCloseTo(1);
    expect(storage.uploadPortrait).not.toHaveBeenCalled();
  });

  it("a new photo is compressed, uploaded to the character's path, then both fields written", async () => {
    renderSheet(base);
    fireEvent.click(screen.getByRole("button", { name: "Add a portrait" }));
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("no file input");
    fireEvent.change(input, {
      target: { files: [new File(["x"], "me.png", { type: "image/png" })] },
    });
    const dialog = await loadCropper();
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(firestore.updateCharacter).toHaveBeenCalled());
    expect(storage.compressPortrait).toHaveBeenCalled();
    expect(storage.uploadPortrait).toHaveBeenCalledWith(UID, base.id, blob);
    const patch = firestore.updateCharacter.mock.calls[0]?.[2] as Record<string, unknown>;
    expect(Object.keys(patch).sort()).toEqual(["portraitCrop", "portraitUrl"]);
    expect(patch.portraitUrl).toBe(STORED);
    expect(useCharacterStore.getState().character?.portraitUrl).toBe(STORED);
  });

  it("«Cancel» in the cropper writes nothing", async () => {
    renderSheet(withPortrait);
    pick("Reposition");
    const dialog = await loadCropper("Reposition the portrait");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Reposition the portrait" })).toBeNull();
    expect(firestore.updateCharacter).not.toHaveBeenCalled();
  });

  it("«Remove portrait» asks first; «Remove» deletes the file and clears both fields", async () => {
    renderSheet(withPortrait);
    pick("Remove portrait");
    let ask = screen.getByRole("dialog", { name: "Remove the portrait?" });
    fireEvent.click(within(ask).getByRole("button", { name: "Cancel" }));
    expect(storage.deletePortrait).not.toHaveBeenCalled();
    expect(firestore.updateCharacter).not.toHaveBeenCalled();

    pick("Remove portrait");
    ask = screen.getByRole("dialog", { name: "Remove the portrait?" });
    fireEvent.click(within(ask).getByRole("button", { name: "Remove portrait" }));
    await waitFor(() => expect(firestore.updateCharacter).toHaveBeenCalled());
    expect(storage.deletePortrait).toHaveBeenCalledWith(UID, withPortrait.id);
    expect(firestore.updateCharacter).toHaveBeenCalledWith(UID, withPortrait.id, {
      portraitUrl: null,
      portraitCrop: null,
    });
  });
});
