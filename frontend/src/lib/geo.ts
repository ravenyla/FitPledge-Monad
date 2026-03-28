/**
 * GPS utility functions for FitPledge
 * Haversine formula for distance, geolocation wrappers
 */

const EARTH_RADIUS_METERS = 6371000;

/** Convert degrees to radians */
function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Calculate distance between two GPS coordinates in meters (Haversine) */
export function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/** Check if user position is within given radius of gym */
export function isWithinRadius(
  userLat: number,
  userLng: number,
  gymLat: number,
  gymLng: number,
  radiusMeters: number = 200
): boolean {
  return calculateDistance(userLat, userLng, gymLat, gymLng) <= radiusMeters;
}

/** Get current GPS position as a Promise */
export function getCurrentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation desteklenmiyor"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    });
  });
}

/** Start watching position continuously, returns watchId */
export function watchPosition(
  onPosition: (pos: GeolocationPosition) => void,
  onError: (err: GeolocationPositionError) => void
): number {
  return navigator.geolocation.watchPosition(onPosition, onError, {
    enableHighAccuracy: true,
    timeout: 15000,
    maximumAge: 5000,
  });
}

/** Stop watching position */
export function stopWatching(watchId: number): void {
  navigator.geolocation.clearWatch(watchId);
}

/** Check if GPS accuracy is suspiciously low (possible mock location) */
export function isSuspiciousAccuracy(accuracy: number): boolean {
  // accuracy > 100 meters is suspicious for a real GPS
  return accuracy > 100;
}

/** GYM_RADIUS in meters */
export const GYM_RADIUS = 300;

/** REQUIRED_MINUTES for check-in */
export const REQUIRED_MINUTES = 45;
