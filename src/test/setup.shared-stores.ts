/*
 * Setup for the `fast` project only. That project shares one module graph per worker
 * (`isolate: false`), so a store keeps whatever the previous test file left in it.
 * Each file starts from every store's initial state, as it did when each file had a
 * graph of its own.
 *
 * The auth and save stores are left out: they load Firebase, which cannot start
 * without its keys, so the files that use them mock it and run in `fast-mocks`.
 * The UI store is left out too: it reads `window.matchMedia` as it loads, which
 * the jsdom files in this project do not have.
 * Never add this file to `fast-mocks`: it loads the real stores before a test file's
 * `vi.mock` can replace their dependencies, and those mocks would then do nothing.
 */
import type { StoreApi } from "zustand";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import { useConfirmStore } from "@/stores/confirmStore";
import { useLibraryStore } from "@/stores/libraryStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";

/** Puts one store back to the state it was created with. */
function resetStore<State>(store: StoreApi<State>): void {
  store.setState(store.getInitialState(), true);
}

resetStore(useCharacterStore);
resetStore(useCombatStore);
resetStore(useConfirmStore);
resetStore(useLibraryStore);
resetStore(useToastStore);
resetStore(useUndoStore);
