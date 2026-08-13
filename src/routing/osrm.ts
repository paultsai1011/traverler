import type { LatLng } from "../types";

const OSRM_BASE = "https://router.project-osrm.org";

/**
 * OSRM demo server: fine for personal/light use. For heavy or production use,
 * self-host OSRM with a Japan OSM extract instead (see project plan notes).
 */

export interface DurationMatrix {
  /** durations[i][j] = seconds to travel from point i to point j */
  durations: number[][];
}

function toCoordString(points: LatLng[]): string {
  return points.map((p) => `${p.lng},${p.lat}`).join(";");
}

export async function fetchDrivingDurationMatrix(
  points: LatLng[]
): Promise<DurationMatrix> {
  if (points.length < 2) {
    return { durations: points.map(() => points.map(() => 0)) };
  }
  const coords = toCoordString(points);
  const url = `${OSRM_BASE}/table/v1/driving/${coords}?annotations=duration`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`OSRM table request failed: ${res.status}`);
  }
  const data = await res.json();
  if (data.code !== "Ok") {
    throw new Error(`OSRM table error: ${data.code}`);
  }
  return { durations: data.durations as number[][] };
}

export interface RouteGeometry {
  coordinates: LatLng[];
  durationSeconds: number;
  distanceMeters: number;
}

export async function fetchDrivingRoute(
  orderedPoints: LatLng[]
): Promise<RouteGeometry> {
  if (orderedPoints.length < 2) {
    return { coordinates: orderedPoints, durationSeconds: 0, distanceMeters: 0 };
  }
  const coords = toCoordString(orderedPoints);
  const url = `${OSRM_BASE}/route/v1/driving/${coords}?overview=full&geometries=geojson`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`OSRM route request failed: ${res.status}`);
  }
  const data = await res.json();
  if (data.code !== "Ok" || !data.routes?.length) {
    throw new Error(`OSRM route error: ${data.code}`);
  }
  const route = data.routes[0];
  const coordinates: LatLng[] = route.geometry.coordinates.map(
    ([lng, lat]: [number, number]) => ({ lat, lng })
  );
  return {
    coordinates,
    durationSeconds: route.duration,
    distanceMeters: route.distance,
  };
}

const EARTH_RADIUS_M = 6371000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

// Effective average speed for urban Japan public transit (train/bus + walking
// + waiting/transfers combined), used only as a rough ordering/estimate proxy —
// not a real timetable. ~20km/h blends fast trains between stations with slow
// walk+wait overhead at each end.
const TRANSIT_EFFECTIVE_SPEED_MPS = 20000 / 3600;

export function fetchStraightLineDurationMatrix(points: LatLng[]): DurationMatrix {
  const durations = points.map((a) =>
    points.map((b) => haversineMeters(a, b) / TRANSIT_EFFECTIVE_SPEED_MPS)
  );
  return { durations };
}
