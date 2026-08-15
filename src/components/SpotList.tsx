import { useEffect, useState } from "react";
import type { Accommodation, LatLng, Spot, SpotCategory } from "../types";
import { createId } from "../storage/db";
import {
  reverseGeocode,
  searchAddress,
  type GeocodeResult,
} from "../routing/geocode";
import { CATEGORY_LABELS, DEFAULT_STAY_MINUTES } from "../data/defaultDurations";
import { AUDIENCE_LABELS } from "../data/audienceTags";

export type PickTarget = "spot" | "accommodation";

interface PickedLocation {
  target: PickTarget;
  location: LatLng;
}

interface SpotListProps {
  spots: Spot[];
  accommodations: Accommodation[];
  onSpotsChange: (spots: Spot[]) => void;
  onAccommodationsChange: (accommodations: Accommodation[]) => void;
  pickedLocation: PickedLocation | null;
  onConsumePickedLocation: () => void;
  onRequestPickLocation: (target: PickTarget) => void;
  activePickTarget: PickTarget | null;
  onRequestConfirm: (message: string, onConfirm: () => void) => void;
}

function AddressSearchField({
  onSelect,
}: {
  onSelect: (result: GeocodeResult) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch() {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const found = await searchAddress(query);
      setResults(found);
      if (found.length === 0) setError("找不到符合的地點");
    } catch {
      setError("搜尋失敗，請稍後再試");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="address-search">
      <div className="address-search-row">
        <input
          type="text"
          placeholder="輸入關鍵字或地址搜尋（例如：清水寺）"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSearch();
            }
          }}
        />
        <button type="button" onClick={handleSearch} disabled={loading}>
          {loading ? "搜尋中…" : "搜尋"}
        </button>
      </div>
      {error && <p className="hint-error">{error}</p>}
      {results.length > 0 && (
        <ul className="address-results">
          {results.map((r, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => {
                  onSelect(r);
                  setResults([]);
                  setQuery(r.displayName);
                }}
              >
                {r.displayName}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BulkDeleteButton({
  count,
  label,
  onRequestConfirm,
  onConfirm,
}: {
  count: number;
  label: string;
  onRequestConfirm: (message: string, onConfirm: () => void) => void;
  onConfirm: () => void;
}) {
  if (count === 0) return null;
  return (
    <button
      type="button"
      className="btn-delete"
      onClick={() =>
        onRequestConfirm(
          `確定要刪除全部 ${count} 個${label}嗎？此操作無法復原。`,
          onConfirm
        )
      }
    >
      🗑️ 清空全部
    </button>
  );
}

function AccommodationForm({
  accommodations,
  onAccommodationsChange,
  pickedLocation,
  onConsumePickedLocation,
  onRequestPickLocation,
  activePickTarget,
  onRequestConfirm,
}: Pick<
  SpotListProps,
  | "accommodations"
  | "onAccommodationsChange"
  | "pickedLocation"
  | "onConsumePickedLocation"
  | "onRequestPickLocation"
  | "activePickTarget"
  | "onRequestConfirm"
>) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState<LatLng | null>(null);
  const [isAirport, setIsAirport] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [resolvingName, setResolvingName] = useState(false);

  useEffect(() => {
    if (pickedLocation && pickedLocation.target === "accommodation") {
      const loc = pickedLocation.location;
      setLocation(loc);
      onConsumePickedLocation();
      setResolvingName(true);
      reverseGeocode(loc)
        .then((result) => {
          setName(result?.shortName ?? "自訂住宿位置");
          setAddress(result?.displayName ?? "");
        })
        .catch(() => setName("自訂住宿位置"))
        .finally(() => setResolvingName(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedLocation]);

  function resetForm() {
    setName("");
    setAddress("");
    setLocation(null);
    setIsAirport(false);
    setEditingId(null);
  }

  function handleSubmit() {
    if (!name.trim() || !location) return;
    if (editingId) {
      onAccommodationsChange(
        accommodations.map((a) =>
          a.id === editingId ? { ...a, name, address, location, isAirport } : a
        )
      );
    } else {
      const newAcc: Accommodation = {
        id: createId(),
        name,
        address,
        location,
        isAirport,
      };
      onAccommodationsChange([...accommodations, newAcc]);
    }
    resetForm();
  }

  function handleEdit(acc: Accommodation) {
    setEditingId(acc.id);
    setName(acc.name);
    setAddress(acc.address ?? "");
    setLocation(acc.location);
    setIsAirport(acc.isAirport ?? false);
  }

  function handleDelete(id: string, name: string) {
    onRequestConfirm(`確定要刪除住宿「${name}」嗎？此操作無法復原。`, () => {
      onAccommodationsChange(accommodations.filter((a) => a.id !== id));
      if (editingId === id) resetForm();
    });
  }

  return (
    <div className="panel-section">
      <div className="form-row panel-section-header">
        <h3>住宿地點</h3>
        <BulkDeleteButton
          count={accommodations.length}
          label="住宿地點"
          onRequestConfirm={onRequestConfirm}
          onConfirm={() => {
            onAccommodationsChange([]);
            resetForm();
          }}
        />
      </div>
      <ul className="entity-list">
        {accommodations.map((acc) => (
          <li key={acc.id} className={editingId === acc.id ? "editing" : ""}>
            <span>
              <strong>
                {acc.isAirport ? "✈️ " : ""}
                {acc.name}
              </strong>
              {acc.address && <span className="muted"> · {acc.address}</span>}
            </span>
            <span className="entity-actions">
              <button
                type="button"
                className="btn-edit"
                onClick={() => handleEdit(acc)}
              >
                ✏️ 編輯
              </button>
              <button
                type="button"
                className="btn-delete"
                onClick={() => handleDelete(acc.id, acc.name)}
              >
                🗑️ 刪除
              </button>
            </span>
          </li>
        ))}
        {accommodations.length === 0 && (
          <li className="muted">尚未新增住宿地點</li>
        )}
      </ul>

      <div className={editingId ? "form-box editing" : "form-box"}>
        {editingId && (
          <>
            <p className="editing-banner">✏️ 正在編輯這個住宿地點</p>
            <input
              type="text"
              placeholder="住宿名稱"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </>
        )}
        <AddressSearchField
          onSelect={(r) => {
            setAddress(r.displayName);
            setLocation(r.location);
            setName(r.displayName.split(",")[0].trim());
          }}
        />
        <div className="form-row">
          <button
            type="button"
            className={activePickTarget === "accommodation" ? "active" : ""}
            onClick={() => onRequestPickLocation("accommodation")}
          >
            {activePickTarget === "accommodation"
              ? "請在地圖上點選位置…"
              : "或在地圖上點選位置"}
          </button>
        </div>
        {resolvingName && <p className="muted">正在查詢地點名稱…</p>}
        {!resolvingName && location && (
          <p className="muted">
            將新增：<strong>{name || "未命名地點"}</strong> ·{" "}
            {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
          </p>
        )}
        <label className="checkbox-inline">
          <input
            type="checkbox"
            checked={isAirport}
            onChange={(e) => setIsAirport(e.target.checked)}
          />
          ✈️ 這是機場（入境/出境用）
        </label>
        <div className="form-row">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!name.trim() || !location || resolvingName}
          >
            {editingId ? "儲存修改" : "新增住宿"}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm}>
              取消
            </button>
          )}
        </div>
        {!resolvingName && !location && (
          <p className="hint-error">請搜尋地址/名稱，或在地圖上點選位置</p>
        )}
      </div>
    </div>
  );
}

function SpotForm({
  spots,
  onSpotsChange,
  pickedLocation,
  onConsumePickedLocation,
  onRequestPickLocation,
  activePickTarget,
  onRequestConfirm,
}: Pick<
  SpotListProps,
  | "spots"
  | "onSpotsChange"
  | "pickedLocation"
  | "onConsumePickedLocation"
  | "onRequestPickLocation"
  | "activePickTarget"
  | "onRequestConfirm"
>) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState<LatLng | null>(null);
  const [category, setCategory] = useState<SpotCategory>("other");
  const [stayMinutes, setStayMinutes] = useState<number>(
    DEFAULT_STAY_MINUTES.other
  );
  const [stayEdited, setStayEdited] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [resolvingName, setResolvingName] = useState(false);

  useEffect(() => {
    if (pickedLocation && pickedLocation.target === "spot") {
      const loc = pickedLocation.location;
      setLocation(loc);
      onConsumePickedLocation();
      setResolvingName(true);
      reverseGeocode(loc)
        .then((result) => {
          setName(result?.shortName ?? "自訂景點");
          setAddress(result?.displayName ?? "");
        })
        .catch(() => setName("自訂景點"))
        .finally(() => setResolvingName(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedLocation]);

  function resetForm() {
    setName("");
    setAddress("");
    setLocation(null);
    setCategory("other");
    setStayMinutes(DEFAULT_STAY_MINUTES.other);
    setStayEdited(false);
    setEditingId(null);
  }

  function handleCategoryChange(next: SpotCategory) {
    setCategory(next);
    if (!stayEdited) setStayMinutes(DEFAULT_STAY_MINUTES[next]);
  }

  function handleSubmit() {
    if (!name.trim() || !location) return;
    if (editingId) {
      onSpotsChange(
        spots.map((s) =>
          s.id === editingId
            ? { ...s, name, address, location, category, stayMinutes }
            : s
        )
      );
    } else {
      const newSpot: Spot = {
        id: createId(),
        name,
        address,
        location,
        category,
        stayMinutes,
      };
      onSpotsChange([...spots, newSpot]);
    }
    resetForm();
  }

  function handleEdit(spot: Spot) {
    setEditingId(spot.id);
    setName(spot.name);
    setAddress(spot.address ?? "");
    setLocation(spot.location);
    setCategory(spot.category);
    setStayMinutes(spot.stayMinutes);
    setStayEdited(true);
  }

  function handleDelete(id: string, name: string) {
    onRequestConfirm(`確定要刪除景點「${name}」嗎？此操作無法復原。`, () => {
      onSpotsChange(spots.filter((s) => s.id !== id));
      if (editingId === id) resetForm();
    });
  }

  return (
    <div className="panel-section">
      <div className="form-row panel-section-header">
        <h3>景點清單</h3>
        <BulkDeleteButton
          count={spots.length}
          label="景點"
          onRequestConfirm={onRequestConfirm}
          onConfirm={() => {
            onSpotsChange([]);
            resetForm();
          }}
        />
      </div>
      <ul className="entity-list">
        {spots.map((spot) => (
          <li key={spot.id} className={editingId === spot.id ? "editing" : ""}>
            <span>
              <strong>{spot.name}</strong>
              <span className="muted">
                {" "}
                · {CATEGORY_LABELS[spot.category]} · 停留 {spot.stayMinutes} 分
              </span>
              {spot.audienceTags && spot.audienceTags.length > 0 && (
                <span className="audience-badges">
                  {spot.audienceTags.map((t) => (
                    <span key={t} className="audience-badge">
                      {AUDIENCE_LABELS[t].split(" ")[0]}
                    </span>
                  ))}
                </span>
              )}
            </span>
            <span className="entity-actions">
              <button
                type="button"
                className="btn-edit"
                onClick={() => handleEdit(spot)}
              >
                ✏️ 編輯
              </button>
              <button
                type="button"
                className="btn-delete"
                onClick={() => handleDelete(spot.id, spot.name)}
              >
                🗑️ 刪除
              </button>
            </span>
          </li>
        ))}
        {spots.length === 0 && <li className="muted">尚未新增景點</li>}
      </ul>

      <div className={editingId ? "form-box editing" : "form-box"}>
        {editingId && (
          <>
            <p className="editing-banner">✏️ 正在編輯這個景點</p>
            <input
              type="text"
              placeholder="景點名稱"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </>
        )}
        <AddressSearchField
          onSelect={(r) => {
            setAddress(r.displayName);
            setLocation(r.location);
            setName(r.displayName.split(",")[0].trim());
          }}
        />
        <div className="form-row">
          <button
            type="button"
            className={activePickTarget === "spot" ? "active" : ""}
            onClick={() => onRequestPickLocation("spot")}
          >
            {activePickTarget === "spot"
              ? "請在地圖上點選位置…"
              : "或在地圖上點選位置"}
          </button>
        </div>
        {resolvingName && <p className="muted">正在查詢地點名稱…</p>}
        {!resolvingName && location && (
          <p className="muted">
            將新增：<strong>{name || "未命名地點"}</strong> ·{" "}
            {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
          </p>
        )}
        <div className="form-row">
          <label>
            類型
            <select
              value={category}
              onChange={(e) =>
                handleCategoryChange(e.target.value as SpotCategory)
              }
            >
              {(Object.keys(CATEGORY_LABELS) as SpotCategory[]).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <label>
            建議停留（分鐘）
            <input
              type="number"
              min={5}
              step={5}
              value={stayMinutes}
              onChange={(e) => {
                setStayEdited(true);
                setStayMinutes(Number(e.target.value));
              }}
            />
          </label>
        </div>
        <div className="form-row">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!name.trim() || !location || resolvingName}
          >
            {editingId ? "儲存修改" : "新增景點"}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm}>
              取消
            </button>
          )}
        </div>
        {!resolvingName && !location && (
          <p className="hint-error">請搜尋關鍵字/地址，或在地圖上點選位置</p>
        )}
      </div>
    </div>
  );
}

export default function SpotList(props: SpotListProps) {
  return (
    <div className="spot-list">
      <AccommodationForm {...props} />
      <SpotForm {...props} />
    </div>
  );
}
