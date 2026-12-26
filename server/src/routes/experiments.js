import { Router } from "express";
import { requireId, requireEnum } from "../lib/validate.js";
import { VARIANTS, isScenarioSupported, getScenario, scenarioList } from "../engine/scenarios.js";
import { runExperiment } from "../engine/runner.js";

export function createExperimentRoutes({ repos, auth, queue, config }) {
  const router = Router();
  const scenarioIds = scenarioList().map((scenario) => scenario.id);

  router.use(auth.requireAuth);

  router.post(
    "/",
    auth.withValidation(async (req, res) => {
      const projectId = requireId(req.body?.projectId, "projectId");
      const scenario = requireEnum(req.body?.scenario, "scenario", scenarioIds);
      const variant = requireEnum(req.body?.variant, "variant", VARIANTS);

      const project = repos.projects.byId(projectId, req.user.id);
      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (!isScenarioSupported(scenario)) {
        res.status(400).json({ error: `Scenario ${scenario} is not supported.` });
        return;
      }

      const experiment = repos.experiments.create({
        projectId,
        userId: req.user.id,
        variant,
        scenario,
        options: { scenarioLabel: getScenario(scenario).label }
      });

      const task = async () => {
        repos.experiments.update(experiment.id, {
          status: "running",
          started_at: Date.now()
        });
        const outcome = await runExperiment({
          config,
          experimentId: experiment.id,
          scenarioId: scenario,
          variant,
          fixtureOrigin: config.fixtureOrigin,
          onProgress: (progress) => {
            repos.experiments.update(experiment.id, { progress });
          }
        });
        repos.experiments.update(experiment.id, {
          status: "completed",
          result: outcome.status,
          summary: outcome.summary ?? `Result: ${outcome.status}. ${outcome.reason}`,
          reason: outcome.reason,
          findings: outcome.evaluation?.findings ?? [],
          violations: outcome.evaluation?.violations ?? [],
          runs: outcome.runs ?? [],
          destinations: outcome.evaluation?.destinations ?? [],
          progress: {
            currentRun: null,
            completedRuns: (outcome.runs ?? []).length,
            totalRuns: 4,
            status: outcome.status === "CANNOT DECIDE" ? "completed" : "completed"
          },
          finished_at: Date.now()
        });
      };

      queue
        .enqueue(task)
        .catch((error) => {
          repos.experiments.update(experiment.id, {
            status: "failed",
            error: error instanceof Error ? error.message : "Unknown engine error",
            finished_at: Date.now()
          });
        });

      res.status(202).json({
        experiment: {
          id: experiment.id,
          status: experiment.status,
          scenario,
          variant,
          projectId
        }
      });
    })
  );

  router.get(
    "/",
    auth.withValidation(async (req, res) => {
      const filters = {};
      if (req.query.projectId) filters.projectId = requireId(String(req.query.projectId), "projectId");
      if (req.query.status) filters.status = String(req.query.status);
      if (req.query.result) filters.result = String(req.query.result);
      if (req.query.scenario) filters.scenario = String(req.query.scenario);
      const experiments = repos.experiments.list(req.user.id, filters);
      res.json({
        experiments: experiments.map((experiment) => ({
          id: experiment.id,
          projectId: experiment.projectId,
          scenario: experiment.scenario,
          variant: experiment.variant,
          status: experiment.status,
          result: experiment.result,
          summary: experiment.summary,
          reason: experiment.reason,
          createdAt: experiment.createdAt,
          finishedAt: experiment.finishedAt
        }))
      });
    })
  );

  router.get(
    "/:id/status",
    auth.withValidation(async (req, res) => {
      const id = requireId(req.params.id);
      const experiment = repos.experiments.byId(id, req.user.id);
      if (!experiment) {
        res.status(404).json({ error: "Experiment not found." });
        return;
      }
      res.json({
        id: experiment.id,
        status: experiment.status,
        result: experiment.result,
        reason: experiment.reason,
        error: experiment.error,
        progress: experiment.progress
      });
    })
  );

  router.get(
    "/:id",
    auth.withValidation(async (req, res) => {
      const id = requireId(req.params.id);
      const experiment = repos.experiments.byId(id, req.user.id);
      if (!experiment) {
        res.status(404).json({ error: "Experiment not found." });
        return;
      }
      const project = repos.projects.byId(experiment.projectId, req.user.id);
      res.json({ experiment, project: repos.projects.publicFields(project) });
    })
  );

  return router;
}
