import { Router } from "express";

export function createStatsRoutes({ repos, auth }) {
  const router = Router();

  router.use(auth.requireAuth);

  router.get(
    "/",
    auth.withValidation(async (req, res) => {
      const counts = repos.experiments.counts(req.user.id);
      const projects = repos.projects.list(req.user.id);
      const breakdown = repos.experiments.scenarioBreakdown(req.user.id);
      const recent = repos.experiments.recent(req.user.id, 6);

      res.json({
        projects: projects.length,
        experiments: counts.total,
        byResult: counts.byResult,
        queue: null,
        scenarioBreakdown: breakdown.map((row) => ({
          scenario: row.scenario,
          variant: row.variant,
          count: row.count,
          failCount: row.fail_count,
          passCount: row.pass_count
        })),
        recent: recent.map((experiment) => ({
          id: experiment.id,
          scenario: experiment.scenario,
          variant: experiment.variant,
          status: experiment.status,
          result: experiment.result,
          createdAt: experiment.createdAt
        }))
      });
    })
  );

  return router;
}
