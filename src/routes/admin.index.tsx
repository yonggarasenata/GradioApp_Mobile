import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDelete, type DeleteTarget } from "@/components/admin/confirm-delete";
import { errorText, StatusBadge } from "@/components/admin/shared";
import { SubjectDialog } from "@/components/admin/subject-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { deleteRow, getOverview, listSubjects, type Subject } from "@/lib/admin-data";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Subjects — Gradio Admin" }, { name: "robots", content: "noindex" }] }),
  component: Overview,
});

const STATS = [
  { key: "subjects", label: "Subjects" },
  { key: "lessons", label: "Lessons" },
  { key: "students", label: "Accounts" },
  { key: "enrollments", label: "Enrollments" },
  { key: "attempts", label: "Quiz attempts" },
] as const;

function Overview() {
  const queryClient = useQueryClient();
  const overview = useQuery({ queryKey: ["admin", "overview"], queryFn: getOverview });
  const subjects = useQuery({ queryKey: ["admin", "subjects"], queryFn: listSubjects });
  const [dialog, setDialog] = useState<{ subject: Subject | null } | null>(null);
  const [removing, setRemoving] = useState<DeleteTarget | null>(null);
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["admin"] });

  const remove = useMutation({
    mutationFn: (target: DeleteTarget) => deleteRow(target.table, target.id),
    onSuccess: () => {
      toast.success("Subject deleted");
      setRemoving(null);
      refresh();
    },
    onError: (e) => toast.error(errorText(e, "The subject could not be deleted.")),
  });

  const list = subjects.data ?? [];

  return (
    <div className="grid gap-8">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Subjects</h1>
          <p className="text-sm text-muted-foreground">Only published content is visible to students.</p>
        </div>
        <Button className="shrink-0" onClick={() => setDialog({ subject: null })}>
          <Plus className="size-4" aria-hidden="true" />
          New subject
        </Button>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {STATS.map((s) => (
          <div key={s.key} className="rounded-xl border bg-card p-4 shadow-card">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{overview.data ? overview.data[s.key] : overview.isError ? "–" : <Skeleton className="h-8 w-12" />}</dd>
          </div>
        ))}
      </dl>

      {subjects.isPending ? (
        <div className="grid gap-3" aria-busy="true">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : subjects.isError ? (
        <div className="grid justify-items-start gap-3 rounded-xl border bg-card p-6 shadow-card">
          <p className="text-sm">The subjects could not be loaded.</p>
          <Button variant="outline" onClick={() => void subjects.refetch()}>
            Try again
          </Button>
        </div>
      ) : list.length === 0 ? (
        <div className="grid justify-items-start gap-3 rounded-xl border border-dashed bg-card p-8">
          <p className="text-sm text-muted-foreground">No subjects yet. Create the first one, then add its modules and lessons.</p>
          <Button onClick={() => setDialog({ subject: null })}>New subject</Button>
        </div>
      ) : (
        <ul className="grid gap-3">
          {list.map((subject) => (
            <li key={subject.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-xl border bg-card p-4 shadow-card sm:grid-cols-[auto_minmax(0,1fr)_auto]">
              {subject.thumbnail_url ? (
                <img src={subject.thumbnail_url} alt="" loading="lazy" className="size-14 shrink-0 rounded-lg object-cover" />
              ) : (
                <div className="size-14 shrink-0 rounded-lg bg-muted" />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Link to="/admin/subjects/$subjectId" params={{ subjectId: subject.id }} className="truncate text-base font-semibold hover:underline">
                    {subject.name}
                  </Link>
                  <StatusBadge status={subject.status} />
                </div>
                <p className="truncate text-sm text-muted-foreground">{subject.description || subject.category}</p>
              </div>
              <div className="col-span-2 flex shrink-0 items-center gap-1 sm:col-span-1">
                <Button asChild variant="outline" size="sm">
                  <Link to="/admin/subjects/$subjectId" params={{ subjectId: subject.id }}>
                    Manage content
                  </Link>
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Edit ${subject.name}`} onClick={() => setDialog({ subject })}>
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${subject.name}`}
                  onClick={() =>
                    setRemoving({ table: "subjects", id: subject.id, label: subject.name, note: "Its levels, modules, lessons, quizzes and examinations are deleted too, along with student progress in it." })
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <SubjectDialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)} subject={dialog?.subject ?? null} nextOrder={list.length} onSaved={refresh} />
      <ConfirmDelete target={removing} pending={remove.isPending} onCancel={() => setRemoving(null)} onConfirm={() => removing && remove.mutate(removing)} />
    </div>
  );
}
