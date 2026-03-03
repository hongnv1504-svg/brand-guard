/**
 * POST /api/export-report
 * Receives a ComplianceReport JSON body, renders it as a branded PDF
 * via @react-pdf/renderer, and returns the file as a download.
 */
export const runtime = "nodejs";

import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { ReportDocument } from "@/components/ReportPDF";
import type { ComplianceReport } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    const report = (await request.json()) as ComplianceReport;

    if (!report || typeof report.score !== "number") {
      return Response.json({ error: "Invalid report data" }, { status: 400 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const element = createElement(ReportDocument, { report }) as any;
    const buffer  = await renderToBuffer(element);
    const body    = new Uint8Array(buffer);

    const safeId  = (report.id ?? "export").replace(/[^a-z0-9-_]/gi, "-");
    const filename = `compliance-report-${safeId}.pdf`;

    return new Response(body, {
      headers: {
        "Content-Type":        "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control":       "no-store",
      },
    });
  } catch (err) {
    console.error("[export-report]", err);
    return Response.json({ error: "Failed to generate PDF" }, { status: 500 });
  }
}
