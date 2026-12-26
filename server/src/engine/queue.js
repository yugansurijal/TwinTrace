/**
 * Serializes experiment execution: only one experiment drives the browser at
 * a time, so concurrent runs can never interfere with each other.
 */
export function createExperimentQueue() {
  let chain = Promise.resolve();
  let active = 0;
  let queued = 0;

  return {
    enqueue(task) {
      queued += 1;
      const run = chain.then(async () => {
        queued -= 1;
        active += 1;
        try {
          return await task();
        } finally {
          active -= 1;
        }
      });
      // Keep the chain alive regardless of individual failures.
      chain = run.then(
        () => undefined,
        () => undefined
      );
      return run;
    },
    status() {
      return { active, queued };
    }
  };
}
