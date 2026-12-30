import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  CalendarCheck,
  ClipboardList,
  Library,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ClassroomProgressPanel } from "@/components/classroom-progress-panel";

const OWNER_EMAIL = "agarwalrasesh96@gmail.com";
const today = () => new Date().toISOString().slice(0, 10);

type SchoolRole = "owner" | "school_admin" | "teacher" | "student";
type SchoolProfile = { user_id: string; display_name: string | null; account_email: string | null };
type TeacherStudent = { id: string; teacher_id: string; student_id: string };
type Attendance = {
  student_id: string;
  teacher_id: string;
  attendance_date: string;
  status: string;
  note: string;
};
type Assignment = {
  id: string;
  teacher_id: string;
  title: string;
  instructions: string;
  subject: string;
  due_date: string | null;
};
type Submission = {
  id: string;
  assignment_id: string;
  student_id: string;
  content: string;
  grade: number | null;
  feedback: string;
  reviewed_at: string | null;
};
type Resource = {
  id: string;
  teacher_id: string;
  resource_type: string;
  title: string;
  content: string;
  subject: string;
};
type Reservable = {
  id: string;
  teacher_id: string;
  category: string;
  name: string;
  location: string;
  details: string;
  is_available: boolean;
};
type Booking = {
  id: string;
  resource_id: string;
  student_id: string;
  starts_at: string;
  ends_at: string;
  note: string;
  status: string;
};

function readableName(profile?: SchoolProfile) {
  return profile?.display_name || profile?.account_email?.split("@")[0] || "Student";
}

