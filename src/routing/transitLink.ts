import type { LatLng } from "../types";

/** Opens Google Maps transit directions between two points in a new tab. */
export function googleMapsTransitUrl(from: LatLng, to: LatLng): string {
  const params = new URLSearchParams({
    api: "1",
    origin: `${from.lat},${from.lng}`,
    destination: `${to.lat},${to.lng}`,
    travelmode: "transit",
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** Opens Yahoo!乗換案内 transit directions between two points in a new tab. */
export function yahooTransitUrl(from: LatLng, to: LatLng): string {
  const params = new URLSearchParams({
    flatlon: `${from.lat},${from.lng}`,
    tlatlon: `${to.lat},${to.lng}`,
  });
  return `https://transit.yahoo.co.jp/search/result?${params.toString()}`;
}
