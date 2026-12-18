import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveModule, type Module, type Status } from "@/lib/admin-data";

import { errorText, Field, StatusSelect } from "./shared";

export type ModuleTarget = { subjectId: string; levelId: string | null; nextOrder: number; module: Module | null };

export function ModuleDialog({ target, onClose, onSaved }: { target: ModuleTarget | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<Status>("draft");
  const [points, setPoints] = useState("100");
  const bonus = target ? target.levelId === null : false;

  useEffect(() => {
    if (!target) return;
    setTitle(target.module?.title ?? "");
    setDescription(target.module?.description ?? "");
    setStatus(target.module?.status ?? "draft");
    setPoints(String(target.module?.required_points ?? 100));
  }, [target]);

  const save = useMutation({
    mutationFn: async () => {
      if (!target) return;
      await saveModule(target.module?.id ?? null, {
        subject_id: target.subjectId,
        level_id: target.levelId,
        is_bonus: target.levelId === null,
        required_points: target.levelId === null ? Math.max(0, Number(points) || 0) : 0,
        title: title.trim(),
        description: description.trim(),
        status,
        sort_order: target.module?.sort_order ?? target.nextOrder,
      });
    },
    onSuccess: () => {
      toast.success("Module saved");
      onSaved();
      onClose();
    },
    onError: (e) => toast.error(errorText(e, "The module could not be saved.")),
  });

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{target?.module ? "Edit module" : bonus ? "New bonus module" : "New module"}</DialogTitle>
          <DialogDescription>
            {bonus ? "Bonus modules stay locked until a student has the required points in this subject." : "A module groups the video lessons of one topic."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) save.mutate();
          }}
        >
          <Field id="module-title" label="Title">
            <Input id="module-title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} />
          </Field>
          <Field id="module-description" label="Description">
            <Textarea id="module-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </Field>
          {bonus ? (
            <Field id="module-points" label="Points required to unlock">
              <Input id="module-points" type="number" min={0} value={points} onChange={(e) => setPoints(e.target.value)} />
            </Field>
          ) : null}
          <Field id="module-status" label="Status" hint="Only published modules are visible to students.">
            <StatusSelect id="module-status" value={status} onChange={setStatus} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending || !title.trim()}>
              {save.isPending ? "Saving" : "Save module"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
