import { useMemo, useState } from "react";
import { StudentProfileCard } from "@/components/student-profile-details";
import {
  summarizeClassroomProgress,
  type ProgressAssignment,
  type ProgressAttendance,
  type ProgressSubmission,
} from "@/lib/classroom-progress";

type Student = { user_id: string; display_name: string | null };
type Link = { teacher_id: string; student_id: string };

export function ClassroomProgressPanel({
  students,
  links,
  assignments,
  submissions,
  attendance,
  teacherView,
  viewerId,
}: {
  students: Student[];
  links: Link[];
  assignments: ProgressAssignment[];
  submissions: ProgressSubmission[];
  attendance: ProgressAttendance[];
  teacherView: boolean;
  viewerId: string;
}) {
  const [selection, setSelection] = useState("");
  const student = students.find((s) => s.user_id === selection) ?? students[0];
  const report = useMemo(() => {
    if (!student) return null;
    const teacherIds = links
      .filter(
        (link) =>
          link.student_id === student.user_id && (!teacherView || link.teacher_id === viewerId),
      )
      .map((link) => link.teacher_id);
    return summarizeClassroomProgress(
      student.user_id,
      teacherIds,
      assignments,
      submissions,
      attendance,
    );
  }, [student, links, assignments, submissions, attendance, teacherView, viewerId]);

  return (
    <section className="space-y-5 border-b border-border pb-7">
      <div>
        <h2 className="text-lg font-semibold text-foreground">
          {teacherView ? "Student progress dashboard" : "My classroom progress"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Attendance, subject marks and teacher feedback.
        </p>
      </div>
      {!student || !report ? (
        <p className="text-sm text-muted-foreground">No assigned students to display yet.</p>
      ) : (
        <>
          {teacherView && (
            <label className="block text-sm">
              Student
              <select
                className="input mt-1"
                value={student.user_id}
                onChange={(e) => setSelection(e.target.value)}
              >
                {students.map((s) => (
                  <option key={s.user_id} value={s.user_id}>
                    {s.display_name || "Student"}
                  </option>
                ))}
              </select>
            </label>
          )}
          <StudentProfileCard
            userId={student.user_id}
            fallbackName={student.display_name || "Student"}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card p-4">
              <p className="text-sm text-muted-foreground">Average mark</p>
              <p className="text-2xl font-semibold">
                {report.average === null ? "—" : report.average.toFixed(1) + "%"}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-sm text-muted-foreground">Assignments submitted</p>
              <p className="text-2xl font-semibold">
                {report.submitted} / {report.assigned}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-sm text-muted-foreground">Attendance records</p>
              <p className="text-sm">
                Present {report.attendance.present} · Late {report.attendance.late}
              </p>
              <p className="text-sm">
                Absent {report.attendance.absent} · Excused {report.attendance.excused}
              </p>
            </div>
          </div>
          <div className="space-y-3">
            <h3 className="font-semibold">Subject analysis</h3>
            {report.subjects.length === 0 && (
              <p className="text-sm text-muted-foreground">No classroom assignments yet.</p>
            )}
            {report.subjects.map((subject) => (
              <article key={subject.name} className="rounded-lg border border-border p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <h4 className="font-medium">{subject.name}</h4>
                  <span className="text-sm text-muted-foreground">
                    {subject.graded} graded · {subject.submitted}/{subject.assigned} submitted
                  </span>
                </div>
                {subject.average !== null && (
                  <div className="mt-2">
                    <div
                      className="h-2 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-label={subject.name + " average mark"}
                      aria-valuenow={subject.average}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: subject.average + "%" }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Average {subject.average.toFixed(1)}%
                    </p>
                  </div>
                )}
                {subject.reviews.length > 0 && (
                  <ul className="mt-3 space-y-2 text-sm">
                    {subject.reviews.map((review, index) => (
                      <li key={review.title + index} className="border-t border-border pt-2">
                        <span className="font-medium">{review.title}</span>
                        {review.grade !== null && <span> · {review.grade}/100</span>}
                        {review.reviewedAt && (
                          <span className="text-muted-foreground">
                            {" "}
                            · {new Date(review.reviewedAt).toLocaleDateString()}
                          </span>
                        )}
                        {review.feedback && (
                          <p className="whitespace-pre-wrap text-muted-foreground">
                            {review.feedback}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
