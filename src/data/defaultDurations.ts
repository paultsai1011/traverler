import type { SpotCategory } from "../types";

export const DEFAULT_STAY_MINUTES: Record<SpotCategory, number> = {
  shrine_temple: 45,
  museum: 90,
  park: 60,
  shopping: 75,
  restaurant: 60,
  viewpoint: 30,
  other: 45,
};

export const CATEGORY_LABELS: Record<SpotCategory, string> = {
  shrine_temple: "神社・寺廟",
  museum: "博物館・美術館",
  park: "公園・自然景觀",
  shopping: "購物",
  restaurant: "餐廳・美食",
  viewpoint: "景觀台・拍照點",
  other: "其他",
};
