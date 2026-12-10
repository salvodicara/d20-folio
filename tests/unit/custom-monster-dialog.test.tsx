/**
 * The DM's own monster, from «Aggiungi mostri»: «Nuovo mostro» opens the form; saving
 * puts it in the DM's library, first in the list («I tuoi»). Each of the DM's own rows
 * can be edited, or deleted after a confirmation.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/i18n/resolver", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/resolver")>()),
  localizeSrd: (_kind: string, id: string) => id,
}));

import { AddMonstersDialog } from "@/domains/combat/ui/AddMonstersDialog";
import { useLibraryStore } from "@/stores/libraryStore";
import type { CampaignDoc } from "@/types/campaign";

const campaign = {
  id: "camp",
  dmUid: "dm",
  members: ["dm"],
  memberDetails: {},
} as unknown as CampaignDoc;

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  useLibraryStore.setState({
    loaded: true,
    persist: () => {},
    entries: [
      {
        id: "lib-1",
        kind: "monster",
        savedAt: 1,
        item: { name: "Ash Raider", ac: 13, maxHp: 22 },
      },
    ],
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

describe("the DM's own monsters", () => {
  it("a monster with the DM's portrait shows it in its row, with its crop", () => {
    useLibraryStore.setState({
      entries: [
        {
          id: "lib-2",
          kind: "monster",
          savedAt: 2,
          item: {
            name: "Mire Witch",
            ac: 12,
            maxHp: 30,
            portraitUrl: "https://example.test/mire-witch.png",
            portraitCrop: { x: 10, y: 5, width: 50, height: 50 },
          },
        },
      ],
    });
    open();
    const img = document.querySelector('img[src="https://example.test/mire-witch.png"]');
    expect(img).not.toBeNull();
    expect(img?.closest(".f-crop")).not.toBeNull();
  });

  it("«New monster» saves one to the library", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "New monster" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Monster name" }), {
      target: { value: "Bog Hag" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "AC" }), {
      target: { value: "17" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Max HP" }), {
      target: { value: "82" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const names = useLibraryStore
      .getState()
      .entries.map((e) => (e.kind === "monster" ? e.item.name : ""));
    expect(names).toContain("Bog Hag");
  });

  it("an own monster is edited in place", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Edit: Ash Raider" }));
    const ac = screen.getByRole("textbox", { name: "AC" });
    expect(ac).toHaveValue("13");
    fireEvent.change(ac, { target: { value: "15" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const entry = useLibraryStore.getState().entries.find((e) => e.id === "lib-1");
    expect(entry?.kind === "monster" && entry.item.ac).toBe(15);
  });

  it("a number out of range says why «Save» is off", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "New monster" }));
    fireEvent.change(screen.getByRole("textbox", { name: "AC" }), {
      target: { value: "50" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Max HP" }), {
      target: { value: "0" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: /Challenge Rating/ }), {
      target: { value: "1/3" },
    });
    expect(screen.getByRole("textbox", { name: "AC" })).toHaveAccessibleDescription(
      "Enter a whole number from 0 to 40."
    );
    expect(screen.getByRole("textbox", { name: "Max HP" })).toHaveAccessibleDescription(
      "Enter a whole number from 1 to 9999."
    );
    expect(screen.getByRole("textbox", { name: /Challenge Rating/ })).toHaveAttribute(
      "aria-invalid",
      "true"
    );
    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute(
      "aria-disabled",
      "true"
    );
  });

  it("the delete confirmation can be cancelled", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Delete: Ash Raider" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(useLibraryStore.getState().entries).toHaveLength(1);
  });

  it("an own monster is deleted only after the DM confirms", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Delete: Ash Raider" }));
    expect(useLibraryStore.getState().entries).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(useLibraryStore.getState().entries).toHaveLength(0);
  });
});
