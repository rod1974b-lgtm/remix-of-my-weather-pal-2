// src/components/OutdoorActivityTypes.ts
import type { Weather, WeatherUnit } from "@/lib/weather";
import type { CardTheme } from "@/lib/cardUtils";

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
  score: number; // 0 - 100
  summary: string;
  metrics: ActivityMetric[];
}

export interface OutdoorActivityPlannerProps {
  weather: Weather;
  unit: WeatherUnit;
  /** Card theme from the AppMenu Card Appearance setting. */
  theme?: CardTheme;
}

export interface WeatherMetrics {
  temp: number;
  humidity: number;
  wind: number;
  uv: number;
  aqi: number | undefined;
  is_day: number;
  code: number;
  precipitation: number;
}

export interface ComputedWeatherData {
  temp: number; // in active unit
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
  unit: WeatherUnit;
}
