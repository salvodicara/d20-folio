/**
 * A toast's «Annulla» stays reachable while a modal is open (design review of #1511):
 * a modal <dialog> makes the page under it inert, so the new UI's toast host draws the
 * toast inside the newest open dialog, and back on the page once it closes.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";

import { NewToasts } from "@/app/NewToasts";
import i18n from "@/i18n";
import { useToastStore } from "@/stores/toastStore";
import { Dialog } from "@/ui";

function Page({ open }: { open: boolean }) {
  return (
    <div className="fui">
      <Dialog open={open} onClose={() => {}} title="Manage spells" closeLabel="Close">
        <p>body</p>
      </Dialog>
      <NewToasts />
    </div>
  );
}

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});
afterEach(() => useToastStore.setState({ toasts: [] }));

describe("the toast while a dialog is open", () => {
  it("sits inside the open dialog, then on the page once it closes", () => {
    const { rerender } = render(<Page open />);
    act(() => {
      useToastStore
        .getState()
        .showToast({ message: "Spell removed", duration: 5000, onUndo: () => {} });
    });
    const dialog = screen.getByRole("dialog");
    expect(dialog).toContainElement(screen.getByRole("status"));
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
    rerender(<Page open={false} />);
    expect(screen.getByRole("status").closest("dialog")).toBeNull();
  });
});
