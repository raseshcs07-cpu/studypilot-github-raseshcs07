import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { classDay, validateClassTime } from "@/lib/class-schedule";
import { todayStr } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/classes")({
  head: () => ({ meta: [{ title: "Classes — StudyPilot" }] }),
  component: ClassesPage,
});

type ClassForm = {
  title: string;
  subject: string;
  instructor: string;
  room: string;
  date: string;
  start: string;
  end: string;
  notes: string;
};

const emptyForm = (): ClassForm => ({
  title: "",
  subject: "",
  instructor: "",
  room: "",
  date: todayStr(),
  start: "09:00",
  end: "10:00",
  notes: "",
});

function ClassesPage() {
  const client = useQueryClient();
  const [form, setForm] = useState<ClassForm | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [period, setPeriod] = useState<"upcoming" | "past" | "all">("upcoming");
  const user = useQuery({
    queryKey: ["class-schedule-user"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) throw new Error("Please sign in.");
      return data.user.id;
    },
  });
  const classes = useQuery({
    queryKey: ["class-schedule"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("class_assignments")
        .select(
          "id,teacher_id,title,subject,instructions,class_date,class_start,class_end,class_room,instructor_name",
        )
        .eq("record_kind", "class")
        .order("class_date")
        .order("class_start");
      if (error) throw error;
      return data ?? [];
    },
  });
  const update = (field: keyof ClassForm, value: string) =>
    setForm((previous) => (previous ? { ...previous, [field]: value } : previous));
  const save = async () => {
    if (!form || !user.data) return;
    if (
      !form.title.trim() ||
      !form.subject.trim() ||
      !form.instructor.trim() ||
      !form.room.trim()
    ) {
      toast.error("Enter the class, subject, teacher and room.");
      return;
    }
    const issue = validateClassTime(form.date, form.start, form.end);
    if (issue) {
      toast.error(issue);
      return;
    }
    setSaving(true);
    try {
      const values = {
        title: form.title.trim(),
        subject: form.subject.trim(),
        instructor_name: form.instructor.trim(),
        class_room: form.room.trim(),
        class_date: form.date,
        class_start: form.start,
        class_end: form.end,
        instructions: form.notes.trim(),
        record_kind: "class",
      };
      const result = editing
        ? await supabase
            .from("class_assignments")
            .update(values)
            .eq("id", editing)
            .select("id")
            .single()
        : await supabase
            .from("class_assignments")
            .insert({ ...values, teacher_id: user.data, published: true })
            .select("id")
            .single();
      if (result.error) throw result.error;
      await client.invalidateQueries({ queryKey: ["class-schedule"] });
      setForm(null);
      setEditing(null);
      toast.success("Class schedule saved");
    } catch {
      toast.error("The class could not be saved.");
    } finally {
      setSaving(false);
    }
  };
  const visible = (classes.data ?? []).filter(
    (item) =>
      period === "all" ||
      (item.class_date !== null &&
        (period === "past" ? item.class_date < todayStr() : item.class_date >= todayStr())),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Classes</h1>
          <p className="text-sm text-muted-foreground">Class dates, times, teachers and rooms.</p>
        </div>
        <button
          className="btn-primary"
          disabled={!user.data}
          onClick={() => {
            setEditing(null);
            setForm(emptyForm());
          }}
        >
          <Plus className="size-4" /> Add class
        </button>
      </div>
      {form && (
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">{editing ? "Edit class" : "Schedule a class"}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["title", "Class name"],
                ["subject", "Subject"],
                ["instructor", "Teacher name"],
                ["room", "Room"],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="block text-sm">
                {label}
                <input
                  className="input mt-1"
                  value={form[field]}
                  maxLength={150}
                  onChange={(e) => update(field, e.target.value)}
                />
              </label>
            ))}
            {(
              [
                ["date", "Class date", "date"],
                ["start", "Start time", "time"],
                ["end", "End time", "time"],
              ] as const
            ).map(([field, label, type]) => (
              <label key={field} className="block text-sm">
                {label}
                <input
                  className="input mt-1"
                  type={type}
                  value={form[field]}
                  onChange={(e) => update(field, e.target.value)}
                />
              </label>
            ))}
          </div>
          <label className="block text-sm">
            Notes
            <textarea
              className="input mt-1 min-h-20"
              value={form.notes}
              maxLength={2000}
              onChange={(e) => update("notes", e.target.value)}
            />
          </label>
          <div className="flex gap-2">
            <button className="btn-primary" disabled={saving} onClick={() => void save()}>
              Save class
            </button>
            <button className="btn-outline" disabled={saving} onClick={() => setForm(null)}>
              Cancel
            </button>
          </div>
        </section>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {(["upcoming", "past", "all"] as const).map((value) => (
          <button
            key={value}
            className={period === value ? "btn-primary capitalize" : "btn-outline capitalize"}
            onClick={() => setPeriod(value)}
          >
            {value}
          </button>
        ))}
      </div>
      {classes.isLoading && <p>Loading classes…</p>}
      {classes.isError && <p className="text-destructive">Classes could not be loaded.</p>}
      {!classes.isLoading && !classes.isError && !visible.length && (
        <div className="card p-6 text-sm text-muted-foreground">
          No {period === "all" ? "" : period + " "}classes yet.
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((item) => (
          <article key={item.id} className="card space-y-2 p-5">
            <h2 className="font-semibold">{item.title}</h2>
            <p className="text-sm text-primary">{item.subject}</p>
            <p className="flex items-center gap-2 text-sm">
              <CalendarDays className="size-4" />
              {item.class_date
                ? classDay(item.class_date) + ", " + item.class_date
                : "Date not set"}
            </p>
            <p className="text-sm">
              {item.class_start?.slice(0, 5)} – {item.class_end?.slice(0, 5)}
            </p>
            <p className="text-sm">Teacher {item.instructor_name || "Not set"}</p>
            <p className="text-sm">Room {item.class_room || "Not set"}</p>
            {item.instructions && (
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                {item.instructions}
              </p>
            )}
            {item.teacher_id === user.data && (
              <button
                className="btn-outline"
                onClick={() => {
                  setEditing(item.id);
                  setForm({
                    title: item.title,
                    subject: item.subject,
                    instructor: item.instructor_name ?? "",
                    room: item.class_room ?? "",
                    date: item.class_date ?? todayStr(),
                    start: item.class_start?.slice(0, 5) ?? "",
                    end: item.class_end?.slice(0, 5) ?? "",
                    notes: item.instructions,
                  });
                }}
              >
                Edit class
              </button>
            )}
          </article>
        ))}
      </div>
      <Link to="/classroom" className="btn-outline">
        Open classroom
      </Link>
    </div>
  );
}
