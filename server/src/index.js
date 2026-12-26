import { pathToFileURL } from "node:url";
import { startServer } from "./app.js";

const isEntry =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntry) {
  const handles = await startServer();

  const shutdown = async (signal) => {
    console.log(`\n${signal} received, shutting down.`);
    await handles.close();
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}
