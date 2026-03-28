/**
 * Session management using localStorage
 * Tracks active gym sessions (QR scan → 45min timer)
 */

export interface GymSession {
  gymId: string;
  gymName: string;
  gymLat: number;
  gymLng: number;
  startTime: number;      // Unix timestamp ms
  elapsedSeconds: number;  // How many seconds verified at gym
  isActive: boolean;
  isCompleted: boolean;
  lastGpsCheck: number;    // Last GPS check timestamp
}

const SESSION_KEY = "fitpledge_active_session";

/** Start a new gym session */
export function startSession(
  gymId: string,
  gymName: string,
  gymLat: number,
  gymLng: number
): GymSession {
  const session: GymSession = {
    gymId,
    gymName,
    gymLat,
    gymLng,
    startTime: Date.now(),
    elapsedSeconds: 0,
    isActive: true,
    isCompleted: false,
    lastGpsCheck: Date.now(),
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

/** Get active session from localStorage */
export function getActiveSession(): GymSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as GymSession;
    if (!session.isActive) return null;
    return session;
  } catch {
    return null;
  }
}

/** Update session elapsed time */
export function updateSessionTime(additionalSeconds: number): GymSession | null {
  const session = getActiveSession();
  if (!session) return null;
  session.elapsedSeconds += additionalSeconds;
  session.lastGpsCheck = Date.now();

  // Check if 45 minutes reached
  if (session.elapsedSeconds >= 45 * 60) {
    session.isCompleted = true;
  }

  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

/** Complete and end session */
export function completeSession(): GymSession | null {
  const session = getActiveSession();
  if (!session) return null;
  session.isActive = false;
  session.isCompleted = true;
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

/** Cancel session (user left gym or manually cancelled) */
export function cancelSession(): void {
  const session = getActiveSession();
  if (session) {
    session.isActive = false;
    session.isCompleted = false;
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

/** Clear session completely */
export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}
