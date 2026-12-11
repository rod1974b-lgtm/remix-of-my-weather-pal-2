import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/WeatherPostcardModal.tsx
import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap.mjs";
import { getActiveMascot } from "../lib/mascots.mjs";
import { logError } from "../lib/errorHandling.mjs";
import { resolveAssetUrl } from "../lib/cdn.mjs";
// Translation keys are in src/locales/*.json
// Use t() from useTranslation() - keys prefixed with "postcard_"
export const WeatherPostcardModal = ({ isOpen, onClose, weather, unit, backgroundUrl }) => {
  const { t, i18n } = useTranslation();
  const closeButtonRef = useRef(null);
  const [style, setStyle] = useState("vintage");
  const [greeting, setGreeting] = useState(t("defaultGreetings"));
  const [senderName, setSenderName] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState(false);
  // Active mascot companion for stamp/sticker
  const mascot = getActiveMascot();
  // Focus close button on open - called on every render but only acts when isOpen is true
  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus({ preventScroll: true });
    }
  }, [isOpen]);
  if (!isOpen || !weather?.current) return null;
  const cityName = weather.place.name;
  const countryName = weather.place.country || "";
  const tempVal = Math.round(weather.current.temp ?? 0);
  const tempUnitStr = unit === "imperial" ? "°F" : "°C";
  const humidity = weather.current.humidity ?? 65;
  const todayDate = new Date().toLocaleDateString(i18n.language || undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  // Render high-resolution canvas postcard for sharing/download
  const renderPostcardCanvas = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 800;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get 2D canvas context");
    // 1. Postcard Background Paper Texture (Warm parchment)
    ctx.fillStyle = style === "vintage" ? "#FAF7F0" : style === "polaroid" ? "#FFFFFF" : "#F8FAFC";
    ctx.fillRect(0, 0, 1200, 800);
    // Subtle Postal border
    ctx.strokeStyle = style === "vintage" ? "#E2D9C8" : "#E2E8F0";
    ctx.lineWidth = 14;
    ctx.strokeRect(20, 20, 1160, 760);
    // Air Mail vintage border ribbon (Top-right & bottom-left dashes)
    if (style === "vintage") {
      ctx.save();
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#38BDF8";
      ctx.setLineDash([20, 15]);
      ctx.strokeRect(30, 30, 1140, 740);
      ctx.restore();
    }
    // 2. Artwork Frame (Left or Hero section)
    const artWidth = style === "polaroid" ? 520 : 540;
    const artHeight = style === "polaroid" ? 540 : 660;
    const artX = 50;
    const artY = style === "polaroid" ? 60 : 70;
    // Load Wallpaper Image with fallback to watercolor gradient
    const cdnBackgroundUrl = resolveAssetUrl(backgroundUrl);
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject();
        img.src = cdnBackgroundUrl;
      });
      ctx.drawImage(img, artX, artY, artWidth, artHeight);
    } catch {
      // Fallback watercolor gradient
      const grad = ctx.createLinearGradient(artX, artY, artX + artWidth, artY + artHeight);
      grad.addColorStop(0, "#BAE6FD");
      grad.addColorStop(0.5, "#E0E7FF");
      grad.addColorStop(1, "#FED7AA");
      ctx.fillStyle = grad;
      ctx.fillRect(artX, artY, artWidth, artHeight);
    }
    // Artwork Border & Shadow
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 8;
    ctx.strokeRect(artX, artY, artWidth, artHeight);
    // City tag overlay on art
    ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
    ctx.roundRect(artX + 24, artY + artHeight - 74, 300, 50, 12);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(`${cityName}`, artX + 40, artY + artHeight - 40);
    // 3. Right Side: Postal Stamp & Postmark
    const rightX = 640;
    // Air Mail Ribbon Header
    ctx.fillStyle = "#64748B";
    ctx.font = "bold 15px monospace";
    ctx.letterSpacing = "3px";
    ctx.fillText(t("airMail"), rightX, 85);
    // Divider Line down the middle
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(615, 80);
    ctx.lineTo(615, 720);
    ctx.stroke();
    ctx.setLineDash([]);
    // Postage Stamp (Top Right)
    const stampX = 1010;
    const stampY = 70;
    const stampW = 130;
    const stampH = 150;
    // Stamp Serrated Edge / Background
    ctx.fillStyle = "#FFFBEB";
    ctx.fillRect(stampX, stampY, stampW, stampH);
    ctx.strokeStyle = "#D97706";
    ctx.lineWidth = 3;
    ctx.strokeRect(stampX, stampY, stampW, stampH);
    // Stamp Content: Temp & Sun
    ctx.fillStyle = "#B45309";
    ctx.font = "bold 28px system-ui, sans-serif";
    ctx.fillText(`${tempVal}${tempUnitStr}`, stampX + 20, stampY + 50);
    ctx.fillStyle = "#475569";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(cityName.slice(0, 10), stampX + 16, stampY + 80);
    ctx.fillText(`💧 ${humidity}%`, stampX + 16, stampY + 110);
    // Postal Rubber Postmark (Round Cancellation Stamp)
    ctx.save();
    ctx.strokeStyle = "rgba(71, 85, 105, 0.65)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(stampX - 50, stampY + 70, 55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = "bold 11px monospace";
    ctx.fillStyle = "rgba(71, 85, 105, 0.8)";
    ctx.fillText(cityName.toUpperCase().slice(0, 14), stampX - 95, stampY + 60);
    ctx.fillText(todayDate, stampX - 90, stampY + 80);
    // Postmark wavy cancellation lines
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const lineY = stampY + 45 + i * 20;
      ctx.moveTo(stampX - 5, lineY);
      ctx.bezierCurveTo(stampX + 30, lineY - 6, stampX + 70, lineY + 6, stampX + 110, lineY);
    }
    ctx.stroke();
    ctx.restore();
    // 4. Personalized Handwritten Message
    ctx.fillStyle = "#1E293B";
    ctx.font = "italic 22px Georgia, serif";
    const maxTextWidth = 490;
    const words = (greeting || t("defaultGreetings")).split(" ");
    let line = "";
    let lineY = 270;
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + " ";
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxTextWidth && n > 0) {
        ctx.fillText(line, rightX, lineY);
        line = words[n] + " ";
        lineY += 34;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, rightX, lineY);
    if (senderName.trim()) {
      ctx.font = "bold italic 20px Georgia, serif";
      ctx.fillText(`— ${senderName}`, rightX + 240, lineY + 45);
    }
    // 5. Postal Address Lines
    const addressStartY = 480;
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const linePos = addressStartY + i * 44;
      ctx.beginPath();
      ctx.moveTo(rightX, linePos);
      ctx.lineTo(1120, linePos);
      ctx.stroke();
    }
    ctx.fillStyle = "#64748B";
    ctx.font = "14px monospace";
    ctx.fillText(`${t("toLabel")} ${cityName}`, rightX + 10, addressStartY - 8);
    ctx.fillText(
      `${t("locationLabel")} ${cityName}, ${countryName}`,
      rightX + 10,
      addressStartY + 36,
    );
    ctx.fillText(
      `${t("weatherLabel")} ${tempVal}${tempUnitStr} • ${todayDate}`,
      rightX + 10,
      addressStartY + 80,
    );
    ctx.fillText(t("dispatchedVia"), rightX + 10, addressStartY + 124);
    // Mascot companion quote badge at bottom-right
    if (mascot) {
      ctx.fillStyle = "#F1F5F9";
      ctx.roundRect(rightX, 670, 480, 50, 12);
      ctx.fill();
      ctx.strokeStyle = "#CBD5E1";
      ctx.stroke();
      ctx.fillStyle = "#334155";
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.fillText(`🐾 ${mascot.name} ${t("says")}: "${mascot.quote}"`, rightX + 16, 700);
    }
    return canvas;
  };
  // 1. Download Postcard Image (PNG)
  const handleDownload = async () => {
    try {
      setIsExporting(true);
      const canvas = await renderPostcardCanvas();
      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `weather-postcard-${cityName.toLowerCase().replace(/\s+/g, "-")}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      logError("WeatherPostcardModal:handleDownload", e);
    } finally {
      setIsExporting(false);
    }
  };
  // 2. Native Share API (Mobile Web Share Sheet with Image attachment)
  const handleShare = async () => {
    try {
      setIsExporting(true);
      const canvas = await renderPostcardCanvas();
      canvas.toBlob(async (blob) => {
        if (!blob) {
          handleDownload();
          return;
        }
        const file = new File(
          [blob],
          `weather-postcard-${cityName.toLowerCase().replace(/\s+/g, "-")}.png`,
          { type: "image/png" },
        );
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              title: `${cityName} ${t("shareTitle")} ⛅`,
              text: `${greeting} (${tempVal}${tempUnitStr} in ${cityName})`,
              files: [file],
            });
          } catch (err) {
            if (err?.name !== "AbortError") {
              handleDownload();
            }
          }
        } else if (navigator.share) {
          try {
            await navigator.share({
              title: `${cityName} ${t("shareTitle")} ⛅`,
              text: `${greeting} (${tempVal}${tempUnitStr} in ${cityName})\n${window.location.origin}`,
              url: window.location.href,
            });
          } catch (_) {
            // ignore share API errors
          }
        } else {
          // Fallback to direct download
          handleDownload();
        }
        setIsExporting(false);
      }, "image/png");
    } catch (e) {
      logError("WeatherPostcardModal:handleShare", e);
      setIsExporting(false);
    }
  };
  // 3. Copy Link
  const handleCopyLink = () => {
    try {
      navigator.clipboard.writeText(window.location.href);
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2400);
    } catch (_) {
      // ignore clipboard API errors
    }
  };
  return _jsx("div", {
    className:
      "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-background/80 backdrop-blur-md animate-in fade-in duration-200",
    onClick: onClose,
    children: _jsx(FocusTrap, {
      active: true,
      onDeactivate: onClose,
      initialFocusRef: closeButtonRef,
      children: _jsxs("div", {
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "postcard-modal-title",
        className:
          "relative w-full max-w-3xl rounded-3xl bg-card border border-border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]",
        onClick: (e) => e.stopPropagation(),
        children: [
          _jsxs("div", {
            className:
              "p-4 sm:p-5 border-b border-border/60 flex items-center justify-between bg-muted/20",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-2.5",
                children: [
                  _jsx("span", {
                    className: "text-2xl",
                    "aria-hidden": "true",
                    children: "\uD83D\uDC8C",
                  }),
                  _jsxs("div", {
                    children: [
                      _jsx("h2", {
                        id: "postcard-modal-title",
                        className: "text-base sm:text-lg font-bold text-foreground",
                        children: t("title"),
                      }),
                      _jsx("p", {
                        className: "text-xs text-muted-foreground",
                        children: t("subtitle"),
                      }),
                    ],
                  }),
                ],
              }),
              _jsx("button", {
                type: "button",
                ref: closeButtonRef,
                onClick: onClose,
                className:
                  "w-8 h-8 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition cursor-pointer",
                "aria-label": t("close", "Close"),
                children: _jsx("span", { "aria-hidden": "true", children: "\u2715" }),
              }),
            ],
          }),
          _jsxs("div", {
            className: "p-4 sm:p-6 overflow-y-auto space-y-5",
            children: [
              _jsxs("div", {
                className: "flex items-center justify-between flex-wrap gap-2 text-xs",
                children: [
                  _jsxs("span", {
                    className: "font-semibold text-muted-foreground",
                    children: [t("styleLabel"), ":"],
                  }),
                  _jsxs("div", {
                    className: "inline-flex rounded-xl bg-muted/50 p-1 border border-border/50",
                    children: [
                      _jsxs("button", {
                        type: "button",
                        onClick: () => setStyle("vintage"),
                        className: `px-3 py-1 rounded-lg font-medium transition cursor-pointer ${
                          style === "vintage"
                            ? "bg-background text-foreground shadow-xs font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        }`,
                        children: ["\uD83D\uDCDC ", t("postcard_styles_vintage")],
                      }),
                      _jsxs("button", {
                        type: "button",
                        onClick: () => setStyle("polaroid"),
                        className: `px-3 py-1 rounded-lg font-medium transition cursor-pointer ${
                          style === "polaroid"
                            ? "bg-background text-foreground shadow-xs font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        }`,
                        children: ["\uD83D\uDCF7 ", t("postcard_styles_polaroid")],
                      }),
                      _jsxs("button", {
                        type: "button",
                        onClick: () => setStyle("minimal"),
                        className: `px-3 py-1 rounded-lg font-medium transition cursor-pointer ${
                          style === "minimal"
                            ? "bg-background text-foreground shadow-xs font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        }`,
                        children: ["\u2728 ", t("postcard_styles_minimal")],
                      }),
                    ],
                  }),
                ],
              }),
              _jsxs("div", {
                className: `relative rounded-2xl border p-4 sm:p-6 transition-all duration-300 shadow-sm overflow-hidden ${
                  style === "vintage"
                    ? "bg-[#FAF7F0] text-[#1E293B] border-[#E2D9C8]"
                    : style === "polaroid"
                      ? "bg-white text-slate-800 border-slate-200"
                      : "bg-slate-50 text-slate-900 border-slate-200"
                }`,
                children: [
                  style === "vintage" &&
                    _jsx("div", {
                      className:
                        "absolute top-2 right-4 text-[10px] font-mono tracking-widest text-sky-600 font-bold",
                      children: t("airMail"),
                    }),
                  _jsxs("div", {
                    className: "grid grid-cols-1 md:grid-cols-2 gap-4 items-center",
                    children: [
                      _jsxs("div", {
                        className:
                          "relative rounded-xl overflow-hidden shadow-md aspect-4/3 border-4 border-white",
                        children: [
                          _jsx("div", {
                            className: "absolute inset-0 bg-cover bg-center",
                            style: { backgroundImage: `url(${resolveAssetUrl(backgroundUrl)})` },
                          }),
                          _jsx("div", {
                            className:
                              "absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent",
                          }),
                          _jsxs("div", {
                            className: "absolute bottom-2.5 left-3 text-white",
                            children: [
                              _jsx("span", {
                                className: "text-base font-extrabold drop-shadow-sm",
                                children: cityName,
                              }),
                              _jsx("span", {
                                className: "text-xs opacity-90 block",
                                children: countryName,
                              }),
                            ],
                          }),
                        ],
                      }),
                      _jsxs("div", {
                        className: "space-y-3 text-xs",
                        children: [
                          _jsxs("div", {
                            className:
                              "flex items-start justify-between gap-2 border-b border-dashed border-slate-300 pb-3",
                            children: [
                              _jsxs("div", {
                                className:
                                  "w-16 h-16 rounded-full border-2 border-slate-400 border-dashed flex flex-col items-center justify-center text-[9px] text-slate-600 font-mono text-center p-1 rotate-[-6deg]",
                                children: [
                                  _jsx("span", {
                                    className: "font-bold",
                                    children: cityName.slice(0, 8).toUpperCase(),
                                  }),
                                  _jsx("span", { children: todayDate.slice(0, 6) }),
                                ],
                              }),
                              _jsxs("div", {
                                className:
                                  "p-2 rounded-lg bg-amber-50 border-2 border-amber-500 text-amber-900 flex flex-col items-center text-center shadow-xs",
                                children: [
                                  _jsxs("span", {
                                    className: "text-base font-black",
                                    children: [tempVal, tempUnitStr],
                                  }),
                                  _jsx("span", {
                                    className: "text-[9px] uppercase font-bold tracking-tight",
                                    children: cityName.slice(0, 8),
                                  }),
                                ],
                              }),
                            ],
                          }),
                          _jsxs("div", {
                            className:
                              "font-serif italic text-sm text-slate-700 leading-relaxed min-h-[48px]",
                            children: ['"', greeting, '"'],
                          }),
                          senderName.trim() &&
                            _jsxs("div", {
                              className: "text-right font-serif font-bold italic text-slate-800",
                              children: ["\u2014 ", senderName],
                            }),
                          mascot &&
                            _jsxs("div", {
                              className:
                                "pt-2 border-t border-slate-200 text-[11px] text-slate-500 flex items-center gap-1.5",
                              children: [
                                _jsx("span", { children: "\uD83D\uDC3E" }),
                                _jsxs("span", {
                                  className: "truncate",
                                  children: [
                                    _jsxs("strong", { children: [mascot.name, ":"] }),
                                    ' "',
                                    mascot.quote,
                                    '"',
                                  ],
                                }),
                              ],
                            }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              _jsxs("div", {
                className: "space-y-2",
                children: [
                  _jsxs("label", {
                    className:
                      "text-xs font-semibold text-foreground flex items-center justify-between",
                    children: [
                      _jsxs("span", { children: ["\u270F\uFE0F ", t("messageLabel")] }),
                      _jsxs("span", {
                        className: "text-[10px] text-muted-foreground",
                        children: [greeting.length, "/120"],
                      }),
                    ],
                  }),
                  _jsx("input", {
                    type: "text",
                    maxLength: 120,
                    value: greeting,
                    onChange: (e) => setGreeting(e.target.value),
                    className:
                      "w-full px-3 py-2 text-xs rounded-xl bg-muted/40 border border-border focus:outline-hidden focus:ring-2 focus:ring-primary text-foreground",
                    placeholder: t("defaultGreetings"),
                    "aria-label": t("messageLabel"),
                  }),
                  _jsx("input", {
                    type: "text",
                    maxLength: 30,
                    value: senderName,
                    onChange: (e) => setSenderName(e.target.value),
                    className:
                      "w-full px-3 py-2 text-xs rounded-xl bg-muted/40 border border-border focus:outline-hidden focus:ring-2 focus:ring-primary text-foreground",
                    placeholder: t("senderPlaceholder"),
                    "aria-label": t("senderPlaceholder"),
                  }),
                ],
              }),
            ],
          }),
          _jsxs("div", {
            className:
              "p-4 sm:p-5 border-t border-border/60 bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3",
            children: [
              _jsxs("button", {
                type: "button",
                onClick: handleCopyLink,
                className:
                  "w-full sm:w-auto px-4 py-2 text-xs font-semibold rounded-xl bg-muted/60 hover:bg-muted text-foreground transition cursor-pointer flex items-center justify-center gap-1.5",
                "aria-label": copyFeedback ? t("copied") : t("copyBtn"),
                children: [
                  _jsx("span", { children: "\uD83D\uDD17" }),
                  _jsx("span", { children: copyFeedback ? t("copied") : t("copyBtn") }),
                ],
              }),
              _jsxs("div", {
                className: "flex items-center gap-2.5 w-full sm:w-auto",
                children: [
                  _jsxs("button", {
                    type: "button",
                    onClick: handleDownload,
                    disabled: isExporting,
                    className:
                      "flex-1 sm:flex-none px-4 py-2.5 text-xs font-semibold rounded-xl bg-muted hover:bg-muted/80 text-foreground transition cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50",
                    "aria-label": isExporting ? t("generating") : t("downloadBtn"),
                    children: [
                      _jsx("span", { children: "\uD83D\uDCE5" }),
                      _jsx("span", { children: isExporting ? t("generating") : t("downloadBtn") }),
                    ],
                  }),
                  _jsxs("button", {
                    type: "button",
                    onClick: handleShare,
                    disabled: isExporting,
                    className:
                      "flex-1 sm:flex-none px-5 py-2.5 text-xs font-bold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50",
                    "aria-label": isExporting ? t("generating") : t("shareBtn"),
                    children: [
                      _jsx("span", { children: "\uD83D\uDC8C" }),
                      _jsx("span", { children: isExporting ? t("generating") : t("shareBtn") }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    }),
  });
};
export default WeatherPostcardModal;
