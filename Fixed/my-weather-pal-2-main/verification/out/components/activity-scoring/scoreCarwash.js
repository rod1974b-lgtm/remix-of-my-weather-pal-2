export function scoreCarwash({ weatherData, t }) {
    const { rainNext48h, isStormCode, isRainingCode } = weatherData;
    let level = "ideal";
    let score = 95;
    let tip = t("tip_carwash_ideal");
    if (rainNext48h >= 60 || isStormCode || isRainingCode) {
        level = "avoid";
        score = 20;
        tip = t("tip_carwash_rain");
    }
    else if (rainNext48h >= 35) {
        level = "fair";
        score = 55;
        tip = t("tip_carwash_fair");
    }
    else if (rainNext48h >= 20) {
        level = "good";
        score = 80;
        tip = t("tip_carwash_fair");
    }
    return {
        id: "carwash",
        category: "household",
        icon: "🚗",
        name: t("carwash"),
        level,
        score,
        summary: tip,
        metrics: [{ label: t("rain_risk_48h"), value: `${rainNext48h}%`, positive: rainNext48h < 30 }],
    };
}
