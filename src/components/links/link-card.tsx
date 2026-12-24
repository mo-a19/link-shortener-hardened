"use client";

import * as React from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Icons, iconVariants } from "~/components/ui/icons";
import { formatNumber } from "~/lib/utils";
import { type PublicLink } from "~/lib/validation";

import { DeleteDialog } from "./delete-dialog";
import { LinkDialog } from "./link-dialog";
import { QrDialog } from "./qr-dialog";

type Props = { link: PublicLink; baseUrl: string; signedIn: boolean };

export function LinkCard({ link, baseUrl, signedIn }: Props) {
  const [dialog, setDialog] = React.useState<"" | "qr" | "edit" | "delete">("");
  const close = () => setDialog("");
  const short = `${baseUrl}/${link.slug}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(short);
      toast("Copied");
    } catch {
      toast.error("Your browser did not allow copying.");
    }
  };

  return (
    <Card>
      <CardContent className="flex items-start gap-2 p-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <a
              href={short}
              className="truncate font-mono font-medium"
              target="_blank"
              rel="noopener noreferrer"
            >
              {short.split("://")[1]}
            </a>
            <button
              type="button"
              className="opacity-60 hover:opacity-100"
              onClick={copy}
            >
              <Icons.Copy className={iconVariants({ size: "sm" })} />
              <span className="sr-only">Copy short link</span>
            </button>
          </div>
          <p className="truncate text-xs text-muted-foreground">{link.url}</p>
          {link.description && <p className="text-xs">{link.description}</p>}
          <p className="text-xs text-muted-foreground">
            {formatNumber(link.clicks)} {link.clicks === 1 ? "click" : "clicks"}
            {" · "}
            <time dateTime={link.createdAt} suppressHydrationWarning>
              {formatDistanceToNowStrict(new Date(link.createdAt), {
                addSuffix: true,
              })}
            </time>
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon" variant="ghost">
              <Icons.MoreVertical className={iconVariants()} />
              <span className="sr-only">Actions for {link.slug}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setDialog("qr")}>
              <Icons.QrCode className={iconVariants({ className: "mr-2" })} />
              QR code
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!signedIn}
              onSelect={() => setDialog("edit")}
            >
              <Icons.Pencil className={iconVariants({ className: "mr-2" })} />
              {signedIn ? "Edit" : "Edit (sign in first)"}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-red-500 focus:text-red-500"
              onSelect={() => setDialog("delete")}
            >
              <Icons.Trash2 className={iconVariants({ className: "mr-2" })} />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardContent>
      <QrDialog
        open={dialog === "qr"}
        onClose={close}
        url={short}
        slug={link.slug}
      />
      <LinkDialog open={dialog === "edit"} onOpenChange={close} link={link} />
      <DeleteDialog
        open={dialog === "delete"}
        onClose={close}
        slug={link.slug}
      />
    </Card>
  );
}
