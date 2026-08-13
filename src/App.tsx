import { useEffect, useRef, useState } from "react";
import "./App.css";
import type { LatLng, Trip } from "./types";
import { createId, deleteTrip, listTrips, saveTrip } from "./storage/db";
import SpotList, { type PickTarget } from "./components/SpotList";
import TripEditor from "./components/TripEditor";
import MapView, { type MapStop } from "./components/MapView";
import ConfirmDialog, { type ConfirmRequest } from "./components/ConfirmDialog";
import PromptDialog, { type PromptRequest } from "./components/PromptDialog";

function makeNewTrip(name: string): Trip {
  const now = Date.now();
  return {
    id: createId(),
    name,
    spots: [],
    accommodations: [],
    days: [],
    createdAt: now,
    updatedAt: now,
  };
}

type Tab = "manage" | "plan";

function overviewStops(trip: Trip): MapStop[] {
  return [
    ...trip.accommodations.map((acc) => ({
      id: acc.id,
      label: acc.name,
      location: acc.location,
      kind: "accommodation" as const,
    })),
    ...trip.spots.map((spot) => ({
      id: spot.id,
      label: spot.name,
      location: spot.location,
      kind: "spot" as const,
    })),
  ];
}

export default function App() {
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("manage");
  const [pickTarget, setPickTarget] = useState<PickTarget | null>(null);
  const [pickedLocation, setPickedLocation] = useState<{
    target: PickTarget;
    location: LatLng;
  } | null>(null);
  const [viewedDayId, setViewedDayId] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<{
    orderedStops: MapStop[];
    geometry: LatLng[];
  } | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(
    null
  );
  const [promptRequest, setPromptRequest] = useState<PromptRequest | null>(
    null
  );

  function requestConfirm(message: string, onConfirm: () => void) {
    setConfirmRequest({ message, onConfirm });
  }

  function requestPrompt(
    message: string,
    defaultValue: string,
    onSubmit: (value: string) => void
  ) {
    setPromptRequest({ message, defaultValue, onSubmit });
  }

  const didInit = useRef(false);

  useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    listTrips().then((loaded) => {
      if (loaded.length === 0) {
        const first = makeNewTrip("我的日本行程");
        saveTrip(first);
        setTrips([first]);
        setActiveTripId(first.id);
      } else {
        setTrips(loaded);
        setActiveTripId(loaded[0].id);
      }
    });
  }, []);

  const trip = trips?.find((t) => t.id === activeTripId) ?? null;

  function updateTrip(next: Trip) {
    setTrips((prev) =>
      prev ? prev.map((t) => (t.id === next.id ? next : t)) : prev
    );
    saveTrip(next);
  }

  function handleAddTrip() {
    requestPrompt("新行程名稱", "新的日本行程", (name) => {
      const created = makeNewTrip(name);
      setTrips((prev) => (prev ? [created, ...prev] : [created]));
      saveTrip(created);
      setActiveTripId(created.id);
      setViewedDayId(null);
      setActiveRoute(null);
    });
  }

  function handleDeleteTrip() {
    if (!trip) return;
    requestConfirm(
      `確定要刪除行程「${trip.name}」嗎？此操作無法復原。`,
      async () => {
        await deleteTrip(trip.id);
        setTrips((prev) => {
          const next = (prev ?? []).filter((t) => t.id !== trip.id);
          setActiveTripId(next[0]?.id ?? null);
          return next;
        });
        setViewedDayId(null);
        setActiveRoute(null);
      }
    );
  }

  function handleRequestPickLocation(target: PickTarget) {
    setPickTarget(target);
  }

  function handleMapClick(location: LatLng) {
    if (!pickTarget) return;
    setPickedLocation({ target: pickTarget, location });
    setPickTarget(null);
  }

  if (!trips || !trip) {
    return (
      <div className="app-loading">
        <p>載入中…</p>
      </div>
    );
  }

  const stops = activeRoute ? activeRoute.orderedStops : overviewStops(trip);
  const geometry = activeRoute ? activeRoute.geometry : undefined;

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>Traverler</h1>
        <div className="trip-switcher">
          <select
            value={trip.id}
            onChange={(e) => {
              setActiveTripId(e.target.value);
              setViewedDayId(null);
              setActiveRoute(null);
            }}
          >
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <button type="button" onClick={handleAddTrip}>
            + 新行程
          </button>
          <button type="button" className="btn-delete" onClick={handleDeleteTrip}>
            🗑️ 刪除行程
          </button>
        </div>
      </header>

      <div className="app-body">
        <aside className="app-sidebar">
          <nav className="tab-bar">
            <button
              type="button"
              className={tab === "manage" ? "active" : ""}
              onClick={() => setTab("manage")}
            >
              景點/住宿管理
            </button>
            <button
              type="button"
              className={tab === "plan" ? "active" : ""}
              onClick={() => setTab("plan")}
            >
              行程規劃
            </button>
          </nav>

          {pickTarget && (
            <p className="picking-hint">
              請在右側地圖上點選{pickTarget === "spot" ? "景點" : "住宿"}位置
            </p>
          )}

          {tab === "manage" ? (
            <SpotList
              spots={trip.spots}
              accommodations={trip.accommodations}
              onSpotsChange={(spots) => updateTrip({ ...trip, spots })}
              onAccommodationsChange={(accommodations) =>
                updateTrip({ ...trip, accommodations })
              }
              pickedLocation={pickedLocation}
              onConsumePickedLocation={() => setPickedLocation(null)}
              onRequestPickLocation={handleRequestPickLocation}
              activePickTarget={pickTarget}
              onRequestConfirm={requestConfirm}
            />
          ) : (
            <TripEditor
              trip={trip}
              onTripChange={updateTrip}
              viewedDayId={viewedDayId}
              onViewDay={setViewedDayId}
              onRouteComputed={setActiveRoute}
              onRequestConfirm={requestConfirm}
            />
          )}
        </aside>

        <main className="app-map">
          <MapView stops={stops} routeGeometry={geometry} onMapClick={handleMapClick} />
        </main>
      </div>

      <ConfirmDialog
        request={confirmRequest}
        onClose={() => setConfirmRequest(null)}
      />
      <PromptDialog
        request={promptRequest}
        onClose={() => setPromptRequest(null)}
      />
    </div>
  );
}
