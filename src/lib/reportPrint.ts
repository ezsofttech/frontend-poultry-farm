import type { FarmSettings } from "./farm";

export type ReportAlign = "left" | "right" | "center";

export type ReportPrintColumn = {
  key: string;
  label: string;
  align: ReportAlign;
};

export type ReportPrintFilter = {
  label: string;
  value: string;
};

export type ReportPrintRow = {
  cells: Record<string, string>;
  isSummary?: boolean;
};

export type ReportPrintOptions = {
  title: string;
  subtitle?: string;
  company: Pick<FarmSettings, "companyName" | "address" | "mobile">;
  filters: ReportPrintFilter[];
  columns: ReportPrintColumn[];
  rows: ReportPrintRow[];
  totals?: Record<string, string>;
  printedAt?: string;
};

const PRINT_FRAME_ID = "featherledger-report-print-frame";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildReportPrintHtml(options: ReportPrintOptions): string {
  const {
    title,
    subtitle,
    company,
    filters,
    columns,
    rows,
    totals,
    printedAt = new Date().toLocaleString("en-IN"),
  } = options;

  const orientation = columns.length > 7 ? "landscape" : "portrait";
  const isCompact = columns.length > 9;
  const companyName = company.companyName?.trim() || "FeatherLedger";
  const companyAddress = company.address?.trim() || "";
  const companyMobile = company.mobile?.trim() || "";

  const filterMarkup = filters
    .map(
      (item) =>
        `<span class="meta-chip"><strong>${escapeHtml(item.label)}:</strong> ${escapeHtml(item.value)}</span>`,
    )
    .join("");

  const headerCells = columns
    .map(
      (col) =>
        `<th class="align-${col.align}">${escapeHtml(col.label)}</th>`,
    )
    .join("");

  const bodyRows = rows
    .map((row) => {
      const cells = columns
        .map((col) => {
          const text = row.cells[col.key] ?? "";
          return `<td class="align-${col.align}">${escapeHtml(text)}</td>`;
        })
        .join("");
      return `<tr class="${row.isSummary ? "summary-row" : ""}">${cells}</tr>`;
    })
    .join("");

  const totalsMarkup = totals
    ? `<tfoot><tr class="totals-row">${columns
        .map((col, idx) => {
          const raw = totals[col.key] ?? (idx === 0 ? "Total" : "");
          return `<td class="align-${col.align}">${escapeHtml(raw)}</td>`;
        })
        .join("")}</tr></tfoot>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} - ${escapeHtml(companyName)}</title>
  <style>
    @page {
      size: A4 ${orientation};
      margin: 12mm;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #1f2a22;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: ${isCompact ? "9px" : "10.5px"};
      line-height: 1.4;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .report-sheet {
      width: 100%;
    }
    .sheet-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 1.5px solid #2f764f;
      padding-bottom: 10px;
      margin-bottom: 10px;
    }
    .company-block h1 {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      color: #1f3326;
      letter-spacing: -0.2px;
    }
    .company-block p {
      margin: 2px 0 0;
      font-size: 10px;
      color: #5a675e;
      white-space: pre-line;
    }
    .report-block {
      text-align: right;
      flex-shrink: 0;
    }
    .report-block h2 {
      margin: 0;
      font-size: 14px;
      font-weight: 700;
      color: #215e3b;
    }
    .report-block p {
      margin: 2px 0 0;
      font-size: 9.5px;
      color: #5e6a62;
    }
    .meta-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 12px;
      background: #f5f8f5;
      border: 1px solid #dfe7e0;
      border-radius: 5px;
      padding: 6px 10px;
      margin-bottom: 12px;
      font-size: 9.5px;
      color: #46544a;
    }
    .meta-chip strong {
      color: #223528;
      font-weight: 600;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: auto;
    }
    thead {
      display: table-header-group;
    }
    tfoot {
      display: table-row-group;
    }
    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    th {
      background: #edf4ee;
      color: #2c3f32;
      font-size: ${isCompact ? "8px" : "9px"};
      font-weight: 700;
      letter-spacing: 0.35px;
      text-transform: uppercase;
      border-top: 1px solid #cfd9d1;
      border-bottom: 1.5px solid #b9c9bc;
      border-right: 1px solid #dde6de;
      padding: ${isCompact ? "6px 5px" : "7px 8px"};
      vertical-align: middle;
    }
    th:last-child, td:last-child {
      border-right: 0;
    }
    td {
      border-bottom: 1px solid #e6ece7;
      border-right: 1px solid #eef2ee;
      padding: ${isCompact ? "5px 5px" : "6px 8px"};
      color: #2a362e;
      vertical-align: top;
      overflow-wrap: anywhere;
    }
    tbody tr:nth-child(even) td {
      background: #fafcfa;
    }
    tbody tr.summary-row td {
      background: #f1f6f2;
      font-weight: 700;
      color: #1f3326;
      border-top: 1px solid #cfd9d1;
      border-bottom: 1px solid #cfd9d1;
    }
    tfoot tr.totals-row td {
      background: #eaf3ec;
      font-weight: 700;
      color: #1b432b;
      border-top: 1.5px solid #9ab9a1;
      border-bottom: 1.5px solid #9ab9a1;
      padding: ${isCompact ? "6px 5px" : "7px 8px"};
    }
    .align-left {
      text-align: left;
    }
    .align-right {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .align-center {
      text-align: center;
    }
    .sheet-footer {
      margin-top: 12px;
      padding-top: 6px;
      border-top: 1px solid #e1e7e2;
      display: flex;
      justify-content: space-between;
      font-size: 8.5px;
      color: #77837a;
    }
  </style>
</head>
<body>
  <main class="report-sheet">
    <header class="sheet-header">
      <div class="company-block">
        <h1>${escapeHtml(companyName)}</h1>
        ${companyAddress ? `<p>${escapeHtml(companyAddress)}</p>` : ""}
        ${companyMobile ? `<p>Mobile: ${escapeHtml(companyMobile)}</p>` : ""}
      </div>
      <div class="report-block">
        <h2>${escapeHtml(title)}</h2>
        ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ""}
        <p>Printed on ${escapeHtml(printedAt)}</p>
        <p>${rows.length} ${rows.length === 1 ? "row" : "rows"}</p>
      </div>
    </header>
    ${filterMarkup ? `<div class="meta-strip">${filterMarkup}</div>` : ""}
    <table>
      <thead>
        <tr>${headerCells}</tr>
      </thead>
      <tbody>
        ${bodyRows}
      </tbody>
      ${totalsMarkup}
    </table>
    <footer class="sheet-footer">
      <span>FeatherLedger · Poultry Farm Management</span>
      <span>Printed on ${escapeHtml(printedAt)}</span>
    </footer>
  </main>
</body>
</html>`;
}

