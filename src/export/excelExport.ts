// Only ever WRITES workbooks generated from our own in-app data — never
// parses external/untrusted .xlsx input — so the known xlsx package CVEs
// (prototype pollution / ReDoS in the parser) don't apply to this code path.
import * as XLSX from "xlsx";
import type { Day, Trip } from "../types";
import { CATEGORY_LABELS } from "../data/defaultDurations";
import { AUDIENCE_LABELS } from "../data/audienceTags";

function sanitizeSheetName(name: string, usedNames: Set<string>): string {
  const base = name.replace(/[\\/*?:[\]]/g, "").slice(0, 28) || "Day";
  let candidate = base;
  let i = 2;
  while (usedNames.has(candidate)) {
    candidate = `${base}(${i++})`;
  }
  usedNames.add(candidate);
  return candidate;
}

function buildOverviewRows(trip: Trip) {
  return trip.days.map((day, i) => {
    const start = trip.accommodations.find(
      (a) => a.id === day.startAccommodationId
    );
    const end = day.endAccommodationId
      ? trip.accommodations.find((a) => a.id === day.endAccommodationId)
      : start;
    return {
      天數: day.label || `Day ${i + 1}`,
      日期: day.date ?? "",
      開始時間: day.startTime,
      結束時間: day.endTime,
      起點住宿: start?.name ?? "",
      終點住宿: end?.name ?? "",
      交通方式: day.travelMode === "car" ? "自駕" : "大眾運輸",
      景點數: day.spotIds.length,
    };
  });
}

function audienceLabel(spot: Trip["spots"][number] | undefined): string {
  if (!spot?.audienceTags?.length) return "";
  return spot.audienceTags.map((t) => AUDIENCE_LABELS[t]).join("、");
}

function buildDaySheetRows(day: Day, trip: Trip) {
  if (day.computedTimeline && day.computedTimeline.length > 0) {
    return day.computedTimeline.map((entry, i) => ({
      順序: i + 1,
      名稱: entry.label,
      類型: entry.kind === "accommodation" ? "住宿" : "景點",
      抵達時間: entry.arrival,
      離開時間: entry.departure ?? "",
      "交通時間(分)": entry.travelFromPrevMinutes,
      適合對象: audienceLabel(trip.spots.find((s) => s.id === entry.id)),
    }));
  }
  return day.spotIds.map((id, i) => {
    const spot = trip.spots.find((s) => s.id === id);
    return {
      順序: i + 1,
      名稱: spot?.name ?? "(未知景點)",
      類型: spot ? CATEGORY_LABELS[spot.category] : "",
      抵達時間: "(尚未排序)",
      離開時間: "",
      "交通時間(分)": "",
      適合對象: audienceLabel(spot),
    };
  });
}

export function exportTripToExcel(trip: Trip) {
  const wb = XLSX.utils.book_new();
  const overviewSheet = XLSX.utils.json_to_sheet(buildOverviewRows(trip));
  XLSX.utils.book_append_sheet(wb, overviewSheet, "總覽");

  const usedNames = new Set<string>(["總覽"]);
  trip.days.forEach((day, i) => {
    const rows = buildDaySheetRows(day, trip);
    const sheet = XLSX.utils.json_to_sheet(rows);
    const name = sanitizeSheetName(day.label || `Day ${i + 1}`, usedNames);
    XLSX.utils.book_append_sheet(wb, sheet, name);
  });

  XLSX.writeFile(wb, `${trip.name || "行程"}.xlsx`);
}
