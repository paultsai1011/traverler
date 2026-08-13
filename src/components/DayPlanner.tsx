import { useState } from "react";
import type { Accommodation, Day, DayTimelineEntry, LatLng, Spot } from "../types";
import {
  fetchDrivingDurationMatrix,
  fetchDrivingRoute,
  fetchStraightLineDurationMatrix,
} from "../routing/osrm";
import { optimizeDayRoute } from "../routing/optimize";
import { googleMapsTransitUrl } from "../routing/transitLink";
import TravelModeToggle from "./TravelModeToggle";
import SuggestSpots from "./SuggestSpots";
import type { MapStop } from "./MapView";
import { downloadCanvasAsPng, renderRouteDiagram } from "../export/routeDiagram";

interface DayPlannerProps {
  day: Day;
  spots: Spot[];
  accommodations: Accommodation[];
  onDayChange: (day: Day) => void;
  onToggleSuggestion: (spot: Spot, checked: boolean) => void;
  onRouteComputed: (
    result: { orderedStops: MapStop[]; geometry: LatLng[] } | null
  ) => void;
}

function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function formatMinutesToTime(totalMinutes: number): string {
  const m = Math.round(totalMinutes) % (24 * 60);
  const wrapped = m < 0 ? m + 24 * 60 : m;
  const h = Math.floor(wrapped / 60);
  const min = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export default function DayPlanner({
  day,
  spots,
  accommodations,
  onDayChange,
  onToggleSuggestion,
  onRouteComputed,
}: DayPlannerProps) {
  const [optimizing, setOptimizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const startAcc = accommodations.find(
    (a) => a.id === day.startAccommodationId
  );
  // No end accommodation selected means "同起點住宿" (return to the start) —
  // it is NOT an open-ended route with no fixed end point.
  const endAcc = day.endAccommodationId
    ? accommodations.find((a) => a.id === day.endAccommodationId)
    : startAcc;

  function toggleSpot(spotId: string) {
    const selected = day.spotIds.includes(spotId)
      ? day.spotIds.filter((id) => id !== spotId)
      : [...day.spotIds, spotId];
    onDayChange({
      ...day,
      spotIds: selected,
      orderedSpotIds: undefined,
      computedTimeline: undefined,
    });
    onRouteComputed(null);
    setWarning(null);
  }

  async function handleOptimize() {
    setError(null);
    if (!startAcc) {
      setError("請先在上方選擇當天的起點住宿");
      return;
    }
    const selectedSpots = spots.filter((s) => day.spotIds.includes(s.id));
    if (selectedSpots.length === 0) {
      setError("請至少勾選一個景點");
      return;
    }

    setOptimizing(true);
    try {
      const points: LatLng[] = [
        startAcc.location,
        ...selectedSpots.map((s) => s.location),
        ...(endAcc ? [endAcc.location] : []),
      ];
      const startIndex = 0;
      const endIndex = endAcc ? points.length - 1 : null;
      const visitIndices = selectedSpots.map((_, i) => i + 1);

      const matrix =
        day.travelMode === "car"
          ? await fetchDrivingDurationMatrix(points)
          : fetchStraightLineDurationMatrix(points);

      const { order } = optimizeDayRoute({
        durations: matrix.durations,
        startIndex,
        endIndex,
        visitIndices,
      });

      const orderedSpotIds = order
        .filter((idx) => idx !== startIndex && idx !== endIndex)
        .map((idx) => selectedSpots[idx - 1].id);

      const orderedPoints = order.map((idx) => points[idx]);

      let geometry: LatLng[] = orderedPoints;
      if (day.travelMode === "car") {
        try {
          const route = await fetchDrivingRoute(orderedPoints);
          geometry = route.coordinates;
        } catch {
          geometry = orderedPoints;
        }
      }

      const mapStops: MapStop[] = order.map((idx, i) => {
        if (idx === startIndex) {
          return {
            // Suffixed so the start/end markers stay unique even when the
            // end accommodation defaults to the same one as the start.
            id: `${startAcc.id}-start`,
            label: startAcc.name,
            location: startAcc.location,
            kind: "accommodation",
            order: i + 1,
          };
        }
        if (endAcc && idx === endIndex) {
          return {
            id: `${endAcc.id}-end`,
            label: endAcc.name,
            location: endAcc.location,
            kind: "accommodation",
            order: i + 1,
          };
        }
        const spot = selectedSpots[idx - 1];
        return {
          id: spot.id,
          label: spot.name,
          location: spot.location,
          kind: "spot",
          order: i + 1,
        };
      });
      onRouteComputed({ orderedStops: mapStops, geometry });

      let currentMinutes = parseTimeToMinutes(day.startTime);
      const entries: DayTimelineEntry[] = [];
      for (let i = 0; i < order.length; i++) {
        const idx = order[i];
        const prevIdx = i > 0 ? order[i - 1] : null;
        const travelSeconds =
          prevIdx !== null ? matrix.durations[prevIdx][idx] : 0;
        const travelMinutes = travelSeconds / 60;
        if (i > 0) currentMinutes += travelMinutes;
        const arrival = formatMinutesToTime(currentMinutes);

        let label: string;
        let kind: "accommodation" | "spot";
        let departure: string | null;
        if (idx === startIndex) {
          label = startAcc.name;
          kind = "accommodation";
          departure = arrival;
        } else if (endAcc && idx === endIndex) {
          label = endAcc.name;
          kind = "accommodation";
          departure = null;
        } else {
          const spot = selectedSpots[idx - 1];
          label = spot.name;
          kind = "spot";
          currentMinutes += spot.stayMinutes;
          departure = formatMinutesToTime(currentMinutes);
        }

        entries.push({
          id: mapStops[i].id,
          kind,
          label,
          location: points[idx],
          arrival,
          departure,
          travelFromPrevMinutes: Math.round(travelMinutes),
        });
      }

      onDayChange({
        ...day,
        orderedSpotIds,
        computedTimeline: entries,
      });

      const endLimit = parseTimeToMinutes(day.endTime);
      if (currentMinutes > endLimit) {
        const overMinutes = Math.round(currentMinutes - endLimit);
        setWarning(
          `目前排程會在 ${formatMinutesToTime(
            currentMinutes
          )} 結束，超過設定的結束時間 ${day.endTime}（多 ${overMinutes} 分鐘），建議刪減景點或延後結束時間。`
        );
      } else {
        setWarning(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "路線計算失敗，請稍後再試");
    } finally {
      setOptimizing(false);
    }
  }

  const timeline = day.computedTimeline ?? [];

  function handleExportDiagram() {
    const canvas = renderRouteDiagram({ title: day.label, entries: timeline });
    downloadCanvasAsPng(canvas, `${day.label || "Day"}-路線圖.png`);
  }

  return (
    <div className="day-planner">
      <div className="form-row">
        <TravelModeToggle
          value={day.travelMode}
          onChange={(mode) => onDayChange({ ...day, travelMode: mode })}
        />
      </div>

      <SuggestSpots
        existingSpots={spots}
        selectedSpotIds={day.spotIds}
        centerHint={startAcc?.location}
        onToggleSuggestion={onToggleSuggestion}
      />

      <div className="spot-picker">
        <h4>今天要去的景點</h4>
        {spots.length === 0 && (
          <p className="muted">請先到「景點/住宿管理」新增景點，或用上方自動建議</p>
        )}
        <ul className="checkbox-list">
          {spots.map((spot) => (
            <li key={spot.id}>
              <label>
                <input
                  type="checkbox"
                  checked={day.spotIds.includes(spot.id)}
                  onChange={() => toggleSpot(spot.id)}
                />
                {spot.name}
                <span className="muted"> ({spot.stayMinutes} 分)</span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        onClick={handleOptimize}
        disabled={optimizing || !startAcc || day.spotIds.length === 0}
      >
        {optimizing ? "排序中…" : "一鍵排出最佳路線"}
      </button>
      {!optimizing && (!startAcc || day.spotIds.length === 0) && (
        <p className="hint-error">
          {!startAcc
            ? "請先在上方選擇當天的起點住宿"
            : "請先在下方勾選景點（或用上方自動建議景點加入）才能排路線"}
        </p>
      )}
      {error && <p className="hint-error">{error}</p>}
      {warning && <p className="hint-warning">⚠ {warning}</p>}

      {timeline.length > 0 && (
        <button type="button" onClick={handleExportDiagram}>
          匯出路線圖 (PNG)
        </button>
      )}

      {timeline.length > 0 && (
        <ol className="timeline">
          {timeline.map((entry, i) => {
            const prev = i > 0 ? timeline[i - 1] : null;
            return (
              <li key={`${entry.id}-${i}`}>
                <div className="timeline-row">
                  <span className="timeline-badge">{i + 1}</span>
                  <div>
                    <strong>{entry.label}</strong>{" "}
                    <span className="muted">
                      {entry.kind === "accommodation" ? "(住宿)" : ""}
                    </span>
                    <div className="muted">
                      抵達 {entry.arrival}
                      {entry.departure && entry.departure !== entry.arrival
                        ? ` · 離開 ${entry.departure}`
                        : ""}
                      {i > 0 && ` · 交通約 ${entry.travelFromPrevMinutes} 分`}
                    </div>
                    {day.travelMode === "transit" && prev && (
                      <a
                        href={googleMapsTransitUrl(prev.location, entry.location)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        查看轉乘路線 →
                      </a>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
