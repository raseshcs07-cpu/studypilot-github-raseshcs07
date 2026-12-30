export interface ProgressAssignment {
  id: string;
  teacher_id: string;
  title: string;
  subject: string;
}

export interface ProgressSubmission {
  id: string;
  assignment_id: string;
  student_id: string;
  grade: number | null;
  feedback: string;
  reviewed_at: string | null;
}

export interface ProgressAttendance {
  student_id: string;
  teacher_id: string;
  status: string;
}

export function summarizeClassroomProgress(
  studentId: string,
  teacherIds: readonly string[],
  assignments: readonly ProgressAssignment[],
  submissions: readonly ProgressSubmission[],
  attendance: readonly ProgressAttendance[],
) {
  const teachers = new Set(teacherIds);
  const ownSubmissions = new Map(
    submissions.filter((s) => s.student_id === studentId).map((s) => [s.assignment_id, s]),
  );
  const subjects = new Map<
    string,
    {
      name: string;
      assigned: number;
      submitted: number;
      marks: number[];
      reviews: {
        title: string;
        grade: number | null;
        feedback: string;
        reviewedAt: string | null;
      }[];
    }
  >();

  for (const assignment of assignments) {
    if (!teachers.has(assignment.teacher_id)) continue;
    const name = assignment.subject.trim() || "General";
    const key = name.toLocaleLowerCase();
    const subject = subjects.get(key) ?? {
      name,
      assigned: 0,
      submitted: 0,
      marks: [],
      reviews: [],
    };
    subject.assigned++;
    const submission = ownSubmissions.get(assignment.id);
    if (submission) {
      subject.submitted++;
      const grade = submission.grade;
      const validGrade = grade !== null && Number.isFinite(grade) && grade >= 0 && grade <= 100;
      if (validGrade) subject.marks.push(grade);
      if (submission.reviewed_at || validGrade || submission.feedback.trim()) {
        subject.reviews.push({
          title: assignment.title,
          grade: validGrade ? grade : null,
          feedback: submission.feedback,
          reviewedAt: submission.reviewed_at,
        });
      }
    }
    subjects.set(key, subject);
  }

  const records = attendance.filter(
    (a) => a.student_id === studentId && teachers.has(a.teacher_id),
  );
  const counts = { present: 0, late: 0, absent: 0, excused: 0 };
  for (const record of records) {
    if (record.status in counts) counts[record.status as keyof typeof counts]++;
  }
  const rows = [...subjects.values()]
    .map(({ marks, ...subject }) => ({
      ...subject,
      graded: marks.length,
      average: marks.length ? marks.reduce((sum, mark) => sum + mark, 0) / marks.length : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const graded = rows.reduce((sum, row) => sum + row.graded, 0);
  const markSum = [...subjects.values()].reduce(
    (sum, row) => sum + row.marks.reduce((a, b) => a + b, 0),
    0,
  );
  return {
    subjects: rows,
    assigned: rows.reduce((sum, row) => sum + row.assigned, 0),
    submitted: rows.reduce((sum, row) => sum + row.submitted, 0),
    average: graded ? markSum / graded : null,
    attendance: counts,
  };
}
