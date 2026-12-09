// src/components/ActivityScoringLogic.tsx
import React from "react";
import { useActivityScoring } from "./activity-scoring";

interface ActivityScoringLogicProps {
  weatherData: import("./activity-scoring/types").ComputedWeatherData;
  children: (activities: import("./activity-scoring/types").ActivityScore[]) => React.ReactNode;
}

export function ActivityScoringLogic({ weatherData, children }: ActivityScoringLogicProps) {
  const activities = useActivityScoring(weatherData);

  return <>{children(activities)}</>;
}

export default ActivityScoringLogic;
