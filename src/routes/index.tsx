import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, ClipboardCheck, Trophy } from "lucide-react";

import { Brand } from "@/components/admin/brand";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Gradio Admin — manage your learning content" },
      { name: "description", content: "Create and publish the subjects, lessons, quizzes and examinations students see in the Gradio app." },
      { property: "og:title", content: "Gradio Admin — manage your learning content" },
      { property: "og:description", content: "Create and publish the subjects, lessons, quizzes and examinations students see in the Gradio app." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const POINTS = [
  { icon: BookOpen, title: "Subjects and lessons", text: "Four levels per subject, each with modules, video lessons and supplementary materials." },
  { icon: ClipboardCheck, title: "Quizzes and examinations", text: "Questions, correct answers, explanations and passing scores, all editable." },
  { icon: Trophy, title: "Points and bonus modules", text: "Set the rewards students earn and the points that unlock bonus modules." },
];

function Index() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto grid max-w-5xl gap-12 px-6 py-10 sm:py-16">
        <Brand />
        <section className="grid gap-5">
          <p className="w-fit rounded-full bg-highlight/30 px-3 py-1 text-xs font-medium text-highlight-foreground">For administrators</p>
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Everything students learn in Gradio is managed here.</h1>
          <p className="max-w-xl text-base text-muted-foreground">
            Add or edit a subject, lesson, video link, quiz or examination and publish it. Students see the change in the app right away.
          </p>
          <div>
            <Button asChild size="lg">
              <Link to="/admin">Open the dashboard</Link>
            </Button>
          </div>
        </section>
        <section className="grid gap-4 sm:grid-cols-3">
          {POINTS.map((p) => (
            <article key={p.title} className="grid gap-2 rounded-xl border bg-card p-5 shadow-card">
              <p.icon className="size-5 text-olive" aria-hidden="true" />
              <h2 className="text-base font-semibold">{p.title}</h2>
              <p className="text-sm text-muted-foreground">{p.text}</p>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
