/**
 * Rebuilds the vendored reference snapshots in `references/` from local checkouts of
 * the two pinned upstream repositories. Run by hand when a pin moves; never in CI.
 *
 *   git clone --filter=blob:none --no-checkout https://github.com/foundryvtt/dnd5e <F>
 *   git -C <F> sparse-checkout set --no-cone '/packs/_source/*24/**' && git -C <F> checkout <FOUNDRY_PIN>
 *   git clone --filter=blob:none --no-checkout https://github.com/5e-bits/5e-srd-api <B>
 *   git -C <B> sparse-checkout set --no-cone '/packages/5e-database/src/2024/en/**' && git -C <B> checkout <BITS_PIN>
 *   node scripts/srd-crosscheck/refresh-references.ts <F> <B>
 *
 * Why vendor instead of fetching at check time: the check must be deterministic and
 * offline in CI, and the trimmed snapshots (canonical fields only, no prose) are a few
 * hundred kilobytes instead of tens of megabytes of upstream files.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";

import { bitsRecords } from "./bits-records.ts";
import { foundryRecords } from "./foundry-records.ts";
import type { FoundryDoc } from "./foundry-spells.ts";
import type { ReferenceSnapshot } from "./model.ts";
import { snapshotJson } from "./snapshot-io.ts";

/** release-6.1.2 of the dnd5e system (2026-11-26). */
export const FOUNDRY_PIN = "75750bf1b8bd79f8448af40495c8bb5c99f49551";
/** main of 5e-srd-api on 2026-12-15. */
export const BITS_PIN = "ed73ede71b4466780fc608ef93e1a610b66ec811";

const OUT = path.join(import.meta.dirname, "references");

function checkPin(dir: string, pin: string): void {
  const head = execFileSync("git", ["-C", dir, "rev-parse", "HEAD"], {
    encoding: "utf8",
  });
  if (head.trim() !== pin) {
    throw new Error(`${dir} is at ${head.trim()}, expected the pin ${pin}`);
  }
}

function yamlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return yamlFiles(full);
    return name.endsWith(".yml") && !name.startsWith("_") ? [full] : [];
  });
}

/** Actor folders that hold summons, player premades and vehicles, not SRD monsters. */
const NOT_MONSTERS =
  /actors24\/(?:summons|conjurations|premades|companions|magic-items|vehicles)\//;

/** Every SRD 5.2 (2024, CC-BY-4.0) document of the `*24` packs. */
function foundryDocs(root: string): FoundryDoc[] {
  const packs = path.join(root, "packs", "_source");
  return readdirSync(packs)
    .filter((pack) => pack.endsWith("24"))
    .flatMap((pack) => yamlFiles(path.join(packs, pack)))
    .filter((file) => !NOT_MONSTERS.test(file))
    .map((file) => parse(readFileSync(file, "utf8")) as Partial<FoundryDoc>)
    .filter(
      (doc): doc is FoundryDoc =>
        doc.system?.source?.rules === "2024" && doc.system.source.license === "CC-BY-4.0"
    );
}

function bitsFile(root: string, name: string): unknown {
  const file = path.join(root, "packages/5e-database/src/2024/en", `5e-SRD-${name}.json`);
  return JSON.parse(readFileSync(file, "utf8")) as unknown;
}

function main(): void {
  const [foundryDir, bitsDir] = process.argv.slice(2);
  if (!foundryDir || !bitsDir) {
    throw new Error("usage: refresh-references.ts <foundry-checkout> <5e-bits-checkout>");
  }
  checkPin(foundryDir, FOUNDRY_PIN);
  checkPin(bitsDir, BITS_PIN);
  const snapshots: ReferenceSnapshot[] = [
    {
      id: "foundry",
      repository: "https://github.com/foundryvtt/dnd5e",
      commit: FOUNDRY_PIN,
      license: "Code MIT; SRD 5.2 data CC-BY-4.0",
      records: foundryRecords(foundryDocs(foundryDir)),
    },
    {
      id: "5e-bits",
      repository: "https://github.com/5e-bits/5e-srd-api",
      commit: BITS_PIN,
      license: "Code MIT; SRD 5.2 data CC-BY-4.0",
      records: bitsRecords((name) => bitsFile(bitsDir, name)),
    },
  ];
  for (const snapshot of snapshots) {
    writeFileSync(path.join(OUT, `${snapshot.id}.json`), snapshotJson(snapshot));
  }
}

main();
