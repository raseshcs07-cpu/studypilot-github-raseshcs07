import test from "node:test";
import assert from "node:assert/strict";
import { fillPlanCoverage } from "../src/lib/plan-coverage.ts";

const base = {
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
};

test("covers every subject and revises before an exam", () => {
  const plan = fillPlanCoverage({
    ...base,
    exams: [{ subject_id: "math", type: "mid", exam_date: "2026-11-27" }],
  });
  assert.deepEqual(new Set(plan.map((row) => row.subject_id)), new Set(["math", "science"]));
  assert.ok(
    plan.some(
      (row) =>
        row.subject_id === "math" && row.notes.startsWith("Revision:") && row.date === "2026-11-26",
    ),
  );
  assert.ok(plan.every((row) => row.date >= base.today && row.date <= "2026-12-06"));
});

test("includes unfinished basics before advanced work and avoids completed time", () => {
  const plan = fillPlanCoverage({
    ...base,
    topics: [
      {
        id: "advanced",
        subject_id: "math",
        title: "Calculus",
        is_basic: false,
        status: "not_started",
      },
      { id: "basic", subject_id: "math", title: "Algebra", is_basic: true, status: "in_progress" },
    ],
    completedSessions: [{ date: "2026-11-23", start_time: "17:00:00", end_time: "18:00:00" }],
    missedSessions: [{ subject_id: "math", topic_id: "basic" }],
  });
  const basic = plan.find((row) => row.topic_id === "basic");
  const advanced = plan.find((row) => row.topic_id === "advanced");
  assert.ok(basic && advanced);
  assert.ok(basic.date + basic.end_time <= advanced.date + advanced.start_time);
  assert.ok(plan.every((row) => row.date !== "2026-11-23" || row.start_time >= "18:00"));
});

test("keeps the day before an exam light and respects the weekly day off", () => {
  const plan = fillPlanCoverage({
    ...base,
    exams: [{ subject_id: "math", type: "end", exam_date: "2026-11-27" }],
  });
  const before = plan.filter((row) => row.date === "2026-11-26");
  assert.ok(
    before.length &&
      before.every((row) => row.notes.startsWith("Revision:") && row.topic_id === null),
  );
  assert.ok(plan.every((row) => new Date(row.date + "T00:00:00Z").getUTCDay() !== 0));
  assert.ok(before.every((row) => row.start_time >= "17:00" && row.end_time <= "23:00"));
});

test("rejects a plan when required work cannot fit", () => {
  assert.throws(() => fillPlanCoverage({ ...base, dailyStudyHours: 0 }), /daily study time/);
  const topics = Array.from({ length: 100 }, (_, index) => ({
    id: String(index),
    subject_id: "math",
    is_basic: true,
    status: "not_started",
  }));
  assert.throws(
    () => fillPlanCoverage({ ...base, dailyStudyHours: 0.5, topics }),
    /not enough free time/,
  );
});

test("rejects invalid AI suggestions before saving", () => {
  assert.throws(
    () =>
      fillPlanCoverage({
        ...base,
        proposed: [
          {
            date: "2026-11-23",
            start_time: "17:00",
            end_time: "18:00",
            subject_id: "unknown",
            topic_id: null,
            notes: "Study",
          },
        ],
      }),
    /invalid date, time, subject, or topic/,
  );
});

test("allocates extra review time to higher-priority subjects when space allows", () => {
  const plan = fillPlanCoverage({
    ...base,
    subjects: [
      { id: "math", name: "Math", difficulty: 5, priority: 5 },
      { id: "science", name: "Science", difficulty: 1, priority: 1 },
    ],
  });
  const math = plan.filter((row) => row.subject_id === "math");
  const science = plan.filter((row) => row.subject_id === "science");
  assert.ok(math.length > science.length);
});
