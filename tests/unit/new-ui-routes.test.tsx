/**
 * One switch for the whole new UI (#1233, coordinator 2026-12-07): the player's toggle
 * opens every screen in the new frame, the campaign list, the campaign, its member sheet
 * and the invite link included, so an opted-in player never meets a classic campaign
 * screen and an opted-out one never meets a new one.
 */
import { describe, expect, it, vi } from "vitest";
import { matchRoutes, type RouteObject } from "react-router";
import { isValidElement } from "react";

vi.mock("@/lib/firebase", () => ({ db: {}, auth: {}, storage: {} }));

import { buildRouter, routerFor } from "@/app/router";
import { AppShell } from "@/app/AppShell";

function inClassicFrame(routes: RouteObject[], path: string): boolean {
  const matches = matchRoutes(routes, path) ?? [];
  expect(matches.length).toBeGreaterThan(0);
  return matches.some(
    (m) => isValidElement(m.route.element) && m.route.element.type === AppShell
  );
}

const CAMPAIGN = ["/campaigns/c1", "/campaigns/c1/sheets/u2", "/campaigns", "/join/abc"];
const REBUILT = [
  "/characters",
  "/characters/new",
  "/characters/c1",
  "/compendium",
  "/settings",
];

describe("routes per interface", () => {
  it("classic: every screen is classic, the campaign ones included", () => {
    const { routes } = buildRouter(false);
    for (const path of [...CAMPAIGN, ...REBUILT]) {
      expect(inClassicFrame(routes, path), path).toBe(true);
    }
  });

  it("the player's toggle: every screen is new, the campaign ones included", () => {
    const { routes } = buildRouter(true);
    for (const path of [...CAMPAIGN, ...REBUILT]) {
      expect(inClassicFrame(routes, path), path).toBe(false);
    }
  });
});

// A route that suspends with no boundary above it (the /ui stories page) makes React
// drop the first mount and render again from scratch: a router (and its lazy screens)
// built during render would be new every time, so the page never resolved. One router
// per choice, kept for the page's life.
describe("routerFor", () => {
  it("hands back the same router for the same choice", () => {
    expect(routerFor(true)).toBe(routerFor(true));
    expect(routerFor(false)).toBe(routerFor(false));
    expect(routerFor(true)).not.toBe(routerFor(false));
  });
});
