import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "~/components/ui/responsive-dialog";
import { getQRAsCanvas, getQRAsSVGDataUri, QRCodeSVG } from "~/lib/qrcode";

type Props = { slug: string; url: string; open: boolean; onClose: () => void };

export function QrDialog({ slug, url, open, onClose }: Props) {
  // The code holds the short link, so scans are counted and edits still work.
  const qr = {
    value: url,
    bgColor: "#ffffff",
    fgColor: "#000000",
    size: 1024,
    level: "Q",
  };

  const download = async (format: "png" | "svg") => {
    try {
      const link = document.createElement("a");
      link.href =
        format === "svg"
          ? getQRAsSVGDataUri(qr)
          : ((await getQRAsCanvas(qr, "image/png")) as string);
      link.download = `${slug}-qrcode.${format}`;
      link.click();
    } catch {
      toast.error("The picture could not be made.");
    }
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onClose}>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>QR code</ResponsiveDialogTitle>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody className="flex flex-col items-center gap-4 px-4 py-6">
          {/* Always dark on white: many phones cannot read the opposite. */}
          <div className="rounded-lg bg-white p-4" data-qr={url}>
            <QRCodeSVG value={url} size={256} />
          </div>
          <p className="font-mono text-sm">{url}</p>
          <div className="flex w-full gap-2">
            <Button className="flex-1" onClick={() => download("png")}>
              Download PNG
            </Button>
            <Button
              className="flex-1"
              variant="secondary"
              onClick={() => download("svg")}
            >
              Download SVG
            </Button>
          </div>
        </ResponsiveDialogBody>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
