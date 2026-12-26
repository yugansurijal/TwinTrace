import { driver } from "driver.js";
import "driver.js/dist/driver.css";

let activeDriver = null;

function isElementVisible(selector) {
  const el = document.querySelector(selector);
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function destroyActiveTour() {
  if (activeDriver) {
    try {
      activeDriver.destroy();
    } catch {
      /* ignore cleanup error */
    }
    activeDriver = null;
  }
}

export function startGuidedTour(tour, { onComplete, onDismiss } = {}) {
  destroyActiveTour();
  if (!tour || !Array.isArray(tour.steps)) return false;

  const availableSteps = tour.steps.filter((step) => isElementVisible(step.element));
  if (availableSteps.length === 0) return false;

  let finished = false;

  activeDriver = driver({
    showProgress: true,
    progressText: "Step {{current}} of {{total}}",
    animate: true,
    allowClose: true,
    overlayOpacity: 0.45,
    stagePadding: 8,
    stageRadius: 12,
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Finish",
    popoverClass: "twintrace-tour-popover",
    steps: availableSteps,
    onNextClick: (_el, _step, opts) => {
      if (activeDriver && !activeDriver.hasNextStep()) {
        finished = true;
        activeDriver.destroy();
      } else if (activeDriver) {
        activeDriver.moveNext();
      }
    },
    onDestroyed: () => {
      activeDriver = null;
      if (finished) {
        onComplete?.(tour.id);
      } else {
        onDismiss?.(tour.id);
      }
    }
  });

  activeDriver.drive();
  return true;
}
