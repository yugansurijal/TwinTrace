import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { getScenario } from "../engine/scenarios.js";

/**
 * Professional PDF report rendered with headless Chromium (print to PDF).
 * Contains TwinTrace branding, project details, methodology, four-run
 * summary, findings, violations, evidence and limitations. Only data from
 * the stored experiment is used - findings are never fabricated.
 */

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatTime(ts) {
  if (!ts) return "—";
  return new Date(ts).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

function statusColor(result) {
  if (result === "PASS") return "#15803d";
  if (result === "FAIL") return "#b91c1c";
  return "#b45309";
}

function logoSrc(assetsDir) {
  try {
    const file = path.join(assetsDir, "twintrace-logo.png");
    const buffer = fs.readFileSync(file);
    return `data:image/png;base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

function runRow(label, run) {
  if (!run) {
    return `<tr><td><b>${label}</b></td><td colspan="4">not executed</td></tr>`;
  }
  return `<tr>
    <td><b>${escapeHtml(run.label ?? label)}</b></td>
    <td>${escapeHtml(JSON.stringify(run.inputs ?? {}))}</td>
    <td>${escapeHtml(run.status ?? "unknown")}</td>
    <td>${(run.requests ?? []).length}</td>
    <td>${run.error ? escapeHtml(run.error) : "—"}</td>
  </tr>`;
}

export function renderReportHtml({ experiment, project, user, assetsDir }) {
  const scenario = getScenario(experiment.scenario);
  const logo = logoSrc(assetsDir);
  const findings = experiment.findings ?? [];
  const violations = experiment.violations ?? [];
  const runsByLabel = Object.fromEntries((experiment.runs ?? []).map((run) => [run.label, run]));

  const destinationRows = (experiment.destinations ?? [])
    .map(
      (dest) => `<tr>
        <td>${escapeHtml(dest.destination)}</td>
        <td>${escapeHtml(dest.description ?? "")}</td>
        <td>${dest.requestCount}</td>
        <td>${dest.blockedCount}</td>
        <td>${escapeHtml((dest.runs ?? []).join(", "))}</td>
      </tr>`
    )
    .join("");

  const findingRows = findings.length
    ? findings
        .map(
          (finding) => `<tr>
        <td>${escapeHtml(finding.kind ?? finding.influence)}</td>
        <td>${escapeHtml(finding.destination)}${escapeHtml(finding.path)}</td>
        <td>${escapeHtml(finding.influence)}</td>
        <td>${escapeHtml(finding.correlation ?? "direct")}</td>
        <td>${finding.approved ? "approved" : "<b>not approved</b>"}</td>
        <td class="small">${escapeHtml(
          `run ${finding.evidence?.comparedRun ?? "?"}: ${JSON.stringify(finding.evidence?.baselineValue)} -> ${JSON.stringify(finding.evidence?.comparisonValue)}`.slice(0, 180)
        )}</td>
      </tr>`
        )
        .join("")
    : `<tr><td colspan="6">No field-level differences were observed between the runs.</td></tr>`;

  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { font-family: Helvetica, Arial, sans-serif; color: #111827; margin: 0; font-size: 11px; }
  .page { padding: 36px 40px; }
  header { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #0e7490; padding-bottom: 14px; margin-bottom: 20px; }
  .brand { display: flex; align-items: center; gap: 12px; }
  .brand img { height: 34px; }
  .brand .name { font-size: 20px; font-weight: 800; color: #0c4a6e; letter-spacing: -0.5px; }
  .brand .tag { font-size: 9px; color: #64748b; }
  .meta { text-align: right; color: #475569; font-size: 10px; }
  h1 { font-size: 17px; margin: 18px 0 6px; color: #0c4a6e; }
  h2 { font-size: 13px; margin: 20px 0 8px; color: #0c4a6e; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
  .badge { display: inline-block; padding: 4px 14px; border-radius: 4px; color: #fff; font-weight: 800; font-size: 13px; letter-spacing: 1px; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; }
  th { background: #f1f5f9; text-align: left; padding: 6px 8px; font-size: 10px; color: #334155; border: 1px solid #e2e8f0; }
  td { padding: 6px 8px; border: 1px solid #e2e8f0; vertical-align: top; }
  .kv { display: grid; grid-template-columns: 160px 1fr; gap: 2px 10px; margin: 8px 0; }
  .kv .k { color: #64748b; }
  .kv .v { color: #0f172a; font-weight: 600; }
  .small { color: #64748b; font-size: 9px; }
  .disclaimer { margin-top: 22px; padding: 10px 12px; background: #fffbeb; border: 1px solid #fcd34d; border-radius: 4px; font-size: 9.5px; color: #92400e; }
  .footer { margin-top: 24px; border-top: 1px solid #cbd5e1; padding-top: 8px; color: #94a3b8; font-size: 9px; }
</style></head>
<body><div class="page">
  <header>
    <div class="brand">
      ${logo ? `<img src="${logo}" alt="TwinTrace">` : ""}
      <div>
        <div class="name">TwinTrace</div>
        <div class="tag">Privacy-flow auditing through differential testing</div>
      </div>
    </div>
    <div class="meta">
      Experiment report<br>
      Generated ${formatTime(Date.now())}
    </div>
  </header>

  <h1>Experiment ${escapeHtml(experiment.id)}</h1>
  <div class="kv">
    <div class="k">Project</div><div class="v">${escapeHtml(project?.name ?? "Unknown project")} (${escapeHtml(project?.id ?? "")})</div>
    <div class="k">Owner</div><div class="v">${escapeHtml(user.email)}</div>
    <div class="k">Authentication scenario</div><div class="v">${escapeHtml(scenario?.label ?? experiment.scenario)}</div>
    <div class="k">Variant</div><div class="v">${escapeHtml(experiment.variant)}</div>
    <div class="k">Experiment date</div><div class="v">${formatTime(experiment.startedAt)} → ${formatTime(experiment.finishedAt)}</div>
    <div class="k">Overall status</div><div class="v"><span class="badge" style="background:${statusColor(experiment.result)}">${escapeHtml(experiment.result ?? experiment.status)}</span></div>
  </div>

  <h2>Summary</h2>
  <p>${escapeHtml(experiment.summary ?? experiment.reason ?? "")}</p>
  ${experiment.reason ? `<p class="small">Reason: ${escapeHtml(experiment.reason)}</p>` : ""}

  <h2>Methodology</h2>
  <p class="small">Four isolated browser runs in fresh contexts. All .test destinations are fulfilled locally; nothing leaves the machine.</p>
  <table>
    <tr><th>Run</th><th>Synthetic inputs</th><th>Status</th><th>Requests</th><th>Error</th></tr>
    ${["A1", "A2", "B", "C"].map((label) => runRow(label, runsByLabel[label])).join("")}
  </table>

  ${scenario ? `<h2>Authentication flow</h2>
  <p>${escapeHtml(scenario.short)}</p>
  <p class="small">Protocol randomness note: ${escapeHtml(scenario.protocolFieldsNote)}</p>` : ""}

  <h2>Destination breakdown</h2>
  <table>
    <tr><th>Destination</th><th>Classification</th><th>Requests</th><th>Blocked</th><th>Runs</th></tr>
    ${destinationRows || `<tr><td colspan="5">No destinations recorded.</td></tr>`}
  </table>

  <h2>Findings</h2>
  <table>
    <tr><th>Type</th><th>Destination &amp; path</th><th>Influence</th><th>Correlation</th><th>Policy</th><th>Evidence</th></tr>
    ${findingRows}
  </table>

  <h2>Violations</h2>
  ${
    violations.length
      ? `<table><tr><th>Input</th><th>Destination</th><th>Path</th><th>Evidence run</th></tr>${violations
          .map(
            (violation) => `<tr>
          <td><b>${escapeHtml(violation.influence)}</b></td>
          <td>${escapeHtml(violation.destination)}</td>
          <td>${escapeHtml(violation.path)}</td>
          <td>${escapeHtml(violation.evidence?.comparedRun ?? "")}</td>
        </tr>`
          )
          .join("")}</table>`
      : `<p>No unapproved input-dependent flow was observed in this experiment. A PASS is limited to the four captured runs and does not mean the application is universally safe.</p>`
  }

  <h2>Limitations and disclaimer</h2>
  <p class="small">${escapeHtml((scenario?.limitations ?? []).join(" "))}</p>
  <div class="disclaimer">
    TwinTrace executes controlled experiments against built-in fixture applications only. All destinations use reserved
    .test hostnames fulfilled locally; no real third-party service is contacted. Findings are computed from the captured
    requests of these four runs and are traceable to the evidence above. Representation matching (Base64, hex, XOR, SHA-256)
    is supplemental evidence and is not proof of arbitrary encryption detection. A PASS does not certify an application
    as safe; a FAIL documents observed behavior in the tested runs only.
  </div>

  <div class="footer">TwinTrace — generated for ${escapeHtml(user.email)} · experiment ${escapeHtml(experiment.id)}</div>
</div></body></html>`;
}

export async function renderPdfReport(options) {
  const html = renderReportHtml(options);
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    const buffer = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "12mm", bottom: "14mm", left: "10mm", right: "10mm" }
    });
    return buffer;
  } finally {
    await browser.close();
  }
}
