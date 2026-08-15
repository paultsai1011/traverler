import type { Accommodation, Day, LatLng, Spot, Trip } from "../types";
import { createId } from "../storage/db";
import DayPlanner from "./DayPlanner";
import type { MapStop } from "./MapView";
import { exportTripToExcel } from "../export/excelExport";

interface TripEditorProps {
  trip: Trip;
  onTripChange: (trip: Trip) => void;
  viewedDayId: string | null;
  onViewDay: (dayId: string | null) => void;
  onRouteComputed: (
    result: { orderedStops: MapStop[]; geometry: LatLng[] } | null
  ) => void;
  onRequestConfirm: (message: string, onConfirm: () => void) => void;
}

function AccommodationSelect({
  accommodations,
  value,
  onChange,
  allowNone,
}: {
  accommodations: Accommodation[];
  value: string | null;
  onChange: (id: string | null) => void;
  allowNone?: boolean;
}) {
  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
    >
      {allowNone && <option value="">（同起點住宿）</option>}
      {!allowNone && <option value="">請選擇住宿</option>}
      {accommodations.map((acc) => (
        <option key={acc.id} value={acc.id}>
          {acc.isAirport ? "✈️ " : ""}
          {acc.name}
        </option>
      ))}
    </select>
  );
}

function makeDefaultDay(index: number, accommodations: Accommodation[]): Day {
  // Day 1 naturally starts from wherever the flight lands, if an airport
  // has been set up; later days default to a regular hotel instead.
  const airport = accommodations.find((a) => a.isAirport);
  const firstHotel = accommodations.find((a) => !a.isAirport);
  const defaultAccId =
    index === 0
      ? airport?.id ?? firstHotel?.id ?? accommodations[0]?.id ?? null
      : firstHotel?.id ?? accommodations[0]?.id ?? null;
  return {
    id: createId(),
    label: `Day ${index + 1}`,
    startTime: "09:00",
    endTime: "18:00",
    startAccommodationId: defaultAccId,
    endAccommodationId: null,
    spotIds: [],
    travelMode: "car",
  };
}

export default function TripEditor({
  trip,
  onTripChange,
  viewedDayId,
  onViewDay,
  onRouteComputed,
  onRequestConfirm,
}: TripEditorProps) {
  function updateDay(updated: Day) {
    onTripChange({
      ...trip,
      days: trip.days.map((d) => (d.id === updated.id ? updated : d)),
    });
  }

  function toggleSuggestedSpot(dayId: string, spot: Spot, checked: boolean) {
    const spotExists = trip.spots.some((s) => s.id === spot.id);
    onTripChange({
      ...trip,
      spots: spotExists ? trip.spots : [...trip.spots, spot],
      days: trip.days.map((d) => {
        if (d.id !== dayId) return d;
        const alreadySelected = d.spotIds.includes(spot.id);
        if (checked === alreadySelected) return d;
        return {
          ...d,
          spotIds: checked
            ? [...d.spotIds, spot.id]
            : d.spotIds.filter((id) => id !== spot.id),
        };
      }),
    });
  }

  function addDay() {
    const day = makeDefaultDay(trip.days.length, trip.accommodations);
    onTripChange({ ...trip, days: [...trip.days, day] });
    onViewDay(day.id);
  }

  function deleteDay(id: string, label: string) {
    onRequestConfirm(`確定要刪除「${label}」嗎？此操作無法復原。`, () => {
      onTripChange({ ...trip, days: trip.days.filter((d) => d.id !== id) });
      if (viewedDayId === id) {
        onViewDay(null);
        onRouteComputed(null);
      }
    });
  }

  function deleteAllDays() {
    onRequestConfirm(
      `確定要刪除全部 ${trip.days.length} 天的行程嗎？此操作無法復原。`,
      () => {
        onTripChange({ ...trip, days: [] });
        onViewDay(null);
        onRouteComputed(null);
      }
    );
  }

  return (
    <div className="trip-editor">
      <div className="form-row">
        <h3>行程天數</h3>
        <button type="button" onClick={addDay}>
          + 新增一天
        </button>
        <button
          type="button"
          onClick={() => exportTripToExcel(trip)}
          disabled={trip.days.length === 0}
        >
          匯出 Excel
        </button>
        {trip.days.length > 0 && (
          <button type="button" className="btn-delete" onClick={deleteAllDays}>
            🗑️ 清空全部
          </button>
        )}
      </div>

      {trip.days.length === 0 && (
        <p className="muted">尚未建立任何天數，請先新增一天</p>
      )}

      <ul className="day-list">
        {trip.days.map((day) => {
          const isOpen = viewedDayId === day.id;
          return (
            <li key={day.id} className={isOpen ? "day-card open" : "day-card"}>
              <div
                className="day-card-header"
                onClick={() => {
                  onViewDay(isOpen ? null : day.id);
                  if (isOpen) onRouteComputed(null);
                }}
              >
                <span className="expand-arrow">▶</span>
                <strong>{day.label}</strong>
                <span className="muted">
                  {day.startTime}–{day.endTime} · {day.spotIds.length} 個景點
                </span>
                <button
                  type="button"
                  className="btn-delete"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteDay(day.id, day.label);
                  }}
                >
                  🗑️ 刪除
                </button>
              </div>

              {isOpen && (
                <div className="day-card-body">
                  <div className="form-row">
                    <label>
                      標籤
                      <input
                        type="text"
                        value={day.label}
                        onChange={(e) =>
                          updateDay({ ...day, label: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      日期
                      <input
                        type="date"
                        value={day.date ?? ""}
                        onChange={(e) =>
                          updateDay({ ...day, date: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <div className="form-row">
                    <label>
                      開始時間
                      <input
                        type="time"
                        value={day.startTime}
                        onChange={(e) =>
                          updateDay({ ...day, startTime: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      結束時間
                      <input
                        type="time"
                        value={day.endTime}
                        onChange={(e) =>
                          updateDay({ ...day, endTime: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <div className="form-row">
                    <label>
                      起點住宿
                      <AccommodationSelect
                        accommodations={trip.accommodations}
                        value={day.startAccommodationId}
                        onChange={(id) =>
                          updateDay({ ...day, startAccommodationId: id })
                        }
                      />
                    </label>
                    <label>
                      終點住宿
                      <AccommodationSelect
                        accommodations={trip.accommodations}
                        value={day.endAccommodationId}
                        onChange={(id) =>
                          updateDay({ ...day, endAccommodationId: id })
                        }
                        allowNone
                      />
                    </label>
                  </div>

                  <DayPlanner
                    day={day}
                    spots={trip.spots}
                    accommodations={trip.accommodations}
                    onDayChange={updateDay}
                    onToggleSuggestion={(spot, checked) =>
                      toggleSuggestedSpot(day.id, spot, checked)
                    }
                    onRouteComputed={onRouteComputed}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
