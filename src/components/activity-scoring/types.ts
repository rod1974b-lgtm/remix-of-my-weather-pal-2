// src/components/activity-scoring/types.ts

export type ActivityLevel = "ideal" | "good" | "fair" | "avoid";

export interface ActivityMetric {
  label: string;
  value: string;
  positive: boolean;
}

export interface ActivityScore {
  id: string;
  category: "fitness" | "household" | "leisure";
  icon: string;
  name: string;
  level: ActivityLevel;
  score: number;
  summary: string;
  metrics: ActivityMetric[];
}

export interface ComputedWeatherData {
  temp: number;
  tempC: number;
  humidity: number;
  windKmh: number;
  uv: number;
  aqi: number | undefined;
  isDay: boolean;
  rainToday: number;
  rainNext48h: number;
  isStormCode: boolean;
  isRainingCode: boolean;
  code: number;
  precipitation: number;
  unit: string;
}
