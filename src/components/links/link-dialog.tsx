"use client";

import * as React from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "~/components/ui/responsive-dialog";
import { Textarea } from "~/components/ui/textarea";
import { type PublicLink } from "~/lib/validation";
import { createLink, editLink } from "~/server/actions";

type Props = {
  link?: PublicLink;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Makes a link with a chosen name, or edits one. */
export function LinkDialog({ link, open, onOpenChange }: Props) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>
            {link ? "Edit link" : "New link"}
          </ResponsiveDialogTitle>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody className="pb-6">
          <Fields link={link} onDone={() => onOpenChange(false)} />
        </ResponsiveDialogBody>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function Fields({ link, onDone }: { link?: PublicLink; onDone: () => void }) {
  const id = React.useId();
  const [error, setError] = React.useState("");
  const [busy, start] = React.useTransition();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const input = {
      url: text("url"),
      slug: text("slug"),
      description: text("description"),
    };
    start(async () => {
      const result = link
        ? await editLink(link.slug, input)
        : await createLink(input);
      setError(result.error ?? "");
      if (result.error) return;
      toast.success(link ? "Link saved" : "Your short link is ready");
      onDone();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="space-y-2">
        <Label htmlFor={`${id}-url`}>Long address</Label>
        <Input
          id={`${id}-url`}
          name="url"
          type="url"
          defaultValue={link?.url}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-slug`}>Short name (optional)</Label>
        <Input
          id={`${id}-slug`}
          name="slug"
          maxLength={30}
          placeholder="summer-sale"
          defaultValue={link?.slug}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-description`}>Note (optional)</Label>
        <Textarea
          id={`${id}-description`}
          name="description"
          maxLength={255}
          className="resize-none"
          defaultValue={link?.description}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button isLoading={busy}>{link ? "Save" : "Make link"}</Button>
    </form>
  );
}
