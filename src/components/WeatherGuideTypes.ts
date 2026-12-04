// src/components/WeatherGuideTypes.ts
export type GuideTopic =
  "all" | "icons" | "astronomy" | "uv" | "aqi" | "pressure" | "humidity" | "wind" | "conditions";

export interface WeatherGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTopic?: GuideTopic;
  selectedWeatherCode?: number | undefined;
}

export interface IconGuideItem {
  code: string;
  wmoCodes?: number[];
  dayIcon: string;
  nightIcon?: string;
  emoji: string;
  nameKey?: string;
  names: Record<string, string>;
  categories: Record<string, string>;
  descriptions: Record<string, string>;
}

export interface GuideTopicItem {
  id: GuideTopic;
  label: string;
  icon: string;
}