export function printReportDocument(options: ReportPrintOptions): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;

  const existingFrame = document.getElementById(PRINT_FRAME_ID);
  if (existingFrame) existingFrame.remove();

  const iframe = document.createElement("iframe");
  iframe.id = PRINT_FRAME_ID;
  iframe.setAttribute("aria-hidden", "true");
  iframe.tabIndex = -1;
  // Keep nonzero layout visibility (no display:none / visibility:hidden) so Firefox & Safari compute print layout cleanly.
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  document.body.appendChild(iframe);

  const frameDoc = iframe.contentDocument ?? iframe.contentWindow?.document;
  const frameWin = iframe.contentWindow;
  if (!frameDoc || !frameWin) {
    iframe.remove();
    return;
  }

  frameDoc.open();
  frameDoc.write(buildReportPrintHtml(options));
  frameDoc.close();

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.remove();
    }, 300);
  };

  frameWin.addEventListener("afterprint", cleanup, { once: true });

  let triggered = false;
  const triggerPrint = () => {
    if (triggered) return;
    triggered = true;
    frameWin.focus();
    try {
      frameWin.print();
    } catch {
      try {
        frameWin.document.execCommand("print", false, undefined);
      } catch {
        cleanup();
      }
    }
  };

  window.requestAnimationFrame(() => {
    window.setTimeout(triggerPrint, 60);
  });
}
