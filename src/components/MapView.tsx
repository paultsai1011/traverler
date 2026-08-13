import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import type { LatLng } from "../types";

// Leaflet's own default-icon prototype gets cached with unresolved relative
// image paths before we can patch it (module init order), so we build our
// own default icon explicitly instead of relying on L.Icon.Default.
const defaultIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const TOKYO_CENTER: LatLng = { lat: 35.681236, lng: 139.767125 };

export interface MapStop {
  id: string;
  label: string;
  location: LatLng;
  kind: "accommodation" | "spot";
  order?: number;
}

interface MapViewProps {
  stops: MapStop[];
  routeGeometry?: LatLng[];
  onMapClick?: (location: LatLng) => void;
  center?: LatLng;
}

function numberedIcon(order: number, kind: "accommodation" | "spot") {
  const bg = kind === "accommodation" ? "#1d4ed8" : "#dc2626";
  return L.divIcon({
    className: "numbered-marker",
    html: `<div style="background:${bg};color:#fff;border-radius:50%;width:28px;height:28px;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px;border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,0.4);">${order}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function ClickHandler({
  onMapClick,
}: {
  onMapClick?: (location: LatLng) => void;
}) {
  useMapEvents({
    click(e) {
      onMapClick?.({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

export default function MapView({
  stops,
  routeGeometry,
  onMapClick,
  center,
}: MapViewProps) {
  const mapCenter = center ?? stops[0]?.location ?? TOKYO_CENTER;

  return (
    <MapContainer
      center={[mapCenter.lat, mapCenter.lng]}
      zoom={13}
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler onMapClick={onMapClick} />
      {stops.map((stop) => (
        <Marker
          key={stop.id}
          position={[stop.location.lat, stop.location.lng]}
          icon={
            stop.order !== undefined
              ? numberedIcon(stop.order, stop.kind)
              : defaultIcon
          }
        >
          <Popup>
            <strong>{stop.label}</strong>
            {stop.kind === "accommodation" ? " (住宿)" : ""}
          </Popup>
        </Marker>
      ))}
      {routeGeometry && routeGeometry.length > 1 && (
        <Polyline
          positions={routeGeometry.map((p) => [p.lat, p.lng])}
          pathOptions={{ color: "#2563eb", weight: 4, opacity: 0.7 }}
        />
      )}
    </MapContainer>
  );
}