function ClassroomPage() {
  const queryClient = useQueryClient();
  const [roleTarget, setRoleTarget] = useState("");
  const [roleChoice, setRoleChoice] = useState<SchoolRole>("student");
  const [linkTeacher, setLinkTeacher] = useState("");
  const [linkStudent, setLinkStudent] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(today());
  const [attendanceStatus, setAttendanceStatus] = useState<Record<string, string>>({});
  const [assignmentTitle, setAssignmentTitle] = useState("");
  const [assignmentSubject, setAssignmentSubject] = useState("");
  const [assignmentInstructions, setAssignmentInstructions] = useState("");
  const [assignmentDueDate, setAssignmentDueDate] = useState("");
  const [submissionDrafts, setSubmissionDrafts] = useState<Record<string, string>>({});
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { grade: string; feedback: string }>
  >({});
  const [resourceType, setResourceType] = useState("note");
  const [resourceTitle, setResourceTitle] = useState("");
  const [resourceSubject, setResourceSubject] = useState("");
  const [resourceContent, setResourceContent] = useState("");
  const [bookingCategory, setBookingCategory] = useState("room");
  const [bookingName, setBookingName] = useState("");
  const [bookingLocation, setBookingLocation] = useState("");
  const [bookingDetails, setBookingDetails] = useState("");
  const [bookingResourceId, setBookingResourceId] = useState("");
  const [bookingStart, setBookingStart] = useState("");
  const [bookingEnd, setBookingEnd] = useState("");
  const [bookingNote, setBookingNote] = useState("");

  const userQuery = useQuery({
    queryKey: ["classroom-user"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) throw new Error("Please sign in to open your classroom.");
      return { id: data.user.id, email: data.user.email ?? "" };
    },
  });
  const profileQuery = useQuery({
    queryKey: ["classroom-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id,display_name,account_email")
        .order("account_email");
      if (error) throw error;
      return (data ?? []) as SchoolProfile[];
    },
  });
  const roleQuery = useQuery({
    queryKey: ["classroom-roles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("user_id,role");
      if (error) throw error;
      return data ?? [];
    },
  });
  const linksQuery = useQuery({
    queryKey: ["classroom-links"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_students")
        .select("id,teacher_id,student_id");
      if (error) throw error;
      return (data ?? []) as TeacherStudent[];
    },
  });
  const attendanceQuery = useQuery({
    queryKey: ["classroom-attendance"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_records")
        .select("student_id,teacher_id,attendance_date,status,note")
        .order("attendance_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Attendance[];
    },
  });
  const assignmentQuery = useQuery({
    queryKey: ["classroom-assignments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("class_assignments")
        .select("id,teacher_id,title,instructions,subject,due_date")
        .eq("record_kind", "assignment")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Assignment[];
    },
  });
  const submissionQuery = useQuery({
    queryKey: ["classroom-submissions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assignment_submissions")
        .select("id,assignment_id,student_id,content,grade,feedback,reviewed_at")
        .order("submitted_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Submission[];
    },
  });
  const resourcesQuery = useQuery({
    queryKey: ["classroom-resources"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("class_resources")
        .select("id,teacher_id,resource_type,title,content,subject")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Resource[];
    },
  });
  const inventoryQuery = useQuery({
    queryKey: ["classroom-reservables"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reservable_resources")
        .select("id,teacher_id,category,name,location,details,is_available")
        .order("category")
        .order("name");
      if (error) throw error;
      return (data ?? []) as Reservable[];
    },
  });
  const bookingQuery = useQuery({
    queryKey: ["classroom-bookings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resource_reservations")
        .select("id,resource_id,student_id,starts_at,ends_at,note,status")
        .order("starts_at", { ascending: true })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as Booking[];
    },
  });

  const user = userQuery.data;
  const isOwner = user?.email.toLowerCase() === OWNER_EMAIL;
  const roles = roleQuery.data ?? [];
  const myRole = (roles.find((row) => row.user_id === user?.id)?.role ?? "student") as SchoolRole;
  const isAdmin = isOwner || myRole === "school_admin";
  const isTeacher = myRole === "teacher" || myRole === "owner" || myRole === "school_admin";
  const profiles = profileQuery.data ?? [];
  const accountRoles = new Map(roles.map((row) => [row.user_id, row.role as SchoolRole]));
  const teachers = profiles.filter((profile) => accountRoles.get(profile.user_id) === "teacher");
  const students = profiles.filter((profile) => accountRoles.get(profile.user_id) === "student");
  const links = linksQuery.data ?? [];
  const myStudentIds = links
    .filter((link) => link.teacher_id === user?.id)
    .map((link) => link.student_id);
  const myStudents = profiles.filter((profile) => myStudentIds.includes(profile.user_id));
  const assignments = assignmentQuery.data ?? [];
  const submissions = submissionQuery.data ?? [];
  const resources = resourcesQuery.data ?? [];
  const reservables = inventoryQuery.data ?? [];
  const bookings = bookingQuery.data ?? [];
  const profileById = useMemo(
    () => new Map((profileQuery.data ?? []).map((profile) => [profile.user_id, profile])),
    [profileQuery.data],
  );
  const resourceById = useMemo(
    () => new Map((inventoryQuery.data ?? []).map((resource) => [resource.id, resource])),
    [inventoryQuery.data],
  );

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["classroom-profiles"] }),
      queryClient.invalidateQueries({ queryKey: ["classroom-roles"] }),
      queryClient.invalidateQueries({ queryKey: ["classroom-links"] }),
      queryClient.invalidateQueries({ queryKey: ["classroom-attendance"] }),
      queryClient.invalidateQueries({ queryKey: ["classroom-assignments"] }),
      queryClient.invalidateQueries({ queryKey: ["classroom-submissions"] }),
      queryClient.invalidateQueries({ queryKey: ["classroom-resources"] }),
      queryClient.invalidateQueries({ queryKey: ["classroom-reservables"] }),
      queryClient.invalidateQueries({ queryKey: ["classroom-bookings"] }),
    ]);
  };

  const saveRole = async () => {
    if (!roleTarget) return;
    const { error } = await supabase
      .from("user_roles")
      .upsert({ user_id: roleTarget, role: roleChoice }, { onConflict: "user_id" });
    if (error)
      toast.error("This account role could not be saved. Check that you are allowed to assign it.");
    else {
      toast.success("Account role saved.");
      await refresh();
    }
  };

  const assignTeacher = async () => {
    if (!linkTeacher || !linkStudent || !user) return;
    const { error } = await supabase
      .from("teacher_students")
      .insert({ teacher_id: linkTeacher, student_id: linkStudent, assigned_by: user.id });
    if (error)
      toast.error(
        "The teacher and student could not be linked. Check their roles and existing assignments.",
      );
    else {
      toast.success("Student assigned to teacher.");
      await refresh();
    }
  };

  const saveAttendance = async () => {
    if (!user) return;
    const rows = myStudents.map((student) => ({
      student_id: student.user_id,
      teacher_id: user.id,
      attendance_date: attendanceDate,
      status:
        attendanceStatus[student.user_id] ??
        attendanceQuery.data?.find(
          (row) => row.student_id === student.user_id && row.attendance_date === attendanceDate,
        )?.status ??
        "present",
    }));
    if (!rows.length) {
      toast.error("No students have been assigned to you yet.");
      return;
    }
    const { error } = await supabase
      .from("attendance_records")
      .upsert(rows, { onConflict: "student_id,attendance_date" });
    if (error)
      toast.error("Attendance could not be saved. Please check your classroom assignment.");
    else {
      toast.success("Attendance saved.");
      await refresh();
    }
  };

  const createAssignment = async () => {
    if (!user || !assignmentTitle.trim()) return;
    const { error } = await supabase.from("class_assignments").insert({
      teacher_id: user.id,
      title: assignmentTitle.trim(),
      subject: assignmentSubject.trim(),
      instructions: assignmentInstructions.trim(),
      due_date: assignmentDueDate || null,
    });
    if (error) toast.error("The assignment could not be published.");
    else {
      setAssignmentTitle("");
      setAssignmentSubject("");
      setAssignmentInstructions("");
      setAssignmentDueDate("");
      toast.success("Assignment published to your assigned students.");
      await refresh();
    }
  };

  const submitWork = async (assignment: Assignment) => {
    const content = submissionDrafts[assignment.id]?.trim();
    if (!user || !content) {
      toast.error("Add your work before submitting.");
      return;
    }
    const { error } = await supabase.from("assignment_submissions").upsert(
      {
        assignment_id: assignment.id,
        student_id: user.id,
        content,
      },
      { onConflict: "assignment_id,student_id" },
    );
    if (error) toast.error("Your work could not be submitted.");
    else {
      toast.success("Your work was submitted to the teacher.");
      await refresh();
    }
  };

  const reviewWork = async (submission: Submission) => {
    if (!user) return;
    const draft = reviewDrafts[submission.id] ?? {
      grade: submission.grade?.toString() ?? "",
      feedback: submission.feedback ?? "",
    };
    const grade = draft.grade.trim() ? Number(draft.grade) : null;
    if (grade !== null && (!Number.isFinite(grade) || grade < 0 || grade > 100)) {
      toast.error("Enter a mark from 0 to 100.");
      return;
    }
    const { error } = await supabase
      .from("assignment_submissions")
      .update({
        grade,
        feedback: draft.feedback,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", submission.id);
    if (error) toast.error("This work could not be reviewed.");
    else {
      toast.success("Feedback saved.");
      await refresh();
    }
  };

  const saveResource = async () => {
    if (!user || !resourceTitle.trim()) return;
    const { error } = await supabase.from("class_resources").insert({
      teacher_id: user.id,
      resource_type: resourceType,
      title: resourceTitle.trim(),
      subject: resourceSubject.trim(),
      content: resourceContent.trim(),
    });
    if (error) toast.error("This classroom resource could not be shared.");
    else {
      setResourceTitle("");
      setResourceSubject("");
      setResourceContent("");
      toast.success("Shared with assigned students.");
      await refresh();
    }
  };

  const addReservable = async () => {
    if (!user || !bookingName.trim()) return;
    const { error } = await supabase.from("reservable_resources").insert({
      teacher_id: user.id,
      category: bookingCategory,
      name: bookingName.trim(),
      location: bookingLocation.trim(),
      details: bookingDetails.trim(),
    });
    if (error) toast.error("The resource could not be added for reservation.");
    else {
      setBookingName("");
      setBookingLocation("");
      setBookingDetails("");
      toast.success("Resource is available to assigned students.");
      await refresh();
    }
  };

  const requestBooking = async () => {
    if (!bookingResourceId || !bookingStart || !bookingEnd) {
      toast.error("Choose a resource and a start and end time.");
      return;
    }
    const start = new Date(bookingStart);
    const end = new Date(bookingEnd);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      toast.error("The end time must be after the start time.");
      return;
    }
    const { error } = await supabase.from("resource_reservations").insert({
      resource_id: bookingResourceId,
      student_id: user?.id ?? "",
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      note: bookingNote.trim(),
    });
    if (error) toast.error("The reservation request could not be sent.");
    else {
      setBookingStart("");
      setBookingEnd("");
      setBookingNote("");
      toast.success("Reservation request sent for review.");
      await refresh();
    }
  };

  const reviewBooking = async (booking: Booking, status: "approved" | "declined") => {
    if (!user) return;
    const { error } = await supabase
      .from("resource_reservations")
      .update({ status, reviewed_by: user.id, reviewed_at: new Date().toISOString() })
      .eq("id", booking.id);
    if (error) toast.error("This reservation could not be updated.");
    else {
      toast.success(status === "approved" ? "Reservation approved." : "Reservation declined.");
      await refresh();
    }
  };

  const cancelBooking = async (booking: Booking) => {
    const { error } = await supabase
      .from("resource_reservations")
      .update({ status: "cancelled" })
      .eq("id", booking.id);
    if (error) toast.error("This reservation could not be cancelled.");
    else {
      await refresh();
      toast.success("Reservation cancelled.");
    }
  };

  const progressLoading =
    linksQuery.isLoading ||
    attendanceQuery.isLoading ||
    assignmentQuery.isLoading ||
    submissionQuery.isLoading;
  const progressFailed = Boolean(
    linksQuery.error || attendanceQuery.error || assignmentQuery.error || submissionQuery.error,
  );
  const loading = userQuery.isLoading || roleQuery.isLoading || profileQuery.isLoading;
  const failed = userQuery.error || roleQuery.error || profileQuery.error;
  if (loading)
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        Opening your classroom…
      </div>
    );
  if (failed)
    return (
      <p role="alert" className="text-sm text-destructive">
        Your classroom could not be loaded. Please try again.
      </p>
    );

  return (
    <div className="space-y-8 pb-16">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-primary">
            <Users className="size-4" /> StudyPilot classroom
          </p>
          <h1 className="mt-2 text-2xl font-bold text-foreground">
            {isAdmin ? "School workspace" : isTeacher ? "Teacher workspace" : "Student classroom"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAdmin
              ? "Manage classroom roles and teacher–student access."
              : isTeacher
                ? "Take attendance, review work, and share resources."
                : "See classwork, attendance, shared notes, and reservation requests."}
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm capitalize text-muted-foreground">
          <ShieldCheck className="size-4" /> {isOwner ? "School owner" : myRole.replace("_", " ")}
        </span>
      </header>

      {progressLoading && (
        <p className="text-sm text-muted-foreground">Loading classroom progress…</p>
      )}
      {progressFailed && (
        <p role="alert" className="text-sm text-destructive">
          Classroom progress could not be loaded.
        </p>
      )}
      {user && !progressLoading && !progressFailed && (
        <ClassroomProgressPanel
          students={
            isTeacher
              ? myStudents
              : [{ user_id: user.id, display_name: profileById.get(user.id)?.display_name ?? null }]
          }
          links={links}
          assignments={assignments}
          submissions={submissions}
          attendance={attendanceQuery.data ?? []}
          teacherView={isTeacher}
          viewerId={user.id}
        />
      )}
      {isAdmin && (
        <section className="space-y-4 border-b border-border pb-7">
          <div>
            <h2 className="text-lg font-semibold text-foreground">School access</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Accounts appear after they sign up. Only the school owner can appoint school admins.
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem_auto]">
            <select
              className="input"
              aria-label="Account to assign a role"
              value={roleTarget}
              onChange={(event) => setRoleTarget(event.target.value)}
            >
              <option value="">Choose an account…</option>
              {profiles.map((profile) => (
                <option key={profile.user_id} value={profile.user_id}>
                  {profile.account_email || readableName(profile)}
                </option>
              ))}
            </select>
            <select
              className="input"
              aria-label="Account role"
              value={roleChoice}
              onChange={(event) => setRoleChoice(event.target.value as SchoolRole)}
            >
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
              {isOwner && <option value="school_admin">School admin</option>}
            </select>
            <Button onClick={() => void saveRole()} disabled={!roleTarget}>
              Save role
            </Button>
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <select
              className="input"
              aria-label="Teacher"
              value={linkTeacher}
              onChange={(event) => setLinkTeacher(event.target.value)}
            >
              <option value="">Choose a teacher…</option>
              {teachers.map((profile) => (
                <option key={profile.user_id} value={profile.user_id}>
                  {readableName(profile)} · {profile.account_email}
                </option>
              ))}
            </select>
            <select
              className="input"
              aria-label="Student"
              value={linkStudent}
              onChange={(event) => setLinkStudent(event.target.value)}
            >
              <option value="">Choose a student…</option>
              {students.map((profile) => (
                <option key={profile.user_id} value={profile.user_id}>
                  {readableName(profile)} · {profile.account_email}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              onClick={() => void assignTeacher()}
              disabled={!linkTeacher || !linkStudent}
            >
              <Plus /> Assign student
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {links.map((link) => (
              <div
                key={link.id}
                className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"
              >
                <span>
                  {readableName(profileById.get(link.student_id))} →{" "}
                  {readableName(profileById.get(link.teacher_id))}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    const { error } = await supabase
                      .from("teacher_students")
                      .delete()
                      .eq("id", link.id);
                    if (error) toast.error("This classroom assignment could not be removed.");
                    else await refresh();
                  }}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {isTeacher && (
        <section className="space-y-4 border-b border-border pb-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Attendance</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Record attendance for students assigned by a school admin.
              </p>
            </div>
            <input
              className="input w-auto"
              type="date"
              aria-label="Attendance date"
              value={attendanceDate}
              onChange={(event) => setAttendanceDate(event.target.value)}
            />
          </div>
          {myStudents.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No students are assigned to your account yet.
            </p>
          ) : (
            <div className="space-y-2">
              {myStudents.map((student) => {
                const existing = attendanceQuery.data?.find(
                  (row) =>
                    row.student_id === student.user_id && row.attendance_date === attendanceDate,
                );
                return (
                  <div
                    key={student.user_id}
                    className="grid items-center gap-3 border-b border-border py-2 sm:grid-cols-[1fr_12rem]"
                  >
                    <span className="font-medium text-foreground">{readableName(student)}</span>
                    <select
                      className="input capitalize"
                      aria-label={`Attendance for ${readableName(student)}`}
                      value={attendanceStatus[student.user_id] ?? existing?.status ?? "present"}
                      onChange={(event) =>
                        setAttendanceStatus((previous) => ({
                          ...previous,
                          [student.user_id]: event.target.value,
                        }))
                      }
                    >
                      <option value="present">Present</option>
                      <option value="absent">Absent</option>
                      <option value="late">Late</option>
                      <option value="excused">Excused</option>
                    </select>
                  </div>
                );
              })}
              <Button onClick={() => void saveAttendance()}>
                <CalendarCheck /> Save attendance
              </Button>
            </div>
          )}
        </section>
      )}

      <section className="space-y-4 border-b border-border pb-7">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Assignments</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Teachers publish work; assigned students submit it here for review.
          </p>
        </div>
        {isTeacher && (
          <div className="grid gap-3 rounded-md border border-border p-4 md:grid-cols-2">
            <input
              className="input"
              aria-label="Assignment title"
              placeholder="Assignment title"
              value={assignmentTitle}
              onChange={(event) => setAssignmentTitle(event.target.value)}
            />
            <input
              className="input"
              aria-label="Assignment subject"
              placeholder="Subject"
              value={assignmentSubject}
              onChange={(event) => setAssignmentSubject(event.target.value)}
            />
            <input
              className="input"
              aria-label="Assignment due date"
              type="date"
              value={assignmentDueDate}
              onChange={(event) => setAssignmentDueDate(event.target.value)}
            />
            <textarea
              className="input min-h-20 md:col-span-2"
              aria-label="Assignment instructions"
              placeholder="Instructions"
              value={assignmentInstructions}
              onChange={(event) => setAssignmentInstructions(event.target.value)}
            />
            <Button onClick={() => void createAssignment()} disabled={!assignmentTitle.trim()}>
              <Plus /> Publish assignment
            </Button>
          </div>
        )}
        {assignments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No class assignments yet.</p>
        ) : (
          <div className="space-y-4">
            {assignments.map((assignment) => {
              const ownSubmission = submissions.find(
                (submission) =>
                  submission.assignment_id === assignment.id && submission.student_id === user?.id,
              );
              const assignmentSubmissions = submissions.filter(
                (submission) => submission.assignment_id === assignment.id,
              );
              const canSubmit =
                myRole === "student" &&
                links.some(
                  (link) =>
                    link.student_id === user?.id && link.teacher_id === assignment.teacher_id,
                );
              return (
                <article
                  key={assignment.id}
                  className="space-y-3 rounded-md border border-border p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-foreground">{assignment.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        {assignment.subject || "General"}
                        {assignment.due_date ? ` · Due ${assignment.due_date}` : ""}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {assignmentSubmissions.length} submitted
                    </span>
                  </div>
                  {assignment.instructions && (
                    <p className="whitespace-pre-wrap text-sm text-foreground">
                      {assignment.instructions}
                    </p>
                  )}
                  {canSubmit && (
                    <div className="space-y-2">
                      <textarea
                        className="input min-h-24"
                        aria-label={`Your work for ${assignment.title}`}
                        placeholder={
                          ownSubmission
                            ? "Update your work before it is reviewed"
                            : "Write or paste your work"
                        }
                        value={submissionDrafts[assignment.id] ?? ownSubmission?.content ?? ""}
                        onChange={(event) =>
                          setSubmissionDrafts((previous) => ({
                            ...previous,
                            [assignment.id]: event.target.value,
                          }))
                        }
                        disabled={Boolean(ownSubmission?.reviewed_at)}
                      />
                      {ownSubmission?.reviewed_at && (
                        <p className="text-sm text-success">
                          Reviewed
                          {ownSubmission.grade !== null ? ` · Mark: ${ownSubmission.grade}` : ""}
                          {ownSubmission.feedback ? ` · ${ownSubmission.feedback}` : ""}
                        </p>
                      )}
                      {!ownSubmission?.reviewed_at && (
                        <Button variant="outline" onClick={() => void submitWork(assignment)}>
                          <ClipboardList /> Submit work
                        </Button>
                      )}
                    </div>
                  )}
                  {isTeacher &&
                    assignmentSubmissions.map((submission) => {
                      const draft = reviewDrafts[submission.id] ?? {
                        grade: submission.grade?.toString() ?? "",
                        feedback: submission.feedback ?? "",
                      };
                      return (
                        <div
                          key={submission.id}
                          className="grid gap-2 border-t border-border pt-3 md:grid-cols-[1fr_8rem_1fr_auto]"
                        >
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {readableName(profileById.get(submission.student_id))}
                            </p>
                            <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                              {submission.content}
                            </p>
                          </div>
                          <input
                            className="input"
                            type="number"
                            min="0"
                            max="100"
                            aria-label="Mark out of 100"
                            placeholder="Mark / 100"
                            value={draft.grade}
                            onChange={(event) =>
                              setReviewDrafts((previous) => ({
                                ...previous,
                                [submission.id]: { ...draft, grade: event.target.value },
                              }))
                            }
                          />
                          <input
                            className="input"
                            aria-label="Teacher feedback"
                            placeholder="Feedback"
                            value={draft.feedback}
                            onChange={(event) =>
                              setReviewDrafts((previous) => ({
                                ...previous,
                                [submission.id]: { ...draft, feedback: event.target.value },
                              }))
                            }
                          />
                          <Button variant="outline" onClick={() => void reviewWork(submission)}>
                            {submission.reviewed_at ? "Update review" : "Review"}
                          </Button>
                        </div>
                      );
                    })}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4 border-b border-border pb-7">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <BookOpen className="size-5" /> Shared notes and class resources
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Organize notes, syllabi, topics, and question-and-answer materials.
          </p>
        </div>
        {isTeacher && (
          <div className="grid gap-3 rounded-md border border-border p-4 md:grid-cols-2">
            <input
              className="input"
              aria-label="Resource title"
              placeholder="Title"
              value={resourceTitle}
              onChange={(event) => setResourceTitle(event.target.value)}
            />
            <input
              className="input"
              aria-label="Resource subject"
              placeholder="Subject"
              value={resourceSubject}
              onChange={(event) => setResourceSubject(event.target.value)}
            />
            <select
              className="input"
              aria-label="Resource type"
              value={resourceType}
              onChange={(event) => setResourceType(event.target.value)}
            >
              <option value="note">Note</option>
              <option value="syllabus">Syllabus</option>
              <option value="topic">Topic</option>
              <option value="question">Question</option>
              <option value="answer">Answer</option>
            </select>
            <textarea
              className="input min-h-24 md:col-span-2"
              aria-label="Resource content"
              placeholder="Write the resource"
              value={resourceContent}
              onChange={(event) => setResourceContent(event.target.value)}
            />
            <Button onClick={() => void saveResource()} disabled={!resourceTitle.trim()}>
              <Plus /> Share resource
            </Button>
          </div>
        )}
        {resources.length === 0 ? (
          <p className="text-sm text-muted-foreground">No shared resources yet.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {resources.map((resource) => (
              <article key={resource.id} className="space-y-2 border-b border-border pb-3">
                <p className="text-xs font-semibold uppercase text-primary">
                  {resource.resource_type}
                  {resource.subject ? ` · ${resource.subject}` : ""}
                </p>
                <h3 className="font-semibold text-foreground">{resource.title}</h3>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {resource.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4 border-b border-border pb-7">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Library className="size-5" /> Reservations
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Request rooms, classroom equipment, library books, and study slots.
          </p>
        </div>
        {isTeacher && (
          <div className="grid gap-3 rounded-md border border-border p-4 md:grid-cols-2">
            <select
              className="input"
              aria-label="Reservation category"
              value={bookingCategory}
              onChange={(event) => setBookingCategory(event.target.value)}
            >
              <option value="room">Study room</option>
              <option value="equipment">Classroom equipment</option>
              <option value="library_book">Library book</option>
              <option value="study_slot">Study slot</option>
            </select>
            <input
              className="input"
              aria-label="Reservable item name"
              placeholder="Name of room, item, book, or study slot"
              value={bookingName}
              onChange={(event) => setBookingName(event.target.value)}
            />
            <input
              className="input"
              aria-label="Resource location"
              placeholder="Location"
              value={bookingLocation}
              onChange={(event) => setBookingLocation(event.target.value)}
            />
            <input
              className="input"
              aria-label="Resource details"
              placeholder="Details or availability"
              value={bookingDetails}
              onChange={(event) => setBookingDetails(event.target.value)}
            />
            <Button onClick={() => void addReservable()} disabled={!bookingName.trim()}>
              <Plus /> Add reservable resource
            </Button>
          </div>
        )}
        {myRole === "student" && (
          <div className="grid gap-3 rounded-md border border-border p-4 md:grid-cols-2">
            <select
              className="input md:col-span-2"
              aria-label="Resource to reserve"
              value={bookingResourceId}
              onChange={(event) => setBookingResourceId(event.target.value)}
            >
              <option value="">Choose a room, item, book, or study slot…</option>
              {reservables
                .filter((resource) => resource.is_available)
                .map((resource) => (
                  <option key={resource.id} value={resource.id}>
                    {resource.name} · {resource.category.replace("_", " ")}
                    {resource.location ? ` · ${resource.location}` : ""}
                  </option>
                ))}
            </select>
            <input
              className="input"
              aria-label="Reservation start time"
              type="datetime-local"
              value={bookingStart}
              onChange={(event) => setBookingStart(event.target.value)}
            />
            <input
              className="input"
              aria-label="Reservation end time"
              type="datetime-local"
              value={bookingEnd}
              onChange={(event) => setBookingEnd(event.target.value)}
            />
            <input
              className="input md:col-span-2"
              aria-label="Reservation note"
              placeholder="Note for the teacher (optional)"
              value={bookingNote}
              onChange={(event) => setBookingNote(event.target.value)}
            />
            <Button
              onClick={() => void requestBooking()}
              disabled={!bookingResourceId || !bookingStart || !bookingEnd}
            >
              <CalendarCheck /> Request reservation
            </Button>
          </div>
        )}
        {reservables.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No reservable resources have been added yet.
          </p>
        )}
        {bookings.length === 0 ? (
          <p className="text-sm text-muted-foreground">No reservation requests yet.</p>
        ) : (
          <div className="space-y-2">
            {bookings.map((booking) => {
              const resource = resourceById.get(booking.resource_id);
              const canReview = isAdmin || resource?.teacher_id === user?.id;
              return (
                <article
                  key={booking.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3"
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {resource?.name ?? "Reserved resource"}{" "}
                      <span className="font-normal text-muted-foreground">
                        · {resource?.category?.replace("_", " ")}
                      </span>
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(booking.starts_at).toLocaleString()} –{" "}
                      {new Date(booking.ends_at).toLocaleString()}
                    </p>
                    <p className="text-xs capitalize text-muted-foreground">
                      {readableName(profileById.get(booking.student_id))} · {booking.status}
                    </p>
                    {booking.note && (
                      <p className="text-sm text-muted-foreground">{booking.note}</p>
                    )}
                  </div>
                  {canReview && booking.status === "requested" ? (
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => void reviewBooking(booking, "approved")}>
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void reviewBooking(booking, "declined")}
                      >
                        Decline
                      </Button>
                    </div>
                  ) : booking.student_id === user?.id && booking.status === "requested" ? (
                    <Button size="sm" variant="ghost" onClick={() => void cancelBooking(booking)}>
                      Cancel
                    </Button>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {!isTeacher && !isAdmin && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">My attendance</h2>
          {(attendanceQuery.data ?? [])
            .filter((entry) => entry.student_id === user?.id)
            .map((entry, index) => (
              <div
                key={`${entry.attendance_date}-${index}`}
                className="flex items-center justify-between border-b border-border py-2 text-sm"
              >
                <span>{entry.attendance_date}</span>
                <span className="capitalize text-muted-foreground">{entry.status}</span>
              </div>
            ))}
          {(attendanceQuery.data ?? []).filter((entry) => entry.student_id === user?.id).length ===
            0 && (
            <p className="text-sm text-muted-foreground">
              Your teacher has not recorded attendance yet.
            </p>
          )}
        </section>
      )}
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/classroom")({
  head: () => ({
    meta: [
      { title: "Classroom — StudyPilot" },
      {
        name: "description",
        content:
          "Manage attendance, class assignments, study resources, and classroom reservations.",
      },
      { property: "og:title", content: "Classroom — StudyPilot" },
      {
        property: "og:description",
        content: "Attendance, assignment review, shared notes, and classroom reservations.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClassroomPage,
});
