import { describe, expect, it } from "bun:test";
import { fillPlanCoverage } from "../src/lib/plan-coverage";

describe("study plan coverage", () => {
  it("includes a study session for every subject, not only the first subject", () => {
    const plan = fillPlanCoverage({
      proposed: [],
      subjects: [
        { id: "math", name: "Math" },
        { id: "science", name: "Science" },
      ],
      topics: [],
      exams: [],
      today: "2026-11-23",
      weeklyOffDay: "sunday",
      dailyStudyHours: 2,
      preferredTime: "evening",
    });

    expect(new Set(plan.map((session) => session.subject_id))).toEqual(new Set(["math", "science"]));
  });

  it("places a revision session within three days before each upcoming exam", () => {
    const plan = fillPlanCoverage({
      proposed: [],
      subjects: [{ id: "math", name: "Math" }],
      topics: [],
      exams: [{ subject_id: "math", type: "mid", exam_date: "2026-11-27" }],
      today: "2026-11-23",
      weeklyOffDay: "sunday",
      dailyStudyHours: 2,
      preferredTime: "evening",
    });

    expect(plan.some((session) =>
      session.subject_id === "math" &&
      session.notes.startsWith("Revision:") &&
      session.date >= "2026-11-24" &&
      session.date < "2026-11-27",
    )).toBe(true);
  });
});