/**
 * The read-only survey of who opted in to the new interface (`users/{uid}.newUi`): counts
 * only (all users, opted in, of whom admins), never an id or an email.
 */
import { describe, expect, it } from "vitest";

import { surveyNewUiOptIn } from "../../scripts/survey-new-ui-opt-in";

describe("the new-UI opt-in survey", () => {
  it("counts users, the opted in, and the admins among them", () => {
    const survey = surveyNewUiOptIn([
      { newUi: true, role: "admin", email: "a@example.com" },
      { newUi: true },
      { newUi: false, role: "admin" },
      {},
      { newUi: "yes" },
    ]);
    expect(survey).toEqual({ users: 5, optedIn: 2, optedInAdmins: 1, admins: 2 });
  });

  it("prints nothing that names a person", () => {
    const survey = surveyNewUiOptIn([
      { newUi: true, email: "a@example.com", displayName: "A" },
    ]);
    expect(JSON.stringify(survey)).not.toMatch(/example|"A"|email|displayName/);
  });
});
