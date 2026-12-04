// src/components/ErrorBoundary.tsx
// C5 FIX: Error Boundary component to catch render errors in child components
// and prevent the entire app from crashing.
// Currently wraps: WeatherView (in routes/index.tsx), WeatherRadar, AstronomyTracker,
// OutdoorActivityPlanner (in WeatherView.tsx), CityComparison (in routes/index.tsx)
// WeatherAlertWatcher exists but is not currently rendered in the app

import * as React from "react";
import { useTranslation } from "react-i18next";
import { logError } from "@/lib/errorHandling";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  name?: string;
  section?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

// Simple class-based error boundary
class ErrorBoundaryClass extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false, error: null };

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    const displayName = this.props.name || this.props.section || "unknown";
    logError(`ErrorBoundary:${displayName}`, error, { errorInfo });
    // Production errors are captured by error-capture.ts
  }

  override render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      const displayName = this.props.name || this.props.section;
      return <ErrorBoundaryFallback name={displayName} error={this.state.error} />;
    }
    return this.props.children;
  }
}

function ErrorBoundaryFallback({
  name,
  error,
}: {
  name?: string | undefined;
  error: Error | null;
}) {
  const { t } = useTranslation();

  return (
    <div
      className="flex flex-col items-center justify-center p-6 text-center rounded-2xl bg-card/90 backdrop-blur-md border border-border/70 shadow-lg space-y-3"
      role="alert"
    >
      <span className="text-4xl">⚠️</span>
      <h3 className="text-lg font-bold text-foreground">
        {t("error_boundary_title", "Something went wrong")}
      </h3>
      <p className="text-sm text-muted-foreground max-w-md">
        {t(
          "error_boundary_desc",
          "A component failed to load. You can try refreshing or head back home.",
        )}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-95 transition cursor-pointer"
        >
          {t("btn_try_again", "Try again")}
        </button>
        <button
          type="button"
          onClick={() => (window.location.href = "/")}
          className="px-4 py-2 rounded-xl bg-muted hover:bg-muted/80 text-foreground font-semibold transition cursor-pointer"
        >
          {t("nav_back_forecast", "Back to Forecast")}
        </button>
      </div>
      {import.meta.env?.DEV && error && (
        <details className="max-w-md text-left text-xs text-muted-foreground bg-muted/50 rounded-xl p-3 w-full">
          <summary className="cursor-pointer font-semibold">Error details (dev only)</summary>
          <pre className="mt-2 break-words overflow-auto max-h-40">
            {error.message}
            {error.stack && "\n" + error.stack}
          </pre>
        </details>
      )}
    </div>
  );
}

export const ErrorBoundary = ErrorBoundaryClass;
export default ErrorBoundaryClass;
