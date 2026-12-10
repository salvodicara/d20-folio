/**
 * The DM's own monster's portrait on the new fight screen (parity gap 27b), the same
 * upload as the classic: the file is compressed by `compressImage`, framed square in
 * the new UI's cropper, and stored by `uploadMonsterPortrait` at the monster's library
 * id, its crop beside it. A new monster's portrait uploads once it is saved; a saved
 * one's art is replaced, re-cropped or removed at once, as the classic seal does. A
 * file that is not an image, or one too large to store, is refused as the classic
 * refuses it.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/i18n/resolver", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/resolver")>()),
  localizeSrd: (_kind: string, id: string) => id,
}));
const storage = vi.hoisted(() => ({
  compressImage: vi.fn((file: Blob) => Promise.resolve(file)),
  uploadMonsterPortrait: vi.fn(() => Promise.resolve("https://example.test/new.jpeg")),
  deleteMonsterPortrait: vi.fn(() => Promise.resolve()),
}));
vi.mock("@/lib/storage", () => storage);
vi.mock("@/lib/image-crop", () => ({
  readFileAsDataUrl: vi.fn(() => Promise.resolve("data:image/jpeg;base64,AAAA")),
}));

import { AddMonstersDialog } from "@/domains/combat/ui/AddMonstersDialog";
import { useAuthStore } from "@/stores/authStore";
import { useLibraryStore } from "@/stores/libraryStore";
import { useToastStore } from "@/stores/toastStore";
import type { CampaignDoc, CustomMonster } from "@/types/campaign";
import type { User } from "firebase/auth";

const campaign = {
  id: "camp",
  dmUid: "dm",
  members: ["dm"],
  memberDetails: {},
} as unknown as CampaignDoc;

// The picture the cropper frames: 2000 × 1000 px.
const SIZE = { width: 2000, height: 1000 };

const withArt: CustomMonster = {
  name: "Mire Witch",
  ac: 12,
  maxHp: 30,
  portraitUrl: "https://example.test/mire-witch.jpeg",
  portraitCrop: { x: 10, y: 5, width: 40, height: 80 },
};

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  Object.defineProperty(HTMLImageElement.prototype, "naturalWidth", {
    configurable: true,
    get: () => SIZE.width,
  });
  Object.defineProperty(HTMLImageElement.prototype, "naturalHeight", {
    configurable: true,
    get: () => SIZE.height,
  });
  useAuthStore.setState({ user: { uid: "dm" } as User });
  useToastStore.setState({ toasts: [] });
  useLibraryStore.setState({
    loaded: true,
    persist: () => {},
    entries: [{ id: "lib-1", kind: "monster", savedAt: 1, item: withArt }],
  });
});

const open = () =>
  render(
    <AddMonstersDialog
      campaign={campaign}
      locale="en"
      uid="dm"
      onAdd={() => {}}
      onClose={() => {}}
    />
  );

const monsterDialog = (name: string) => screen.getByRole("dialog", { name });
const cropper = () => screen.getByRole("dialog", { name: "Set Portrait" });
const entry = (id: string) => {
  const e = useLibraryStore.getState().entries.find((x) => x.id === id);
  return e?.kind === "monster" ? e.item : undefined;
};

/** Choose a file in the monster dialog's hidden picker and wait for the cropper. */
async function choose(file: File): Promise<void> {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("no file picker");
  expect(input).toHaveAttribute("accept", "image/*");
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
    await Promise.resolve();
  });
}

/** Load the picture in the cropper (jsdom never decodes it) and save the frame. */
async function saveCrop(): Promise<void> {
  const img = cropper().querySelector(".f-bcrop img");
  if (!img) throw new Error("no cropper picture");
  fireEvent.load(img);
  await act(async () => {
    fireEvent.click(within(cropper()).getByRole("button", { name: "Save" }));
    await Promise.resolve();
  });
}

const messages = () => useToastStore.getState().toasts.map((x) => x.message);
const photo = () => new File(["x"], "witch.png", { type: "image/png" });
const pixelAspect = (crop: { width: number; height: number }) =>
  ((crop.width / 100) * SIZE.width) / ((crop.height / 100) * SIZE.height);

