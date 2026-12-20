# Gradio data flow: review and diagrams

## What you will get

Once you approve, I will save these to your Files, ready to open, download or paste into a diagram tool:

1. A written review document (the text below, expanded with one table per flow).
2. Five diagrams:
   - System overview: who talks to what
   - Registration and sign-in
   - Content publishing: Admin Dashboard to student app
   - Learning loop: lesson, quiz, points, final examination, level unlock
   - Data model: the tables and how they relate

Nothing in the app or the database changes.

## Review of the data flow

This is read from the project's code and its database setup file.

### 1. The three parts

```text
 Student app (Android)                Admin Dashboard (website)
        |                                      |
        |  sign-in, reads, actions             |  sign-in, reads, create/edit/delete
        v                                      v
 +-----------------------------------------------------------+
 |                         Supabase                          |
 |  Sign-in service  ->  Access rules  ->  Tables            |
 |                       Rule functions (grading, points,    |
 |                       unlocks, leaderboard)               |
 +-----------------------------------------------------------+
```

Both apps talk straight to Supabase. There is no server of our own in between; the rules live inside the database, so neither app can skip them.

### 2. Registration and sign-in

```text
Register form (name, email, password, grade, 3 subjects)
   -> Supabase sign-in service creates the account
   -> database trigger runs automatically:
        - creates the profile (name, grade)
        - gives the "student" role
        - enrolls up to 3 published subjects, starting level = grade - 9
        - yonggara.uni@gmail.com also gets the "admin" role once confirmed
   -> app receives a session, stores it on the phone
   -> Home loads
```

### 3. Content publishing (admin to student)

```text
Admin saves a subject / module / lesson / quiz / exam / question
   -> access rule checks the "admin" role
   -> row written to the content tables
        (a new subject automatically gets 4 levels, each with a draft exam)
        (correct answers and explanations go to a separate admin-only table)
   -> student app asks for content next time a screen loads
   -> access rules return only rows that are published,
      inside a published subject and level
```

Draft and archived content never leaves the database for a student. No app update is needed.

### 4. What the student app reads

```text
Home / Progress : subjects, enrollments, progress summary, ranks,
                  daily study time, completed lessons, recent points
Courses         : published subjects + own enrollments
Subject         : levels, modules, lessons, exams, passed quizzes, top 10 leaderboard
Lesson          : lesson, its quiz and questions (without answers), past attempts
Exam            : exam, questions (only when eligible), past attempts
```

Lessons are only returned for levels the student has reached, or for bonus modules whose point requirement is met. Exam questions are only returned once every required lesson and quiz of that level is done.

### 5. The learning loop (student actions)

Students cannot write to their own progress tables. Every action goes through a rule function:

```text
Enroll             -> adds enrollment at level = grade - 9
Complete lesson    -> checks lesson is published and unlocked
                      -> records completion once -> awards lesson points once
Submit quiz        -> checks unlocked -> grades against the answer key
                      -> saves the attempt (score, answers)
                      -> if passed: marks lesson done, awards quiz points (first pass only)
                      -> returns score, correct answers, explanations
Submit exam        -> checks eligibility (required lessons and quizzes)
                      -> grades -> saves the attempt
                      -> if passed: moves to next level (max 4), awards exam points (first pass only)
                      -> if failed: level stays, retake allowed
Study timer        -> adds seconds to today's study time (capped)
```

Every point award writes a history row and adds to that subject's point total. That total drives the subject leaderboard, the rank on Progress, and bonus module unlocking.

### 6. Who can see what

```text
Signed out   : published subjects only (for the register form)
Student      : published content they have unlocked; only their own
               profile, enrollments, attempts, points and study time
Admin        : all content in every status, answer keys, and read access
               to student enrollments and attempts
Leaderboard  : names and points per subject only, through a rule function
```

## Technical details

- Clients: `expo/lib/data.ts` and `expo/lib/auth.tsx` (student), `src/lib/admin-data.ts` and `src/hooks/use-admin.ts` (admin); both use the Supabase browser client.
- Content tables: `subjects`, `levels`, `modules`, `lessons`, `quizzes`, `exams`, `questions`, `question_keys` (admin-only).
- Student tables: `profiles`, `user_roles`, `enrollments`, `lesson_progress`, `quiz_attempts`, `exam_attempts`, `point_events`, `study_sessions`.
- Triggers: `on_auth_user_created` (`handle_new_user`), `on_auth_user_confirmed`, `subjects_create_levels`.
- Rule functions: `enroll_subject`, `complete_lesson`, `submit_quiz`, `submit_exam`, `log_study_time`, `my_progress`, `my_ranks`, `subject_leaderboard`, `has_role`; helpers `module_visible`, `can_access_module`, `exam_eligible`, `award_points`, `mark_lesson_done`.
- Diagram files will be Mermaid (`.mmd`): one flowchart, three sequence diagrams and one entity-relationship diagram. Before drawing the data model I will read the table definitions for exact columns and check the live database still matches the setup file.
