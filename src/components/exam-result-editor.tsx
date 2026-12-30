import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { validateExamScore } from "@/lib/class-schedule";
import type { Exam } from "@/lib/types";

export function ExamResultEditor({ exam }: { exam: Exam }) {
  const [editing, setEditing] = useState(false);
  const [score, setScore] = useState("");
  const [maximum, setMaximum] = useState("");
  const [saving, setSaving] = useState(false);
  const client = useQueryClient();
  const save = async () => {
    const error = validateExamScore(score, maximum);
    if (error) {
      toast.error(error);
      return;
    }
    setSaving(true);
    try {
      const result = await supabase
        .from("exams")
        .update({
          obtained_marks: Number(score),
          maximum_marks: Number(maximum),
        })
        .eq("id", exam.id)
        .select("id")
        .single();
      if (result.error) throw result.error;
      await client.invalidateQueries({ queryKey: ["exams"] });
      setEditing(false);
      toast.success("Exam result saved");
    } catch {
      toast.error("The exam result could not be saved.");
    } finally {
      setSaving(false);
    }
  };
  if (!editing)
    return (
      <div className="mt-3 space-y-2">
        {exam.obtained_marks != null && exam.maximum_marks != null && (
          <p className="text-sm font-medium">
            Result {exam.obtained_marks} / {exam.maximum_marks}
          </p>
        )}
        <button
          className="btn-outline"
          onClick={() => {
            setScore(exam.obtained_marks?.toString() ?? "");
            setMaximum(exam.maximum_marks?.toString() ?? "");
            setEditing(true);
          }}
        >
          {exam.obtained_marks == null ? "Add previous marks" : "Edit marks"}
        </button>
      </div>
    );
  return (
    <div className="mt-3 space-y-2">
      <label className="block text-sm">
        Marks obtained
        <input
          className="input"
          type="number"
          min="0"
          step="any"
          value={score}
          onChange={(e) => setScore(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Maximum marks
        <input
          className="input"
          type="number"
          min="0.01"
          step="any"
          value={maximum}
          onChange={(e) => setMaximum(e.target.value)}
        />
      </label>
      <div className="flex gap-2">
        <button className="btn-primary" disabled={saving} onClick={() => void save()}>
          Save marks
        </button>
        <button className="btn-outline" disabled={saving} onClick={() => setEditing(false)}>
          Cancel
        </button>
      </div>
    </div>
  );
}
