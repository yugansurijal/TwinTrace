import { Router } from "express";
import { requireString, requireId } from "../lib/validate.js";

export function createProjectRoutes({ repos, auth }) {
  const router = Router();

  router.use(auth.requireAuth);

  router.get(
    "/",
    auth.withValidation(async (req, res) => {
      const projects = repos.projects.list(req.user.id);
      res.json({ projects: projects.map((p) => repos.projects.publicFields(p)) });
    })
  );

  router.post(
    "/",
    auth.withValidation(async (req, res) => {
      const name = requireString(req.body?.name, "name", { min: 2, max: 80 });
      const description = req.body?.description
        ? requireString(req.body.description, "description", { min: 0, max: 500 })
        : "";
      const project = repos.projects.create({ userId: req.user.id, name, description });
      res.status(201).json({ project: repos.projects.publicFields(project) });
    })
  );

  router.get(
    "/:id",
    auth.withValidation(async (req, res) => {
      const id = requireId(req.params.id);
      const project = repos.projects.byId(id, req.user.id);
      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      const experiments = repos.experiments.list(req.user.id, { projectId: id });
      res.json({
        project: repos.projects.publicFields(project),
        experiments: experiments.map((experiment) => ({
          id: experiment.id,
          scenario: experiment.scenario,
          variant: experiment.variant,
          status: experiment.status,
          result: experiment.result,
          summary: experiment.summary,
          createdAt: experiment.createdAt,
          finishedAt: experiment.finishedAt
        }))
      });
    })
  );

  router.patch(
    "/:id",
    auth.withValidation(async (req, res) => {
      const id = requireId(req.params.id);
      const name = requireString(req.body?.name, "name", { min: 2, max: 80 });
      const description = req.body?.description
        ? requireString(req.body.description, "description", { min: 0, max: 500 })
        : "";
      const project = repos.projects.update(id, req.user.id, { name, description });
      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      res.json({ project: repos.projects.publicFields(project) });
    })
  );

  router.delete(
    "/:id",
    auth.withValidation(async (req, res) => {
      const id = requireId(req.params.id);
      const project = repos.projects.byId(id, req.user.id);
      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      repos.projects.remove(id, req.user.id);
      res.json({ ok: true });
    })
  );

  return router;
}
