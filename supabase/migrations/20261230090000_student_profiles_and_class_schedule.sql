-- Optional student profile details. Existing profiles remain valid.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS student_class text,
  ADD COLUMN IF NOT EXISTS student_bio text,
  ADD COLUMN IF NOT EXISTS student_photo text;

-- A scheduled class is a separate kind of class record. Existing assignments
-- retain their original meaning and remain visible in the classroom.
ALTER TABLE public.class_assignments
  ADD COLUMN IF NOT EXISTS record_kind text NOT NULL DEFAULT 'assignment',
  ADD COLUMN IF NOT EXISTS class_date date,
  ADD COLUMN IF NOT EXISTS class_start time,
  ADD COLUMN IF NOT EXISTS class_end time,
  ADD COLUMN IF NOT EXISTS class_room text,
  ADD COLUMN IF NOT EXISTS instructor_name text;

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS obtained_marks numeric,
  ADD COLUMN IF NOT EXISTS maximum_marks numeric;
