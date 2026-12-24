import * as React from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";
import { deleteLink } from "~/server/actions";

type Props = { slug: string; open: boolean; onClose: () => void };

export function DeleteDialog({ slug, open, onClose }: Props) {
  const [busy, start] = React.useTransition();
  const remove = () =>
    start(async () => {
      const { error } = await deleteLink(slug);
      if (error) toast.error(error);
      else toast("Link deleted");
      onClose();
    });

  return (
    <AlertDialog open={open} onOpenChange={onClose}>
      <AlertDialogContent className="max-w-[22rem] sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this link?</AlertDialogTitle>
          <AlertDialogDescription>
            Everybody who has the link {slug} will see a page that says it does
            not exist. You cannot undo this.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={remove} isLoading={busy}>
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
