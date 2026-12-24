"use client";

import * as React from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import { Icons, iconVariants } from "~/components/ui/icons";
import { Input } from "~/components/ui/input";
import { createLink } from "~/server/actions";

import { LinkDialog } from "./link-dialog";

export function LinkForm({ signedIn }: { signedIn: boolean }) {
  const [url, setUrl] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, start] = React.useTransition();
  const [open, setOpen] = React.useState(false);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    start(async () => {
      const result = await createLink({ url });
      setError(result.error ?? "");
      if (result.error) return;
      setUrl("");
      toast.success("Your short link is ready");
    });
  };

  return (
    <>
      <form onSubmit={submit} noValidate>
        <div className="flex gap-2">
          <Input
            type="url"
            aria-label="Long address"
            aria-invalid={Boolean(error)}
            aria-describedby="link-error"
            placeholder="https://example.com/a/long/address"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <Button size="icon" className="shrink-0" isLoading={busy}>
            <Icons.Scissors className={iconVariants({ size: "lg" })} />
            <span className="sr-only">Make short link</span>
          </Button>
          {signedIn && (
            <>
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="shrink-0"
                onClick={() => setOpen(true)}
              >
                <Icons.Settings2 className={iconVariants({ size: "lg" })} />
                <span className="sr-only">Choose your own short link</span>
              </Button>
            </>
          )}
        </div>
        <p
          id="link-error"
          role="alert"
          className="pt-1 text-sm text-destructive"
        >
          {error}
        </p>
      </form>
      {/* Outside the form: React also sends a dialog's submit to the form around it. */}
      {signedIn && <LinkDialog open={open} onOpenChange={setOpen} />}
    </>
  );
}
