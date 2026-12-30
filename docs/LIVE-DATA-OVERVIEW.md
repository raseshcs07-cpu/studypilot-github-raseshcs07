# Live database column inventory

Read from the public schema in the signed-in Lovable Cloud SQL editor. The query returned 15 tables and 113 columns. Only schema metadata was queried. No table rows or account details are included here.

| Table | Columns |
| --- | --- |
| assignment_submissions | id uuid, assignment_id uuid, student_id uuid, content text, submitted_at timestamptz, grade numeric, feedback text, reviewed_by uuid, reviewed_at timestamptz |
| attendance_records | id uuid, student_id uuid, teacher_id uuid, attendance_date date, status text, note text, created_at timestamptz |
| chat_messages | id uuid, thread_id uuid, user_id uuid, role text, content text, created_at timestamptz |
| chat_threads | id uuid, user_id uuid, title text, is_pinned boolean, created_at timestamptz, updated_at timestamptz |
| class_assignments | id uuid, teacher_id uuid, title text, instructions text, due_date date, subject text, published boolean, created_at timestamptz |
| class_resources | id uuid, teacher_id uuid, resource_type text, title text, content text, subject text, published boolean, created_at timestamptz |
| exams | id uuid, user_id uuid, subject_id uuid, type text, exam_date date, syllabus_topics text, target_marks numeric, created_at timestamptz |
| profiles | id uuid, user_id uuid, daily_study_hours numeric, preferred_time text, weekly_off_day text, created_at timestamptz, display_name text, account_email text |
| reservable_resources | id uuid, teacher_id uuid, category text, name text, location text, details text, is_available boolean, created_at timestamptz |
| resource_reservations | id uuid, resource_id uuid, student_id uuid, starts_at timestamptz, ends_at timestamptz, note text, status text, reviewed_by uuid, reviewed_at timestamptz, created_at timestamptz |
| study_sessions | id uuid, user_id uuid, subject_id uuid, topic_id uuid, date date, start_time text, end_time text, status text, notes text, created_at timestamptz |
| subjects | id uuid, user_id uuid, name text, color text, difficulty integer, priority integer, basics_level text, created_at timestamptz |
| teacher_students | id uuid, teacher_id uuid, student_id uuid, assigned_by uuid, created_at timestamptz |
| topics | id uuid, subject_id uuid, user_id uuid, title text, is_basic boolean, status text, estimated_hours numeric, created_at timestamptz |
| user_roles | id uuid, user_id uuid, role user-defined, created_at timestamptz |

This is a point-in-time column inventory, not a migration or a complete database definition.
