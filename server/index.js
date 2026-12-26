import express from "express";
import { captureDemoRun } from "./capture.js";
import { captureFourRuns } from "./runs.js";
import { compareFourRuns } from "./compare.js";
import { installWorkspaceRoutes } from "./workspace.js";

const app = express();
const HOST = "127.0.0.1";
const PORT = 4000;

app.disable("x-powered-by");
app.use(express.json({ limit: "2kb" }));
installWorkspaceRoutes(app);

app.get("/health", (_request, response) => {
  response.json({ status: "ok", app: "TwinTrace API" });
});

app.post("/api/capture", async (request, response) => {
  const { version = "leaky" } = request.body ?? {};

  if (!["leaky", "fixed", "noisy"].includes(version)) {
    response.status(400).json({ error: "Choose leaky, fixed, or noisy." });
    return;
  }

  try {
    const result = await captureDemoRun(version);
    response.status(result.status === "captured" ? 200 : 500).json(result);
  } catch (error) {
    response.status(500).json({
      status: "error",
      error: error instanceof Error ? error.message : "Capture failed."
    });
  }
});

app.post("/api/runs", async (request, response) => {
  const { version = "leaky" } = request.body ?? {};

  if (!["leaky", "fixed", "noisy"].includes(version)) {
    response.status(400).json({ error: "Choose leaky, fixed, or noisy." });
    return;
  }

  try {
    const result = await captureFourRuns(version);
    response.status(result.status === "captured" ? 200 : 500).json(result);
  } catch (error) {
    response.status(500).json({
      status: "cannot_decide",
      error: error instanceof Error ? error.message : "Four-run capture failed."
    });
  }
});


app.post("/api/compare", async (request, response) => {
  const { version = "leaky" } = request.body ?? {};

  if (!["leaky", "fixed", "noisy"].includes(version)) {
    response.status(400).json({ error: "Choose leaky, fixed, or noisy." });
    return;
  }

  try {
    const captured = await captureFourRuns(version);
    if (captured.status !== "captured") {
      response.status(500).json({
        status: "CANNOT DECIDE",
        reason: captured.reason,
        runs: captured.runs
      });
      return;
    }

    response.json({
      ...compareFourRuns(captured.runs),
      version,
      runs: captured.runs
    });
  } catch (error) {
    response.status(500).json({
      status: "CANNOT DECIDE",
      reason: error instanceof Error ? error.message : "Comparison failed."
    });
  }
});


app.listen(PORT, HOST, () => {
  console.log(`TwinTrace API listening at http://${HOST}:${PORT}`);
});
