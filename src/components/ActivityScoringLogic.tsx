// src/components/ActivityScoringLogic.tsx
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { ActivityScore, ComputedWeatherData } from "./OutdoorActivityTypes";

interface ActivityScoringLogicProps {
  weatherData: ComputedWeatherData;
  children: (activities: ActivityScore[]) => React.ReactNode;
}

export function ActivityScoringLogic({ weatherData, children }: ActivityScoringLogicProps) {
  const { t } = useTranslation();

  const {
    tempC,
    humidity,
    windKmh,
    uv,
    aqi,
    isDay,
    rainToday,
    rainNext48h,
    isStormCode,
    isRainingCode,
    unit,
  } = weatherData;

  const activities = useMemo(() => {
    const list: ActivityScore[] = [];

    // 1. Running & Cycling
    let runLevel: ActivityScore["level"] = "ideal";
    let runScore = 95;
    let runTip = t("tip_running_ideal");

    if (isStormCode || isRainingCode || rainToday > 70) {
      runLevel = "avoid";
      runScore = 20;
      runTip = t("tip_running_rain");
    } else if (aqi > 150) {
      runLevel = "avoid";
      runScore = 30;
      runTip = t("tip_running_aqi");
    } else if (tempC > 34 || uv > 9) {
      runLevel = "fair";
      runScore = 55;
      runTip = t("tip_running_hot");
    } else if (tempC > 29 || uv > 6 || aqi > 100 || rainToday > 35) {
      runLevel = "good";
      runScore = 75;
      runTip = t("tip_running_hot");
    }

    list.push({
      id: "running",
      category: "fitness",
      icon: "🏃",
      name: t("running"),
      level: runLevel,
      score: runScore,
      summary: runTip,
      metrics: [
        { label: t("uv_index"), value: `${uv}`, positive: uv < 6 },
        { label: t("air_quality"), value: `AQI ${aqi}`, positive: aqi < 100 },
        { label: t("wind_speed"), value: `${Math.round(windKmh)} km/h`, positive: windKmh < 30 },
      ],
    });

    // 2. Laundry Drying
    let laundryLevel: ActivityScore["level"] = "ideal";
    let laundryScore = 95;
    let laundryTip = t("tip_laundry_ideal");

    if (isRainingCode || isStormCode || rainToday > 50) {
      laundryLevel = "avoid";
      laundryScore = 15;
      laundryTip = t("tip_laundry_rain");
    } else if (humidity > 78 || rainToday > 30) {
      laundryLevel = "fair";
      laundryScore = 50;
      laundryTip = t("tip_laundry_slow");
    } else if (humidity > 65) {
      laundryLevel = "good";
      laundryScore = 78;
      laundryTip = t("tip_laundry_slow");
    }

    list.push({
      id: "laundry",
      category: "household",
      icon: "🧺",
      name: t("laundry"),
      level: laundryLevel,
      score: laundryScore,
      summary: laundryTip,
      metrics: [
        { label: t("humidity"), value: `${humidity}%`, positive: humidity < 65 },
        { label: t("rain_risk_48h"), value: `${rainToday}%`, positive: rainToday < 30 },
      ],
    });

    // 3. Car Wash
    let carLevel: ActivityScore["level"] = "ideal";
    let carScore = 95;
    let carTip = t("tip_carwash_ideal");

    if (rainNext48h >= 60 || isStormCode || isRainingCode) {
      carLevel = "avoid";
      carScore = 20;
      carTip = t("tip_carwash_rain");
    } else if (rainNext48h >= 35) {
      carLevel = "fair";
      carScore = 55;
      carTip = t("tip_carwash_fair");
    } else if (rainNext48h >= 20) {
      carLevel = "good";
      carScore = 80;
      carTip = t("tip_carwash_fair");
    }

    list.push({
      id: "carwash",
      category: "household",
      icon: "🚗",
      name: t("carwash"),
      level: carLevel,
      score: carScore,
      summary: carTip,
      metrics: [
        { label: t("rain_risk_48h"), value: `${rainNext48h}%`, positive: rainNext48h < 30 },
      ],
    });

    // 4. Picnic & Outdoor Dining
    let picLevel: ActivityScore["level"] = "ideal";
    let picScore = 90;
    let picTip = t("tip_picnic_ideal");

    if (isStormCode || isRainingCode || rainToday > 50) {
      picLevel = "avoid";
      picScore = 25;
      picTip = t("tip_picnic_rain");
    } else if (windKmh > 35) {
      picLevel = "fair";
      picScore = 55;
      picTip = t("tip_picnic_wind");
    } else if (tempC > 33 || tempC < 14 || rainToday > 25) {
      picLevel = "good";
      picScore = 75;
      picTip = t("tip_picnic_ideal");
    }

    list.push({
      id: "picnic",
      category: "leisure",
      icon: "🥪",
      name: t("picnic"),
      level: picLevel,
      score: picScore,
      summary: picTip,
      metrics: [
        { label: t("wind_speed"), value: `${Math.round(windKmh)} km/h`, positive: windKmh < 25 },
        { label: t("rain_risk_48h"), value: `${rainToday}%`, positive: rainToday < 25 },
      ],
    });

    // 5. Stargazing
    let starLevel: ActivityScore["level"] = "ideal";
    let starScore = 90;
    let starTip = t("tip_stargazing_clear");

    if (isDay) {
      starLevel = "fair";
      starScore = 50;
      starTip = t("tip_stargazing_day");
    } else if (isRainingCode || isStormCode || [2, 3, 45, 48].includes(weatherData.code)) {
      starLevel = "avoid";
      starScore = 20;
      starTip = t("tip_stargazing_clouds");
    } else if (weatherData.code === 1) {
      starLevel = "good";
      starScore = 80;
      starTip = t("tip_stargazing_clear");
    }

    list.push({
      id: "stargazing",
      category: "leisure",
      icon: "✨",
      name: t("stargazing"),
      level: starLevel,
      score: starScore,
      summary: starTip,
      metrics: [
        {
          label: t("label_night_sky"),
          value: isDay ? t("val_daytime") : t("val_night"),
          positive: !isDay,
        },
        {
          label: t("label_clouds"),
          value: weatherData.code === 0 ? t("val_clear") : t("val_cloudy"),
          positive: weatherData.code === 0,
        },
      ],
    });

    // 6. Dog Walking
    let dogLevel: ActivityScore["level"] = "ideal";
    let dogScore = 92;
    let dogTip = t("tip_dogwalking_ideal");

    if (isStormCode || (isRainingCode && weatherData.precipitation > 2)) {
      dogLevel = "avoid";
      dogScore = 30;
      dogTip = t("tip_dogwalking_wet");
    } else if (tempC > 32) {
      dogLevel = "fair";
      dogScore = 55;
      dogTip = t("tip_dogwalking_hot");
    } else if (isRainingCode || tempC > 28) {
      dogLevel = "good";
      dogScore = 78;
      dogTip = isRainingCode ? t("tip_dogwalking_wet") : t("tip_dogwalking_hot");
    }

    list.push({
      id: "dogwalking",
      category: "leisure",
      icon: "🐕",
      name: t("dogwalking"),
      level: dogLevel,
      score: dogScore,
      summary: dogTip,
      metrics: [
        {
          label: t("label_ground_heat"),
          value: tempC > 30 ? t("val_warm") : t("val_safe"),
          positive: tempC <= 30,
        },
        { label: t("air_quality"), value: `AQI ${aqi}`, positive: aqi < 100 },
      ],
    });

    // 7. Swimming & Beach
    let swimLevel: ActivityScore["level"] = "ideal";
    let swimScore = 88;
    let swimTip = t("tip_swimming_ideal");

    if (isStormCode) {
      swimLevel = "avoid";
      swimScore = 10;
      swimTip = t("tip_swimming_storm");
    } else if (tempC < 21) {
      swimLevel = "fair";
      swimScore = 50;
      swimTip = t("tip_swimming_cool");
    } else if (isRainingCode || tempC < 25) {
      swimLevel = "good";
      swimScore = 75;
      swimTip = t("tip_swimming_cool");
    }

    list.push({
      id: "swimming",
      category: "fitness",
      icon: "🏊",
      name: t("swimming"),
      level: swimLevel,
      score: swimScore,
      summary: swimTip,
      metrics: [
        { label: t("uv_index"), value: `${uv}`, positive: uv >= 4 },
        { label: t("wind_speed"), value: `${Math.round(windKmh)} km/h`, positive: windKmh < 30 },
      ],
    });

    return list;
  }, [
    tempC,
    humidity,
    windKmh,
    uv,
    aqi,
    isDay,
    rainToday,
    rainNext48h,
    isStormCode,
    isRainingCode,
    weatherData.code,
    weatherData.precipitation,
    unit,
    t,
  ]);

  return <>{children(activities)}</>;
}

export default ActivityScoringLogic;
