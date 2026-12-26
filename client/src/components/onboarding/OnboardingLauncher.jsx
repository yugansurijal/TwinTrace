import { useEffect, useRef, useState } from "react";
import { useOnboarding } from "../../hooks/useOnboarding.js";
import TourProgress from "./TourProgress.jsx";

export default function OnboardingLauncher() {
  const { tours, completedTours, startTour, openWelcome } = useOnboarding();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="onboarding-launcher" ref={wrapRef} data-tour="help-launcher">
      <button
        type="button"
        className="btn-ghost btn-sm"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        Help &amp; Tour
      </button>

      {open && (
        <div className="onboarding-menu card" role="menu">
          <div className="onboarding-menu-head">
            <strong>Guided Product Tours</strong>
            <TourProgress completedCount={completedTours.length} totalCount={tours.length} />
          </div>

          <button
            type="button"
            className="onboarding-menu-item"
            onClick={() => {
              setOpen(false);
              openWelcome();
            }}
          >
            <span>Restart Welcome Tour</span>
            <span className="small muted">Intro</span>
          </button>

          <div className="divider" style={{ margin: "8px 0" }} />

          {tours.map((tour) => {
            const done = completedTours.includes(tour.id);
            return (
              <button
                key={tour.id}
                type="button"
                className="onboarding-menu-item"
                onClick={() => {
                  setOpen(false);
                  startTour(tour.id);
                }}
              >
                <span>{tour.title}</span>
                {done ? (
                  <span className="badge badge-pass">Done</span>
                ) : (
                  <span className="small muted">Start</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
