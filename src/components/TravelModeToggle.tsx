import type { TravelMode } from "../types";

interface TravelModeToggleProps {
  value: TravelMode;
  onChange: (mode: TravelMode) => void;
}

export default function TravelModeToggle({
  value,
  onChange,
}: TravelModeToggleProps) {
  return (
    <div className="travel-mode-toggle">
      <button
        type="button"
        className={value === "car" ? "active" : ""}
        onClick={() => onChange("car")}
      >
        🚗 自駕
      </button>
      <button
        type="button"
        className={value === "transit" ? "active" : ""}
        onClick={() => onChange("transit")}
      >
        🚉 大眾運輸
      </button>
    </div>
  );
}
