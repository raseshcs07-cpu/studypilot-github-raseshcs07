# Classroom progress and class schedules

## Student profiles

Settings includes a display name, class or year, short biography and optional photo. Photos are cropped to a 256-pixel square before saving to the profile.

## Classroom progress

The Classroom page summarizes recorded attendance, submitted work, marks and teacher feedback by subject. Teachers can select a student from their existing classroom list. Existing assignment reviews remain the place to enter or update marks and feedback on submitted work.

The summary uses recorded marks out of 100. Personal historical exam results can also be added from Exams by entering the marks obtained and the maximum. Personal exam results are separate from classroom assignment reviews.

## Classes

The Classes page lists scheduled class sessions with their date, weekday, start and end times, subject, teacher name, room and notes. Use Add class to create a session and Edit class to update a session you created. Upcoming, past and all views are available.

A class session records the instructor's name as schedule information. It does not change account roles or teacher–student links. Class sessions are stored as a distinct record kind in the existing class assignments table, while ordinary assignments keep their existing record kind.

## Database migration

The additive migration is `supabase/migrations/20261230090000_student_profiles_and_class_schedule.sql`. Apply it to the connected database before deploying this version. The application expects its new columns to exist. No live migration or deployment is performed by the local checks.

## Checks

Run `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build`. Live multi-account behavior and the migration still need verification in the connected environment.
