import { Fragment as _Fragment, jsx as _jsx } from "react/jsx-runtime";
import { useActivityScoring } from "./activity-scoring";
export function ActivityScoringLogic({ weatherData, children }) {
    const activities = useActivityScoring(weatherData);
    return _jsx(_Fragment, { children: children(activities) });
}
export default ActivityScoringLogic;
