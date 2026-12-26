import { getScenario } from "../engine/scenarios.js";

/**
 * Builds the structured JSON export for an experiment. Contains the full
 * captured evidence so the download is self-contained. All values are
 * synthetic; no session secrets or user credentials are included.
 */
export function buildJsonReport({ experiment, project, user }) {
  const scenario = getScenario(experiment.scenario);

  return {
    reportVersion: 1,
    generator: "TwinTrace",
    disclaimer:
      "All destinations are locally simulated (.test hostnames). All values are synthetic test values. TwinTrace results apply only to the captured runs - they are never a general statement about an application's safety.",
    experiment: {
      id: experiment.id,
      project: {
        id: project?.id ?? null,
        name: project?.name ?? null
      },
      owner: { id: user.id, email: user.email },
      scenario: experiment.scenario,
      scenarioLabel: scenario?.label ?? experiment.scenario,
      variant: experiment.variant,
      status: experiment.status,
      result: experiment.result,
      summary: experiment.summary,
      reason: experiment.reason,
      startedAt: experiment.startedAt,
      finishedAt: experiment.finishedAt,
      createdAt: experiment.createdAt
    },
    methodology: {
      runs: ["A1", "A2", "B", "C"],
      explanation: {
        A1: "Baseline with original synthetic inputs.",
        A2: "Repeated baseline with identical inputs; detects unexplained variation.",
        B: "Changed primary input (email / identity); isolates its influence.",
        C: "Changed secondary input (phone / scope); isolates its influence."
      },
      approvedDestinations: scenario?.approvedDestinations ?? {},
      unapprovedDestinations: scenario ? ["analytics.test", "ads.test"] : []
    },
    findings: experiment.findings,
    violations: experiment.violations,
    destinations: experiment.destinations ?? [],
    runs: (experiment.runs ?? []).map((run) => ({
      runId: run.runId,
      label: run.label,
      inputs: run.inputs,
      status: run.status,
      error: run.error ?? null,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      startUrl: run.startUrl,
      requestCount: (run.requests ?? []).length,
      requests: (run.requests ?? []).map((request) => ({
        seq: request.seq,
        ts: request.ts,
        url: request.url,
        destination: request.destination,
        path: request.path,
        query: request.query,
        method: request.method,
        resourceType: request.resourceType,
        headers: request.headers,
        body: request.body,
        blocked: request.blocked,
        fulfilledLocally: request.fulfilledLocally,
        outcome: request.outcome
      })),
      deliveries: run.deliveries ?? []
    }))
  };
}
