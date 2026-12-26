import { createContext, useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../AuthContext.jsx";
import { TOURS, getTourById } from "../../lib/onboarding/tour-config.js";
import { destroyActiveTour, startGuidedTour } from "../../lib/onboarding/tour-manager.js";
import {
  loadOnboardingState,
  markTourCompleted,
  markTourDismissed,
  markWelcomeDismissed
} from "../../lib/onboarding/onboarding-storage.js";
import WelcomeDialog from "./WelcomeDialog.jsx";

export const OnboardingContext = createContext(null);

export function OnboardingProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id || "anonymous";
  const location = useLocation();
  const navigate = useNavigate();

  const [state, setState] = useState(() => loadOnboardingState(userId));
  const [showWelcome, setShowWelcome] = useState(false);
  const [pendingTourId, setPendingTourId] = useState(null);

  useEffect(() => {
    const loaded = loadOnboardingState(userId);
    setState(loaded);
    if (
      user &&
      location.pathname === "/app" &&
      !loaded.welcomeCompleted &&
      !loaded.welcomeDismissed
    ) {
      setShowWelcome(true);
    }
  }, [userId, user, location.pathname]);

  useEffect(() => {
    return () => destroyActiveTour();
  }, []);

  const launchTourNow = useCallback(
    (tourId) => {
      const tour = getTourById(tourId);
      if (!tour) return false;
      return startGuidedTour(tour, {
        onComplete: (id) => {
          setState(markTourCompleted(userId, id));
        },
        onDismiss: (id) => {
          setState(markTourDismissed(userId, id));
        }
      });
    },
    [userId]
  );

  useEffect(() => {
    if (!pendingTourId) return;
    const tour = getTourById(pendingTourId);
    if (!tour || location.pathname !== tour.route) return;
    const timer = setTimeout(() => {
      launchTourNow(pendingTourId);
      setPendingTourId(null);
    }, 280);
    return () => clearTimeout(timer);
  }, [pendingTourId, location.pathname, launchTourNow]);

  const startTour = useCallback(
    (tourId = "dashboard") => {
      setShowWelcome(false);
      const tour = getTourById(tourId);
      if (!tour) return;
      if (tour.route && location.pathname !== tour.route) {
        setPendingTourId(tourId);
        navigate(tour.route);
        return;
      }
      setTimeout(() => launchTourNow(tourId), 120);
    },
    [location.pathname, navigate, launchTourNow]
  );

  const dismissWelcome = useCallback(() => {
    setShowWelcome(false);
    setState(markWelcomeDismissed(userId));
  }, [userId]);

  const openWelcome = useCallback(() => {
    destroyActiveTour();
    setShowWelcome(true);
  }, []);

  return (
    <OnboardingContext.Provider
      value={{
        tours: TOURS,
        completedTours: state.completedTours,
        dismissedTours: state.dismissedTours,
        startTour,
        openWelcome,
        dismissWelcome
      }}
    >
      {children}
      {showWelcome && (
        <WelcomeDialog
          onStart={() => startTour("dashboard")}
          onStartQuickDemo={() => startTour("quick-demo")}
          onSkip={dismissWelcome}
        />
      )}
    </OnboardingContext.Provider>
  );
}
