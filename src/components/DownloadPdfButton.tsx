"use client";

import { useState } from "react";
import { ProfileAnalytics } from "@/lib/types";

export default function DownloadPdfButton({
  username,
  instagram,
  tiktok,
}: {
  username: string;
  instagram: ProfileAnalytics | null;
  tiktok: ProfileAnalytics | null;
}) {
  const [busy, setBusy] = useState(false);

  const hasData = !!instagram || !!tiktok;

  async function handleDownload() {
    if (!hasData || busy) return;
    setBusy(true);
    try {
      // Dynamic import to keep @react-pdf/renderer out of the initial bundle.
      const [{ pdf }, { ReportDocument }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("@/lib/pdf/Report"),
      ]);
      const blob = await pdf(
        <ReportDocument username={username} instagram={instagram} tiktok={tiktok} />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${username}-analytics.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("PDF generation failed:", err);
      alert("Failed to generate PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={handleDownload}
      disabled={!hasData || busy}
      className="px-4 py-2 text-sm font-medium rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      {busy ? "Generating..." : "Download PDF"}
    </button>
  );
}
