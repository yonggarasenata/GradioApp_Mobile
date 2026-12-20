# Gradepath Learning Compass

I want to create a mobile learning application called Gradio, designed for high school students in Grades 10–12 who are preparing for university. The entire application must use English for all UI elements, including navigation, buttons, labels, descriptions, notifications, and forms. The design should be minimalist, modern, clean, and professional, using a combination of military green, olive green, and warm yellow. I want it to feel like a premium educational platform, with balanced spacing, rounded cards, subtle shadows, clean typography, and simple visual elements. Prioritize mobile devices while ensuring the application is also responsive on desktop.

When users open Gradio, they should see a login page with an option to register. During registration, ask for their full name, email, password, current grade (Grade 10, Grade 11, or Grade 12), and three preferred subjects. After registration, automatically create their profile, save their preferences, enroll them in the selected subjects, and redirect them to the Home page.

The Home page should be a personalized dashboard displaying a welcome message, total learning time, accumulated points, enrolled subjects, completed lessons, and overall learning progress. Include an area chart showing daily learning duration with filters for 7 days, 30 days, and all time. Display enrolled subjects in individual cards containing the subject name, description, thumbnail, current level, completion percentage, subject points, and a Continue Learning button. Users should also be able to discover and enroll in additional subjects.

Each subject must have four learning levels: Grade 10, Grade 11, Grade 12, and Introduction to University. Each level contains multiple modules, and each module contains video lessons covering specific topics. For example, Mathematics may include Linear Algebra, Trigonometry, Functions, and Quadratic Equations. Every lesson should have a video, title, description, thumbnail, estimated duration, and supplementary materials. When users open a lesson, display the video player, learning objectives, and a related quiz below it. Quizzes should support multiple-choice and true/false questions, display results, provide answer explanations, and save the user's attempts and progress.

After completing all required lessons and quizzes within a grade level, students must take a final examination to unlock the next level. Passing scores and examination requirements should be configurable. Students who fail must remain at their current level and be allowed to retake the examination. The application must prevent students from bypassing these progression requirements.

Implement a gamification system where students earn points from completing quizzes, passing examinations, and other eligible activities. Points must be tracked separately for each subject. Each subject should have its own leaderboard, ranking students based only on their points in that subject. The Progress page should display overall learning statistics, total points, learning hours, completed activities, and individual subject progress cards containing completion percentages, current levels, accumulated points, and leaderboard rankings.

Each subject should also have additional bonus modules that remain locked until students accumulate the required points in that subject. Display the required points on locked modules and automatically unlock them when the requirements are met. Point rewards and unlock requirements must be configurable.

Create a Courses page where users can search, filter, explore, and enroll in additional subjects. Subject cards should display descriptions, thumbnails, available learning levels, and enrollment status. Newly enrolled subjects must follow the same learning, quiz, examination, point, and progress system as the user's existing subjects.

The Profile page should be simple and include personal information, current grade, enrolled subjects, edit name, change password, dark/light theme toggle, notification preferences, and logout.

I also need a complete Admin Dashboard where administrators can manage all educational content, including subjects, descriptions, grade levels, modules, lessons, video URLs, thumbnails, supplementary materials, quizzes, questions, answer options, correct answers, explanations, examinations, passing scores, point rewards, and bonus module requirements. Administrators must be able to create, edit, delete, organize, and publish content without modifying the application's source code. Include draft, published, and archived statuses, with only published content visible to students.

Most importantly, all educational content must be fully dynamic and controlled through the database. When I add or edit a subject, lesson, video link, description, quiz, examination, or bonus module through the Admin Dashboard, the changes must automatically appear in the student application without requiring source-code modifications or a new application release. User accounts, enrollments, learning history, quiz attempts, examination results, points, and progress must also be stored independently for each student.

Make sure Gradio is a complete, functional, and polished learning platform with an intuitive interface, engaging gamification, meaningful learning analytics, and a practical content management experience.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://gradepath-learning-compass.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/916d2694-bbdc-4cba-abff-c96dfce28ca9).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
