// src/components/activity-scoring/useActivityScoring.ts
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { scoreRunning } from "./scoreRunning.mjs";
import { scoreLaundry } from "./scoreLaundry.mjs";
import { scoreCarwash } from "./scoreCarwash.mjs";
import { scorePicnic } from "./scorePicnic.mjs";
import { scoreStargazing } from "./scoreStargazing.mjs";
import { scoreDogWalking } from "./scoreDogWalking.mjs";
import { scoreSwimming } from "./scoreSwimming.mjs";
export function useActivityScoring(weatherData) {
    const { t } = useTranslation();
    // Destructure to primitives so the memo can depend on the values it actually
    // reads. Previously the dep array listed weatherData.tempC, .humidity, … while
    // the body passed the whole `weatherData` object to every scorer - exhaustive-deps
    // correctly flagged that the object identity was a dependency nobody listed, and
    // a caller passing a fresh object each render would have been silently ignored.
    // Rebuilding the payload inside the memo keeps the precise field-level deps AND
    // makes them complete.
    const { temp, tempC, humidity, windKmh, uv, aqi, isDay, rainToday, rainNext48h, isStormCode, isRainingCode, code, precipitation, unit, } = weatherData;
    return useMemo(() => {
        const data = {
            temp,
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
            code,
            precipitation,
            unit,
        };
        const activities = [
            scoreRunning({ weatherData: data, t }),
            scoreLaundry({ weatherData: data, t }),
            scoreCarwash({ weatherData: data, t }),
            scorePicnic({ weatherData: data, t }),
            scoreStargazing({ weatherData: data, t }),
            scoreDogWalking({ weatherData: data, t }),
            scoreSwimming({ weatherData: data, t }),
        ];
        return activities;
    }, [
        temp,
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
        code,
        precipitation,
        unit,
        t,
    ]);
}
