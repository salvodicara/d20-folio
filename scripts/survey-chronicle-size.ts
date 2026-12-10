#!/usr/bin/env node
/**
 * READ-ONLY survey: how close the shared chronicles are to Firestore's 1 MiB document
 * limit. It reads every `campaigns/{campId}/chronicle/main` document and counts:
 *   - the documents per size bucket of their approximate stored size;
 *   - the largest number of entries in a `versions` history.
 * It never writes.
 *
 * Output: counts only. Never an id, a name, a uid, a path or any text.
 *
 * Size: KB means 1,000 bytes. Each bucket holds its lower edge: exactly 100,000 bytes
 * is "100-500KB", exactly 500,000 is "500-900KB", exactly 900,000 is ">900KB".
 *
 * Run with (the operator provides GOOGLE_APPLICATION_CREDENTIALS):
 *   node --import ./scripts/alias-loader.mjs scripts/survey-chronicle-size.ts
 */

/// <reference types="node" />

import { resolve } from "node:path";
import process, { argv as processArgv } from "node:process";
import { pathToFileURL } from "node:url";
import {
  discoverDocuments,
  isRecord,
  readTargetConfiguration,
  type MigrationSourceDocument,
} from "./lib/migration-kit.ts";

const CHRONICLE = /^campaigns\/[^/]+\/chronicle\/main$/;

export type SizeBucket = "<100KB" | "100-500KB" | "500-900KB" | ">900KB";
const BUCKETS: SizeBucket[] = ["<100KB", "100-500KB", "500-900KB", ">900KB"];

export interface ChronicleSizeSurvey {
  format: "d20-folio-chronicle-size-survey-v1";
  documents: number;
  bySize: Record<SizeBucket, number>;
  maxVersions: number;
}

/**
 * A fixed allowance for what is not text: the field names, `lastEditedBy`, the
 * timestamps (the document's and each version's), and each version's `editedBy` and
 * `editedByName`. Generous on purpose: an estimate a little high is the safe side.
 */
const DOC_OVERHEAD_BYTES = 1_000;
const VERSION_OVERHEAD_BYTES = 200;

const encoder = new TextEncoder();
const utf8 = (value: unknown): number =>
  typeof value === "string" ? encoder.encode(value).length : 0;

/** Approximate stored bytes: UTF-8 bytes of `text` and of every version's
 *  `textSnapshot`, plus the fixed overheads above. */
export function chronicleBytes(data: Record<string, unknown>): number {
  const versions = Array.isArray(data.versions) ? data.versions : [];
  let bytes = DOC_OVERHEAD_BYTES + utf8(data.text);
  for (const version of versions)
    bytes +=
      VERSION_OVERHEAD_BYTES + (isRecord(version) ? utf8(version.textSnapshot) : 0);
  return bytes;
}

export function sizeBucket(bytes: number): SizeBucket {
  if (bytes < 100_000) return "<100KB";
  if (bytes < 500_000) return "100-500KB";
  if (bytes < 900_000) return "500-900KB";
  return ">900KB";
}

export function surveyChronicleSize(
  documents: readonly Pick<MigrationSourceDocument, "data">[]
): ChronicleSizeSurvey {
  const survey: ChronicleSizeSurvey = {
    format: "d20-folio-chronicle-size-survey-v1",
    documents: 0,
    bySize: Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<SizeBucket, number>,
    maxVersions: 0,
  };
  for (const doc of documents) {
    survey.documents += 1;
    survey.bySize[sizeBucket(chronicleBytes(doc.data))] += 1;
    const versions = Array.isArray(doc.data.versions) ? doc.data.versions.length : 0;
    survey.maxVersions = Math.max(survey.maxVersions, versions);
  }
  return survey;
}

export const DISCOVERY = [{ collectionGroup: "chronicle", pattern: CHRONICLE }];

async function run(): Promise<void> {
  const target = await readTargetConfiguration();
  const [{ initializeApp, applicationDefault, deleteApp }, { getFirestore }] =
    await Promise.all([import("firebase-admin/app"), import("firebase-admin/firestore")]);
  const app = initializeApp({
    projectId: target.projectId,
    ...(target.emulator ? {} : { credential: applicationDefault() }),
  });
  console.log(
    `Target: ${target.projectId} (${target.emulator ? "explicit emulator" : "production read"})`
  );
  try {
    const found = await discoverDocuments(getFirestore(app), DISCOVERY);
    console.log(JSON.stringify(surveyChronicleSize(found.map((d) => d.source)), null, 2));
  } finally {
    await deleteApp(app);
  }
}

if (processArgv[1] && import.meta.url === pathToFileURL(resolve(processArgv[1])).href) {
  run().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
