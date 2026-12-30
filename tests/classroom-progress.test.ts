import assert from "node:assert/strict";
import test from "node:test";
import { summarizeClassroomProgress } from "../src/lib/classroom-progress.ts";
import { validateClassTime, validateExamScore } from "../src/lib/class-schedule.ts";

test("summarizes only the selected student and classroom subjects", () => {
  const report = summarizeClassroomProgress(
    "student",
    ["teacher"],
    [
      { id: "a", teacher_id: "teacher", title: "Quiz", subject: "Math" },
      { id: "b", teacher_id: "teacher", title: "Homework", subject: "math" },
      { id: "c", teacher_id: "other", title: "Other", subject: "Physics" },
    ],
    [
      {
        id: "1",
        assignment_id: "a",
        student_id: "student",
        grade: 80,
        feedback: "Good work",
        reviewed_at: "2026-01-01",
      },
      {
        id: "2",
        assignment_id: "b",
        student_id: "student",
        grade: 100,
        feedback: "",
        reviewed_at: null,
      },
      {
        id: "3",
        assignment_id: "a",
        student_id: "other",
        grade: 10,
        feedback: "",
        reviewed_at: null,
      },
    ],
    [
      { student_id: "student", teacher_id: "teacher", status: "present" },
      { student_id: "student", teacher_id: "other", status: "absent" },
    ],
  );
  assert.equal(report.subjects.length, 1);
  assert.equal(report.average, 90);
  assert.equal(report.assigned, 2);
  assert.equal(report.submitted, 2);
  assert.equal(report.attendance.present, 1);
  assert.equal(report.attendance.absent, 0);
  assert.equal(report.subjects[0]?.reviews[0]?.feedback, "Good work");
});

test("handles missing and invalid marks without inventing averages", () => {
  const report = summarizeClassroomProgress(
    "s",
    ["t"],
    [{ id: "a", teacher_id: "t", title: "Quiz", subject: "" }],
    [{ id: "x", assignment_id: "a", student_id: "s", grade: 101, feedback: "", reviewed_at: null }],
    [],
  );
  assert.equal(report.average, null);
  assert.equal(report.subjects[0]?.name, "General");
});

test("validates class dates and time ranges", () => {
  assert.equal(validateClassTime("2026-12-30", "09:00", "10:00"), null);
  assert.ok(validateClassTime("2026-02-31", "09:00", "10:00"));
  assert.ok(validateClassTime("2026-12-30", "10:00", "09:00"));
  assert.ok(validateClassTime("2026-12-30", "09:00", "25:00"));
});

test("validates historical exam results", () => {
  assert.equal(validateExamScore("42", "50"), null);
  assert.equal(validateExamScore("0", "100"), null);
  assert.ok(validateExamScore("", "100"));
  assert.ok(validateExamScore("101", "100"));
  assert.ok(validateExamScore("0", "0"));
});
