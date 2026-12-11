import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/ErrorBoundary.tsx
// C5 FIX: Error Boundary component to catch render errors in child components
// and prevent the entire app from crashing.
// Currently wraps: WeatherView (in routes/index.tsx), WeatherRadar, AstronomyTracker,
// OutdoorActivityPlanner (in WeatherView.tsx), CityComparison (in routes/index.tsx)
// WeatherAlertWatcher exists but is not currently rendered in the app
import * as React from "react";
import { useTranslation } from "react-i18next";
import { logError } from "../lib/errorHandling.mjs";
// Simple class-based error boundary
class ErrorBoundaryClass extends React.Component {
  state = { hasError: false, error: null };
  constructor(props) {
    super(props);
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    const displayName = this.props.name || this.props.section || "unknown";
    logError(`ErrorBoundary:${displayName}`, error, { errorInfo });
    // Production errors are captured by error-capture.ts
  }
  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      const displayName = this.props.name || this.props.section;
      return _jsx(ErrorBoundaryFallback, { name: displayName, error: this.state.error });
    }
    return this.props.children;
  }
}
function ErrorBoundaryFallback({ name, error }) {
  const { t } = useTranslation();
  return _jsxs("div", {
    className:
      "flex flex-col items-center justify-center p-6 text-center rounded-2xl bg-card/90 backdrop-blur-md border border-border/70 shadow-lg space-y-3",
    role: "alert",
    children: [
      _jsx("span", { className: "text-4xl", children: "\u26A0\uFE0F" }),
      _jsx("h3", {
        className: "text-lg font-bold text-foreground",
        children: t("error_boundary_title", "Something went wrong"),
      }),
      _jsx("p", {
        className: "text-sm text-muted-foreground max-w-md",
        children: t(
          "error_boundary_desc",
          "A component failed to load. You can try refreshing or head back home.",
        ),
      }),
      _jsxs("div", {
        className: "flex items-center gap-3",
        children: [
          _jsx("button", {
            type: "button",
            onClick: () => window.location.reload(),
            className:
              "px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-95 transition cursor-pointer",
            children: t("btn_try_again", "Try again"),
          }),
          _jsx("button", {
            type: "button",
            onClick: () => (window.location.href = "/"),
            className:
              "px-4 py-2 rounded-xl bg-muted hover:bg-muted/80 text-foreground font-semibold transition cursor-pointer",
            children: t("nav_back_forecast", "Back to Forecast"),
          }),
        ],
      }),
      globalThis.__mwpEnv?.DEV &&
        error &&
        _jsxs("details", {
          className:
            "max-w-md text-left text-xs text-muted-foreground bg-muted/50 rounded-xl p-3 w-full",
          children: [
            _jsx("summary", {
              className: "cursor-pointer font-semibold",
              children: "Error details (dev only)",
            }),
            _jsxs("pre", {
              className: "mt-2 break-words overflow-auto max-h-40",
              children: [error.message, error.stack && "\n" + error.stack],
            }),
          ],
        }),
    ],
  });
}
export const ErrorBoundary = ErrorBoundaryClass;
export default ErrorBoundaryClass;
