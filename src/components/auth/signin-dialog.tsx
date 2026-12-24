"use client";

import * as React from "react";
import { signIn } from "next-auth/react";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { Icons, iconVariants } from "~/components/ui/icons";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";

export function SigninDialog({ providers }: { providers: string[] }) {
  const [busy, setBusy] = React.useState("");
  const [sent, setSent] = React.useState(false);

  const oauth = (id: string, name: string, Icon: typeof Icons.google) =>
    providers.includes(id) && (
      <Button
        variant="secondary"
        disabled={Boolean(busy)}
        isLoading={busy === id}
        onClick={() => {
          setBusy(id);
          void signIn(id);
        }}
      >
        <Icon className={iconVariants({ className: "mr-2" })} />
        Continue with {name}
      </Button>
    );

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm">Sign in</Button>
      </DialogTrigger>
      <DialogContent className="max-w-[22rem] sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Sign in</DialogTitle>
          <DialogDescription>
            Keep your links for as long as you want, and edit them later.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {oauth("google", "Google", Icons.google)}
          {oauth("github", "GitHub", Icons.github)}
          {providers.includes("email") && (
            <form
              className="flex flex-col gap-2 pt-2"
              action={async (form) => {
                const email = String(form.get("email"));
                await signIn("email", { email, redirect: false });
                setSent(true);
              }}
            >
              <Label htmlFor="email">Email (only on this computer)</Label>
              <Input id="email" name="email" type="email" required />
              <Button>Get a sign-in link</Button>
              {sent && (
                <p role="status" className="text-sm">
                  The sign-in link is in the terminal where the app runs.
                </p>
              )}
            </form>
          )}
          {providers.length === 0 && (
            <p className="text-sm">Signing in is not set up on this site.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
