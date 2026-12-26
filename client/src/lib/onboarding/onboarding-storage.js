const STORAGE_PREFIX = "twintrace_onboarding_v1";

function storageKey(userId) {
  return `${STORAGE_PREFIX}:${userId || "anonymous"}`;
}

const DEFAULT_STATE = {
  welcomeDismissed: false,
  welcomeCompleted: false,
  completedTours: [],
  dismissedTours: [],
  lastVersionSeen: "1.0.0"
};

export function loadOnboardingState(userId) {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    return {
      welcomeDismissed: Boolean(parsed.welcomeDismissed),
      welcomeCompleted: Boolean(parsed.welcomeCompleted),
      completedTours: Array.isArray(parsed.completedTours) ? parsed.completedTours : [],
      dismissedTours: Array.isArray(parsed.dismissedTours) ? parsed.dismissedTours : [],
      lastVersionSeen: parsed.lastVersionSeen || "1.0.0"
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveOnboardingState(userId, nextState) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(nextState));
  } catch {
    /* Graceful fallback when storage is unavailable */
  }
}

export function markTourCompleted(userId, tourId) {
  const state = loadOnboardingState(userId);
  const completed = state.completedTours.includes(tourId)
    ? state.completedTours
    : [...state.completedTours, tourId];
  const dismissed = state.dismissedTours.filter((id) => id !== tourId);
  const next = {
    ...state,
    welcomeCompleted: tourId === "dashboard" ? true : state.welcomeCompleted,
    completedTours: completed,
    dismissedTours: dismissed
  };
  saveOnboardingState(userId, next);
  return next;
}

export function markTourDismissed(userId, tourId) {
  const state = loadOnboardingState(userId);
  const dismissed = state.dismissedTours.includes(tourId)
    ? state.dismissedTours
    : [...state.dismissedTours, tourId];
  const next = {
    ...state,
    welcomeDismissed: tourId === "welcome" || tourId === "dashboard" ? true : state.welcomeDismissed,
    dismissedTours: dismissed
  };
  saveOnboardingState(userId, next);
  return next;
}

export function markWelcomeDismissed(userId) {
  const state = loadOnboardingState(userId);
  const next = { ...state, welcomeDismissed: true };
  saveOnboardingState(userId, next);
  return next;
}
