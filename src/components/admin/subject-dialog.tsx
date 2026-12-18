import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveSubject, slugify, type Status, type Subject } from "@/lib/admin-data";

import { errorText, Field, StatusSelect } from "./shared";

export function SubjectDialog({ open, onOpenChange, subject, nextOrder, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; subject: Subject | null; nextOrder: number; onSaved: (subject: Subject) => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [thumbnail, setThumbnail] = useState("");
  const [status, setStatus] = useState<Status>("draft");
  const [order, setOrder] = useState("0");

  useEffect(() => {
    if (!open) return;
    setName(subject?.name ?? "");
    setDescription(subject?.description ?? "");
    setCategory(subject?.category ?? "General");
    setThumbnail(subject?.thumbnail_url ?? "");
    setStatus(subject?.status ?? "draft");
    setOrder(String(subject?.sort_order ?? nextOrder));
  }, [open, subject, nextOrder]);

  const save = useMutation({
    mutationFn: () =>
      saveSubject(subject?.id ?? null, {
        name: name.trim(),
        slug: subject?.slug ?? slugify(name),
        description: description.trim(),
        category: category.trim() || "General",
        thumbnail_url: thumbnail.trim() || null,
        status,
        sort_order: Number(order) || 0,
      }),
    onSuccess: (saved) => {
      toast.success(subject ? "Subject saved" : "Subject created with its four levels");
      onSaved(saved);
      onOpenChange(false);
    },
    onError: (e) => toast.error(errorText(e, "The subject could not be saved.")),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{subject ? "Edit subject" : "New subject"}</DialogTitle>
          <DialogDescription>
            {subject ? "Changes appear in the student app as soon as you save." : "Grade 10, Grade 11, Grade 12 and Introduction to University are created for you."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) save.mutate();
          }}
        >
          <Field id="subject-name" label="Name">
            <Input id="subject-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
          </Field>
          <Field id="subject-description" label="Description">
            <Textarea id="subject-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="subject-category" label="Category" hint="Students filter courses by category.">
              <Input id="subject-category" value={category} onChange={(e) => setCategory(e.target.value)} />
            </Field>
            <Field id="subject-order" label="Position in lists">
              <Input id="subject-order" type="number" min={0} value={order} onChange={(e) => setOrder(e.target.value)} />
            </Field>
          </div>
          <Field id="subject-thumbnail" label="Thumbnail image link">
            <Input id="subject-thumbnail" type="url" placeholder="https://" value={thumbnail} onChange={(e) => setThumbnail(e.target.value)} />
          </Field>
          <Field id="subject-status" label="Status" hint="Only published subjects are visible to students.">
            <StatusSelect id="subject-status" value={status} onChange={setStatus} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending || !name.trim()}>
              {save.isPending ? "Saving" : "Save subject"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
