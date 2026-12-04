"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, Download, QrCode } from "lucide-react";
import QRCode from "qrcode";

import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

// The single, private address of the Private Business Introduction.
export const INTRO_PATH = "/private-business-introduction";

export function IntroQrDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [png, setPng] = useState("");

  useEffect(() => {
    if (!open) return;
    // Use the address the admin is on (the live site), so the code always matches production.
    const u = `${window.location.origin}${INTRO_PATH}`;
    setUrl(u);
    QRCode.toDataURL(u, { width: 1024, margin: 2, errorCorrectionLevel: "H", color: { dark: "#283946", light: "#FFFFFF" } })
      .then(setPng)
      .catch(() => toast.error("Could not generate the QR code"));
  }, [open]);

  async function copy() {
    try { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
    catch { toast.error("Could not copy the link"); }
  }

  return (
    <Sheet open={open} onClose={onClose} size="md">
      <div className="flex h-full flex-col">
        <div className="shrink-0 border-b border-card-border px-6 py-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
            <QrCode className="h-4 w-4 text-muted" /> Private Business Introduction
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            One QR code and link for introductory emails and printed materials. It opens the welcome page directly — no
            password or login — and is not listed anywhere on the public website.
          </p>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="flex justify-center rounded-2xl border border-card-border bg-white p-4">
            {png ? <img src={png} alt="QR code for the Private Business Introduction" className="h-64 w-64" /> : <div className="h-64 w-64 animate-pulse rounded bg-card-border" />}
          </div>
          <div className="rounded-xl border border-card-border bg-card px-4 py-3">
            <p className="text-xs text-muted">Private link</p>
            <p className="mt-0.5 break-all text-sm font-medium text-foreground">{url}</p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={copy} className="flex-1 rounded-lg"><Copy className="h-4 w-4" /> Copy link</Button>
            <Button asChild disabled={!png} className="flex-1 rounded-lg bg-primary text-sidebar hover:bg-primary/85">
              <a href={png} download="logical-links-private-introduction-qr.png"><Download className="h-4 w-4" /> Download PNG</a>
            </Button>
          </div>
          <p className="text-xs text-muted">Test the code with your phone before using it in an email or in print.</p>
        </div>
      </div>
    </Sheet>
  );
}
