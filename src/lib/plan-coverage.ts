export type PlannedSession = {
  date: string;
  start_time: string;
  end_time: string;
  subject_id: string;
  topic_id: string | null;
  notes: string;
};

type Subject = { id: string; name: string; difficulty?: number; priority?: number };
type Topic = { id: string; subject_id: string; title?: string; is_basic: boolean; status: string };
type Exam = { subject_id: string; type: string; exam_date: string };
type Completed = { date: string; start_time: string; end_time: string };
type Missed = { subject_id: string | null; topic_id: string | null };

type CoverageInput = {
  proposed: PlannedSession[];
  subjects: Subject[];
  topics: Topic[];
  exams: Exam[];
  today: string;
  weeklyOffDay: string;
  dailyStudyHours: number;
  preferredTime: string;
  completedSessions?: Completed[];
  missedSessions?: Missed[];
};

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const WINDOWS: Record<string, [number, number]> = {
  morning: [420, 720],
  evening: [1020, 1380],
  night: [1200, 1439],
};

function dayAt(start: string, offset: number): string {
  const date = new Date(start + "T00:00:00.000Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function minutes(time: string): number | null {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(time);
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  return hours < 24 && mins < 60 ? hours * 60 + mins : null;
}

function timeAt(value: number): string {
  return (
    String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0")
  );
}

function revision(row: PlannedSession): boolean {
  return /^revision:/i.test(row.notes);
}

/**
 * Place the AI's suggestions into the available time, filling missing subjects,
 * unfinished topics and exam revisions. Fail before saving if required work cannot fit.
 */
export function fillPlanCoverage(input: CoverageInput): PlannedSession[] {
  if (!validDate(input.today) || !input.subjects.length)
    throw new Error("Add a subject and a valid planning date.");
  const maxMinutes = Math.floor(input.dailyStudyHours * 60);
  if (!Number.isFinite(maxMinutes) || maxMinutes < 30 || maxMinutes > 960) {
    throw new Error("Set at least 30 minutes of daily study time before planning.");
  }
  const [windowStart, windowEnd] =
    WINDOWS[input.preferredTime] ?? ([1020, 1380] as [number, number]);
  const endDate = dayAt(input.today, 13);
  const offDay = input.weeklyOffDay.toLowerCase();
  const dates = Array.from({ length: 14 }, (_, i) => dayAt(input.today, i)).filter(
    (date) => DAYS[new Date(date + "T00:00:00Z").getUTCDay()] !== offDay,
  );
  const subjectById = new Map(input.subjects.map((subject) => [subject.id, subject]));
  const topicById = new Map(input.topics.map((topic) => [topic.id, topic]));
  const scheduled: PlannedSession[] = [];
  const fixed = new Map<string, Array<[number, number]>>();
  const used = new Set<number>();
  const lastTopicEnd = new Map<string, { date: string; minute: number }>();
  const examDays = new Map<string, Set<string>>();
  const exams = input.exams
    .filter(
      (exam) =>
        subjectById.has(exam.subject_id) &&
        validDate(exam.exam_date) &&
        exam.exam_date > input.today &&
        exam.exam_date <= endDate,
    )
    .sort((a, b) => a.exam_date.localeCompare(b.exam_date));

  for (const exam of exams) {
    const date = dayAt(exam.exam_date, -1);
    const subjects = examDays.get(date) ?? new Set<string>();
    subjects.add(exam.subject_id);
    examDays.set(date, subjects);
  }
  for (const session of input.completedSessions ?? []) {
    if (!validDate(session.date) || session.date < input.today || session.date > endDate) continue;
    const start = minutes(session.start_time);
    const end = minutes(session.end_time);
    if (start === null || end === null || end <= start) continue;
    const intervals = fixed.get(session.date) ?? [];
    intervals.push([start, end]);
    fixed.set(session.date, intervals);
  }
  const candidates = input.proposed.flatMap((row, index) => {
    if (
      !row ||
      !validDate(row.date) ||
      !subjectById.has(row.subject_id) ||
      row.date < input.today ||
      row.date > endDate ||
      typeof row.notes !== "string"
    )
      return [];
    const start = minutes(row.start_time);
    const end = minutes(row.end_time);
    if (start === null || end === null || end - start < 30 || end - start > 120) return [];
    const topic = row.topic_id ? topicById.get(row.topic_id) : undefined;
    if (row.topic_id && (!topic || topic.subject_id !== row.subject_id || topic.status === "done"))
      return [];
    return [
      { index, row: { ...row, notes: row.notes.trim().slice(0, 300) }, duration: end - start },
    ];
  });
  if (candidates.length !== input.proposed.length) {
    throw new Error(
      "AI returned a session with an invalid date, time, subject, or topic. Please try again.",
    );
  }

  function minutesOn(date: string): number {
    return (
      (fixed.get(date) ?? []).reduce((sum, [start, end]) => sum + end - start, 0) +
      scheduled
        .filter((row) => row.date === date)
        .reduce(
          (sum, row) => sum + (minutes(row.end_time) ?? 0) - (minutes(row.start_time) ?? 0),
          0,
        )
    );
  }
  function fits(
    row: PlannedSession,
    date: string,
    start: number,
    end: number,
    earliest?: { date: string; minute: number },
  ): boolean {
    if (
      !dates.includes(date) ||
      start < windowStart ||
      end > windowEnd ||
      minutesOn(date) + end - start > maxMinutes
    )
      return false;
    if (earliest && (date < earliest.date || (date === earliest.date && start < earliest.minute)))
      return false;
    const examSubjects = examDays.get(date);
    if (
      examSubjects &&
      (!revision(row) ||
        !examSubjects.has(row.subject_id) ||
        scheduled
          .filter((item) => item.date === date)
          .reduce(
            (sum, item) => sum + (minutes(item.end_time) ?? 0) - (minutes(item.start_time) ?? 0),
            0,
          ) +
          end -
          start >
          60)
    )
      return false;
    const occupied = [
      ...(fixed.get(date) ?? []),
      ...scheduled
        .filter((item) => item.date === date)
        .map((item): [number, number] => [
          minutes(item.start_time) ?? 0,
          minutes(item.end_time) ?? 0,
        ]),
    ];
    return occupied.every(([a, b]) => end <= a || start >= b);
  }
  function place(
    row: PlannedSession,
    targetDates: string[],
    duration: number,
    earliest?: { date: string; minute: number },
  ): boolean {
    const uniqueDates = [...new Set(targetDates)];
    for (const length of [...new Set([duration, Math.min(duration, 60), 30])]) {
      if (length < 30 || length > 120) continue;
      for (const date of uniqueDates) {
        const preferred = minutes(row.start_time);
        const starts = [
          ...new Set([
            ...(preferred === null ? [] : [preferred]),
            ...Array.from(
              { length: Math.ceil((windowEnd - windowStart) / 15) },
              (_, i) => windowStart + i * 15,
            ),
          ]),
        ];
        for (const start of starts) {
          if (!fits(row, date, start, start + length, earliest)) continue;
          scheduled.push({
            ...row,
            date,
            start_time: timeAt(start),
            end_time: timeAt(start + length),
          });
          return true;
        }
      }
    }
    return false;
  }
  function orderedDates(): string[] {
    return [...dates].sort((a, b) => minutesOn(a) - minutesOn(b) || a.localeCompare(b));
  }
  function makeRow(subject: string, topic: string | null, notes: string): PlannedSession {
    return {
      date: input.today,
      start_time: timeAt(windowStart),
      end_time: timeAt(windowStart + 30),
      subject_id: subject,
      topic_id: topic,
      notes: notes.slice(0, 300),
    };
  }
  function recordEnd(subject: string) {
    const row = scheduled[scheduled.length - 1];
    if (row) lastTopicEnd.set(subject, { date: row.date, minute: minutes(row.end_time) ?? 0 });
  }

  for (const exam of exams) {
    const revisionDates = [-1, -2, -3]
      .map((offset) => dayAt(exam.exam_date, offset))
      .filter((date) => dates.includes(date));
    if (
      scheduled.some(
        (row) =>
          row.subject_id === exam.subject_id && revision(row) && revisionDates.includes(row.date),
      )
    )
      continue;
    const candidate = candidates.find(
      ({ index, row }) => !used.has(index) && row.subject_id === exam.subject_id && revision(row),
    );
    const row = makeRow(
      exam.subject_id,
      null,
      "Revision: " + exam.type + " exam on " + exam.exam_date,
    );
    if (!place(row, revisionDates, 30)) {
      throw new Error(
        "There is no free study time before the exam on " +
          exam.exam_date +
          ". Adjust your hours or weekly day off.",
      );
    }
    if (candidate) used.add(candidate.index);
  }

  const subjects = [...input.subjects].sort(
    (a, b) =>
      Number(b.difficulty ?? 3) +
      Number(b.priority ?? 3) -
      (Number(a.difficulty ?? 3) + Number(a.priority ?? 3)),
  );
  for (const subject of subjects) {
    const topics = input.topics
      .filter((topic) => topic.subject_id === subject.id && topic.status !== "done")
      .sort((a, b) => Number(b.is_basic) - Number(a.is_basic));
    for (const topic of topics) {
      const candidate = candidates.find(
        ({ index, row }) => !used.has(index) && row.topic_id === topic.id && !revision(row),
      );
      const row =
        candidate?.row ?? makeRow(subject.id, topic.id, "Study: " + (topic.title ?? subject.name));
      const targets = candidate ? [candidate.row.date, ...orderedDates()] : orderedDates();
      if (!place(row, targets, candidate?.duration ?? 60, lastTopicEnd.get(subject.id))) {
        throw new Error(
          "There is not enough free time to cover " +
            (topic.title ?? subject.name) +
            ". Adjust your study hours or topics.",
        );
      }
      if (candidate) used.add(candidate.index);
      recordEnd(subject.id);
    }
    if (!scheduled.some((row) => row.subject_id === subject.id && !revision(row))) {
      const row = makeRow(subject.id, null, "Review: " + subject.name);
      if (!place(row, orderedDates(), 60))
        throw new Error("There is not enough free time to cover " + subject.name + ".");
      recordEnd(subject.id);
    }
  }

  // Additional AI suggestions can use remaining time without disturbing prerequisites.
  for (const candidate of candidates) {
    if (used.has(candidate.index) || revision(candidate.row)) continue;
    const topic = candidate.row.topic_id ? topicById.get(candidate.row.topic_id) : undefined;
    if (
      topic?.is_basic &&
      input.topics.some(
        (item) => item.subject_id === topic.subject_id && !item.is_basic && item.status !== "done",
      )
    )
      continue;
    place(
      candidate.row,
      [candidate.row.date, ...orderedDates()],
      candidate.duration,
      lastTopicEnd.get(candidate.row.subject_id),
    );
  }
  // Give higher-priority subjects extra review time when the calendar allows it.
  for (const subject of subjects) {
    const weight = Math.max(
      2,
      Math.min(10, Number(subject.difficulty ?? 3) + Number(subject.priority ?? 3)),
    );
    const target = 1 + Math.floor((weight - 2) / 3);
    const upcomingExam = exams.find((exam) => exam.subject_id === subject.id)?.exam_date;
    const available = orderedDates().filter((date) => !upcomingExam || date < upcomingExam);
    let count = scheduled.filter((row) => row.subject_id === subject.id && !revision(row)).length;
    while (count < target) {
      const review = makeRow(subject.id, null, "Review: " + subject.name);
      if (!place(review, available, 60, lastTopicEnd.get(subject.id))) break;
      recordEnd(subject.id);
      count += 1;
    }
  }
  for (const missed of input.missedSessions ?? []) {
    if (!missed.subject_id || !subjectById.has(missed.subject_id)) continue;
    const topic = missed.topic_id ? topicById.get(missed.topic_id) : undefined;
    if (topic?.status === "done") continue;
    if (missed.topic_id && topic && !scheduled.some((row) => row.topic_id === topic.id)) {
      throw new Error(
        "The plan could not include missed work for " + (topic.title ?? "a topic") + ".",
      );
    }
  }
  return scheduled.sort(
    (a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time),
  );
}
