# Attribution for the vendored SRD cross-check references

The two JSON files in this folder are trimmed, machine-normalised extracts (numbers,
dice, ids and flags only; no prose) used by `pnpm srd:crosscheck`. They are rebuilt
with `scripts/srd-crosscheck/refresh-references.ts` from these pinned commits:

| File           | Source                                                                    | Commit                                     |
| -------------- | ------------------------------------------------------------------------- | ------------------------------------------ |
| `foundry.json` | Foundry VTT dnd5e system, `packs/_source/*24` (release-6.1.2)             | `75750bf1b8bd79f8448af40495c8bb5c99f49551` |
| `5e-bits.json` | 5e-bits 5e-srd-api, `packages/5e-database/src/2024/en` (main, 2026-12-15) | `ed73ede71b4466780fc608ef93e1a610b66ec811` |

Only records marked SRD 5.2 / `CC-BY-4.0` (Foundry: `system.source.license`, rules
`2024`) are read. No 5etools data is used.

Code licences: the Foundry VTT dnd5e system and 5e-srd-api are both MIT-licensed. The
extracts contain no code from either project.

Data licence: This work includes material from the System Reference Document 5.2.1
("SRD 5.2.1") by Wizards of the Coast LLC, available at
https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons
Attribution 4.0 International License, available at
https://creativecommons.org/licenses/by/4.0/legalcode.
