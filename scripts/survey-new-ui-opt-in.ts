#!/usr/bin/env node
/**
 * READ-ONLY: how many players opted in to the new interface (#1233), read from
 * `users/{uid}.newUi`, and how many of them are admins (`users/{uid}.role == "admin"`,
 * the field `useIsAdmin` and `firestore.rules` read). Until the go/no-go the switch is the
 * admins' only (coordinator, 2026-12-07), so a non-admin count here is a player who opted
 * in before and keeps the new interface. Counts only: never an id, a name or an email.
 *
 * Run with (the operator provides GOOGLE_APPLICATION_CREDENTIALS):
 *   node --import ./scripts/alias-loader.mjs scripts/survey-new-ui-opt-in.ts
 */

/// <reference types="node" />

import { resolve } from "node:path";
import process, { argv as processArgv } from "node:process";
import { pathToFileURL } from "node:url";
import { readTargetConfiguration } from "./lib/migration-kit.ts";

export interface NewUiOptInSurvey {
  users: number;
  /** `newUi === true`: the new interface on every page load. */
  optedIn: number;
  /** Of the opted in, admins. */
  optedInAdmins: number;
  /** Every admin, opted in or not. */
  admins: number;
}

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

export function surveyNewUiOptIn(users: ReadonlyArray<unknown>): NewUiOptInSurvey {
  const survey: NewUiOptInSurvey = { users: 0, optedIn: 0, optedInAdmins: 0, admins: 0 };
  for (const raw of users) {
    const user = record(raw);
    const admin = user.role === "admin";
    survey.users += 1;
    if (admin) survey.admins += 1;
    if (user.newUi === true) {
      survey.optedIn += 1;
      if (admin) survey.optedInAdmins += 1;
    }
  }
  return survey;
}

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
    const db = getFirestore(app);
    // Only the two fields the count needs leave the server.
    const snap = await db.collection("users").select("newUi", "role").get();
    console.log(
      JSON.stringify(surveyNewUiOptIn(snap.docs.map((doc) => doc.data())), null, 2)
    );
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
