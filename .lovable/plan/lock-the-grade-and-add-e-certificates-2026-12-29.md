# Lock the grade and add E-Certificates

## Sign-up problem from last week

No work needed. Registrations were being refused because too many confirmation emails had been sent in one hour. I checked your Supabase project just now and email confirmation is switched off, so no email is sent at registration and that limit no longer applies.

## 1. Grade can no longer be changed

- Profile page: the grade selector is removed. "Current grade" stays visible as plain text (for example "Grade 10").
- The grade chosen at registration becomes permanent. The database itself will refuse a grade change, so it cannot be changed by any other route either.
- Moving up still works exactly as today: inside each subject, the student passes the final examination of a level to unlock the next one.

## 2. E-Certificate for each completed grade of a subject

- A level counts as completed when its final examination is passed (which already requires the lessons and quizzes).
- Where the button appears:
  - Subject page: on a completed level, a "Get E-Certificate" button next to the "Passed" note.
  - Progress page: each subject card lists the certificates already earned, each with its own button.
- Pressing it creates a PDF and opens the phone's save/share sheet, so the student can save it to Downloads or Drive, or send it.
- The certificate (landscape, in Gradio's green and yellow with the logo) shows:
  - "Certificate of Completion"
  - the student's full name
  - the subject and level, for example "Mathematics - Grade 10"
  - the date the examination was passed and the score
  - a certificate number
- The name, subject, level and date come from the database record of the passed examination, not from the phone, so a certificate cannot be produced for a level that was not completed.

## Steps

1. Database: block grade changes on profiles; add a function that returns the signed-in student's earned certificates (subject, level, date passed, best score, certificate number).
2. Phone app: remove the grade selector from Profile.
3. Phone app: add the certificate design and the PDF creation, with the buttons on the Subject and Progress pages.
4. Tests for the rules "certificate only after a passed examination" and "grade cannot change"; check the screens and the PDF in the preview.
5. Save both rules to the project memory.

## Things to know

- Creating a PDF needs two new parts in the phone app, so the app must be installed again (Install button, same as before) to get the certificate button working. Until then an older copy shows a note asking to update.
- Students who registered with the wrong grade can no longer correct it themselves. If you want, I can add a grade field for administrators in the Admin Dashboard later.
- The name on the certificate is the name in the profile at the moment of download; students can still edit their name.

## Technical details

- Migration: `BEFORE UPDATE` trigger on `public.profiles` raising when `NEW.grade IS DISTINCT FROM OLD.grade` unless `has_role(auth.uid(),'admin')` or the caller is the service role; security-definer RPC `my_certificates()` joining `exam_attempts` (passed) -> `exams` -> `levels` -> `subjects` and `profiles`, one row per level with `min(created_at)` of passed attempts and `max(score)`; certificate number derived from the first passing attempt id.
- `expo/app/(tabs)/profile.tsx`: replace the grade segmented control with a read-only row; drop `grade` from the `save` patch type in `expo/lib/auth.tsx`.
- New `expo/lib/certificate.ts` (pure HTML builder + test) and `expo/components/CertificateButton.tsx`; `expo-print` (`printToFileAsync`, landscape A4) + `expo-sharing`, loaded behind the same optional-native-module check used by the video player; on web Quick view it opens the browser print dialog.
- `expo/lib/data.ts`: fetch `my_certificates` with the overview; used by `expo/app/subject/[id].tsx` and `expo/app/(tabs)/progress.tsx`.