describe("the DM's own monster's portrait", () => {
  it("a new monster's portrait is compressed, framed square and uploaded at its library id", async () => {
    useLibraryStore.setState({ entries: [] });
    open();
    fireEvent.click(screen.getByRole("button", { name: "New monster" }));
    const file = photo();
    await choose(file);
    expect(storage.compressImage).toHaveBeenCalledWith(file);
    await saveCrop();
    const dialog = monsterDialog("New monster");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Monster name" }), {
      target: { value: "Bog Hag" },
    });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "AC" }), {
      target: { value: "17" },
    });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Max HP" }), {
      target: { value: "82" },
    });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
      await Promise.resolve();
    });
    const saved = useLibraryStore.getState().entries[0];
    expect(saved).toBeDefined();
    expect(storage.uploadMonsterPortrait).toHaveBeenCalledWith("dm", saved?.id, file);
    const item = entry(saved?.id ?? "");
    expect(item?.portraitUrl).toBe("https://example.test/new.jpeg");
    expect(item?.portraitCrop).toBeDefined();
    expect(pixelAspect(item?.portraitCrop ?? { width: 0, height: 1 })).toBeCloseTo(1);
  });

  it("a new monster's chosen portrait can be dropped before saving: nothing uploads", async () => {
    useLibraryStore.setState({ entries: [] });
    open();
    fireEvent.click(screen.getByRole("button", { name: "New monster" }));
    await choose(photo());
    await saveCrop();
    fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    const dialog = monsterDialog("New monster");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Monster name" }), {
      target: { value: "Bog Hag" },
    });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "AC" }), {
      target: { value: "17" },
    });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Max HP" }), {
      target: { value: "82" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(storage.uploadMonsterPortrait).not.toHaveBeenCalled();
    expect(useLibraryStore.getState().entries).toHaveLength(1);
  });

  it("a saved monster's new portrait replaces the art at once and survives «Save»", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Edit: Mire Witch" }));
    fireEvent.click(screen.getByRole("button", { name: "Upload new" }));
    const file = photo();
    await choose(file);
    await saveCrop();
    expect(storage.uploadMonsterPortrait).toHaveBeenCalledWith("dm", "lib-1", file);
    expect(entry("lib-1")?.portraitUrl).toBe("https://example.test/new.jpeg");
    const crop = entry("lib-1")?.portraitCrop;
    expect(pixelAspect(crop ?? { width: 0, height: 1 })).toBeCloseTo(1);
    const dialog = monsterDialog("Mire Witch");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "AC" }), {
      target: { value: "14" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(entry("lib-1")).toMatchObject({
      ac: 14,
      portraitUrl: "https://example.test/new.jpeg",
      portraitCrop: crop,
    });
  });

  it("a re-crop stores the new frame and keeps the stored picture", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Edit: Mire Witch" }));
    fireEvent.click(screen.getByRole("button", { name: "Re-crop" }));
    expect(cropper().querySelector(".f-bcrop img")).toHaveAttribute(
      "src",
      withArt.portraitUrl
    );
    const framed = cropper().querySelector(".f-bcrop img");
    if (framed) fireEvent.load(framed);
    fireEvent.change(within(cropper()).getByRole("slider", { name: "Zoom" }), {
      target: { value: "2" },
    });
    await saveCrop();
    expect(storage.uploadMonsterPortrait).not.toHaveBeenCalled();
    expect(entry("lib-1")?.portraitUrl).toBe(withArt.portraitUrl);
    expect(entry("lib-1")?.portraitCrop).not.toEqual(withArt.portraitCrop);
  });

  it("«Remove photo» deletes the stored file and clears the art, and «Save» keeps it gone", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Edit: Mire Witch" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
      await Promise.resolve();
    });
    expect(storage.deleteMonsterPortrait).toHaveBeenCalledWith("dm", "lib-1");
    expect(entry("lib-1")?.portraitUrl).toBeUndefined();
    expect(entry("lib-1")?.portraitCrop).toBeUndefined();
    fireEvent.click(
      within(monsterDialog("Mire Witch")).getByRole("button", { name: "Save" })
    );
    expect(entry("lib-1")?.portraitUrl).toBeUndefined();
    expect(entry("lib-1")?.portraitCrop).toBeUndefined();
  });

  it("a file the browser cannot read as an image is refused, as on the classic", async () => {
    storage.compressImage.mockImplementationOnce(() =>
      Promise.reject(new Error("Failed to load image for compression"))
    );
    open();
    fireEvent.click(screen.getByRole("button", { name: "Edit: Mire Witch" }));
    await choose(new File(["%PDF"], "notes.pdf", { type: "application/pdf" }));
    expect(screen.queryByRole("dialog", { name: "Set Portrait" })).toBeNull();
    expect(messages()).toContain("Could not read image file.");
    expect(storage.uploadMonsterPortrait).not.toHaveBeenCalled();
    expect(entry("lib-1")?.portraitUrl).toBe(withArt.portraitUrl);
  });

  it("a new monster refuses a file that is not an image the same way", async () => {
    storage.compressImage.mockImplementationOnce(() =>
      Promise.reject(new Error("Failed to load image for compression"))
    );
    useLibraryStore.setState({ entries: [] });
    open();
    fireEvent.click(screen.getByRole("button", { name: "New monster" }));
    await choose(new File(["%PDF"], "notes.pdf", { type: "application/pdf" }));
    expect(screen.queryByRole("dialog", { name: "Set Portrait" })).toBeNull();
    expect(messages()).toContain("Could not read image file.");
    expect(screen.queryByRole("button", { name: "Remove photo" })).toBeNull();
  });

  it("a picture too large to store is refused, as on the classic, and the art stays", async () => {
    storage.uploadMonsterPortrait.mockImplementationOnce(() =>
      Promise.reject(new Error("Portrait is too large (max 5MB)"))
    );
    open();
    fireEvent.click(screen.getByRole("button", { name: "Edit: Mire Witch" }));
    await choose(photo());
    await saveCrop();
    await act(async () => {
      await Promise.resolve();
    });
    expect(messages()).toContain(
      "Couldn't save the portrait. Check your connection and try again."
    );
    expect(entry("lib-1")?.portraitUrl).toBe(withArt.portraitUrl);
  });
});
