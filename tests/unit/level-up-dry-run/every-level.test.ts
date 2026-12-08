/**
 * Every SRD class can be levelled from 1 to 20 on the new level-up screen, one level at
 * a time, answered like a player: at no level does the screen ask something a player
 * cannot finish. The new UI has no classic fallback any more (the /level-up/classic
 * hand-off is gone), so a level it could not finish would strand the player.
 */
import { describe, expect, it } from "vitest";

import { getClasses } from "@/lib/classes";
import { commitLevelUp } from "@/lib/level-up-commit";

import { answerLikeAPlayer, parseCombo, startingDoc } from "./_harness";
import { SRD_CLASSES, SRD_SUBCLASS } from "./_srd";

describe("level-up: every SRD class, every level from 1 to 20", () => {
  for (const classId of Object.keys(SRD_CLASSES)) {
    it(`${classId} 1 → 20`, () => {
      let doc = startingDoc(parseCombo(`${classId}:1`));
      const stuck: string[] = [];
      for (let from = 1; from < 20; from++) {
        const asks = answerLikeAPlayer(doc, classId, SRD_SUBCLASS[classId] ?? null);
        if (!asks.complete) {
          const open = asks.rows
            .filter((r) => r.picked.length < r.count)
            .map((r) => `${r.key} ${r.picked.length}/${r.count}`);
          stuck.push(`${classId} ${from}→${from + 1}: ${open.join(", ")}`);
          break;
        }
        doc = commitLevelUp(doc, asks.picks);
      }
      expect(stuck).toEqual([]);
      expect(getClasses(doc.character).find((e) => e.classId === classId)?.level).toBe(
        20
      );
    }, 60_000);
  }
});
