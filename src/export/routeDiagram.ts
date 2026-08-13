import type { DayTimelineEntry, LatLng } from "../types";

interface DiagramOptions {
  title: string;
  entries: DayTimelineEntry[];
}

const WIDTH = 900;
const HEIGHT = 700;
const PADDING = 70;
const PLOT_TOP = 70;

function project(
  loc: LatLng,
  bounds: { minLat: number; latSpan: number; minLng: number; lngSpan: number },
  plotWidth: number,
  plotHeight: number
) {
  const x = PADDING + ((loc.lng - bounds.minLng) / bounds.lngSpan) * plotWidth;
  const y =
    PLOT_TOP +
    plotHeight -
    ((loc.lat - bounds.minLat) / bounds.latSpan) * plotHeight;
  return { x, y };
}

export function renderRouteDiagram({
  title,
  entries,
}: DiagramOptions): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "#1f2937";
  ctx.font = "bold 24px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(title, PADDING, 40);

  if (entries.length === 0) {
    ctx.font = "16px sans-serif";
    ctx.fillText("尚無路線資料，請先排出路線", PADDING, 80);
    return canvas;
  }

  const lats = entries.map((e) => e.location.lat);
  const lngs = entries.map((e) => e.location.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const bounds = {
    minLat,
    minLng,
    latSpan: Math.max(maxLat - minLat, 0.0005),
    lngSpan: Math.max(maxLng - minLng, 0.0005),
  };

  const plotHeight = HEIGHT - PLOT_TOP - PADDING;
  const plotWidth = WIDTH - PADDING * 2;
  const points = entries.map((e) =>
    project(e.location, bounds, plotWidth, plotHeight)
  );

  ctx.strokeStyle = "#2563eb";
  ctx.lineWidth = 2.5;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const arrowSize = 9;
    ctx.beginPath();
    ctx.moveTo(midX, midY);
    ctx.lineTo(
      midX - arrowSize * Math.cos(angle - Math.PI / 6),
      midY - arrowSize * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      midX - arrowSize * Math.cos(angle + Math.PI / 6),
      midY - arrowSize * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fillStyle = "#2563eb";
    ctx.fill();
  }

  entries.forEach((entry, i) => {
    const { x, y } = points[i];
    const isAcc = entry.kind === "accommodation";

    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fillStyle = isAcc ? "#1d4ed8" : "#dc2626";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), x, y);

    const labelY = y - 22 < PLOT_TOP ? y + 34 : y - 22;
    ctx.fillStyle = "#1f2937";
    ctx.font = "13px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(entry.label, x + 20, labelY);

    ctx.fillStyle = "#6b7280";
    ctx.font = "11px sans-serif";
    const timeLabel = entry.departure
      ? `抵達 ${entry.arrival} · 離開 ${entry.departure}`
      : `抵達 ${entry.arrival}`;
    ctx.fillText(timeLabel, x + 20, labelY + 16);
  });

  return canvas;
}

export function downloadCanvasAsPng(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, "image/png");
}
