import { Router } from "express";
import { scenarioList, scenarioSummary, getScenario } from "../engine/scenarios.js";

export function createLabRoutes({ auth }) {
  const router = Router();

  router.use(auth.requireAuth);

  router.get(
    "/scenarios",
    auth.withValidation(async (_req, res) => {
      res.json({ scenarios: scenarioList().map(scenarioSummary) });
    })
  );

  router.get(
    "/scenarios/:id",
    auth.withValidation(async (req, res) => {
      const scenario = getScenario(String(req.params.id));
      if (!scenario) {
        res.status(404).json({ error: "Unknown scenario." });
        return;
      }
      res.json({ scenario: scenarioSummary(scenario) });
    })
  );

  return router;
}
