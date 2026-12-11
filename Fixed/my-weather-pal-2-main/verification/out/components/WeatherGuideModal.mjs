import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/WeatherGuideModal.tsx
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap.mjs";
import { tDict } from "./WeatherGuideHelpers.mjs";
import { GuideTopicTabs } from "./GuideTopicTabs.mjs";
import { GuideSpotlightCard } from "./GuideSpotlightCard.mjs";
import { GuideIconsSection } from "./GuideIconsSection.mjs";
import { GuideAstronomySection } from "./GuideAstronomySection.mjs";
import { GuideUVSection } from "./GuideUVSection.mjs";
import { GuideAQISection } from "./GuideAQISection.mjs";
import { GuidePressureSection } from "./GuidePressureSection.mjs";
import { GuideHumiditySection } from "./GuideHumiditySection.mjs";
import { GuideWindSection } from "./GuideWindSection.mjs";
import { useGuideTopic, useMatchedIcon } from "./guide-hooks";
export function WeatherGuideModal({ isOpen, onClose, initialTopic = "all", selectedWeatherCode }) {
  const { t, i18n } = useTranslation();
  const closeButtonRef = useRef(null);
  const { topic, setTopic, lang } = useGuideTopic(
    isOpen,
    initialTopic || "all",
    selectedWeatherCode,
  );
  const matchedItem = useMatchedIcon(selectedWeatherCode, lang);
  // Focus close button on open
  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus({ preventScroll: true });
    }
  }, [isOpen]);
  if (!isOpen) return null;
  return _jsx("div", {
    className:
      "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200",
    children: _jsx(FocusTrap, {
      active: true,
      onDeactivate: onClose,
      initialFocusRef: closeButtonRef,
      children: _jsxs("div", {
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "guide-modal-title",
        className:
          "relative w-full max-w-4xl max-h-[90vh] bg-background border border-border/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col",
        children: [
          _jsxs("div", {
            className:
              "px-5 py-4 border-b border-border/60 flex items-center justify-between bg-card/40",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-2.5",
                children: [
                  _jsx("span", {
                    className: "text-2xl",
                    "aria-hidden": "true",
                    children: "\uD83D\uDCD8",
                  }),
                  _jsxs("div", {
                    children: [
                      _jsx("h2", {
                        id: "guide-modal-title",
                        className: "text-base sm:text-lg font-bold text-foreground",
                        children: tDict(
                          {
                            en: "Meteorological Condition Guide",
                            th: "คู่มือสภาพอากาศและเกณฑ์ตรวจวัด",
                            ja: "気象コンディション解説ガイド",
                            ko: "기상 조건 및 측정 지표 가이드",
                            zh: "气象条件与指标完全指南",
                            es: "Guía de Condiciones Meteorológicas",
                            fr: "Guide des Conditions Météorologiques",
                            de: "Leitfaden für Wetterbedingungen",
                            id: "Panduan Kondisi Meteorologi",
                            vi: "Hướng dẫn Điều kiện Khí tượng",
                            pt: "Guia de Condições Meteorológicas",
                            ru: "Справочник метеорологических условий",
                            ar: "دليل الظواهر الجوية والمقاييس",
                            hi: "मौसम स्थिति एवं मेट्रिक गाइड",
                          },
                          lang,
                        ),
                      }),
                      _jsx("p", {
                        className: "text-xs text-muted-foreground",
                        children: tDict(
                          {
                            en: "Official standards, scientific definitions, and protective recommendations",
                            th: "มาตรฐานสากล คำนิยามทางวิทยาศาสตร์ และข้อแนะนำในการปฏิบัติตัว",
                            ja: "国際標準規格・科学的定義および日常生活における推奨事項",
                            ko: "공식 표준, 과학적 정의 및 야외 활동 권장 지침",
                            zh: "权威气象标准、科学定义与户外活动健康指引",
                            es: "Estándares oficiales, definiciones científicas y consejos de protección",
                            fr: "Normes officielles, définitions scientifiques et conseils de protection",
                            de: "Offizielle Standards, wissenschaftliche Definitionen und Schutzempfehlungen",
                            id: "Standar resmi, definisi ilmiah, dan rekomendasi perlindungan diri",
                            vi: "Tiêu chuẩn chính thức, định nghĩa khoa học và khuyến nghị an toàn",
                            pt: "Padrões oficiais, definições científicas e recomendações de segurança",
                            ru: "Официальные стандарты, определения и рекомендации по защите",
                            ar: "المعايير الرسمية والتعريفات العلمية وإرشادات الوقاية اليومية",
                            hi: "आधिकारिक मानक, वैज्ञानिक परिभाषाएं और सुरक्षा सुझाव",
                          },
                          lang,
                        ),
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
                  "w-8 h-8 rounded-xl bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition cursor-pointer",
                "aria-label": t("close", "Close"),
                children: _jsx("span", { "aria-hidden": "true", children: "\u2715" }),
              }),
            ],
          }),
          _jsx(GuideTopicTabs, {
            activeTopic: topic,
            onTopicChange: setTopic,
            i18nLanguage: i18n.language,
          }),
          _jsxs("div", {
            className: "flex-1 overflow-y-auto p-5 space-y-6",
            role: "tabpanel",
            children: [
              _jsx(GuideSpotlightCard, {
                matchedItem: matchedItem ?? undefined,
                selectedWeatherCode: selectedWeatherCode,
                i18nLanguage: i18n.language,
              }),
              _jsx(GuideIconsSection, {
                topic: topic,
                selectedWeatherCode: selectedWeatherCode,
                i18nLanguage: i18n.language,
              }),
              _jsx(GuideAstronomySection, { topic: topic, i18nLanguage: i18n.language }),
              _jsx(GuideUVSection, { topic: topic, i18nLanguage: i18n.language }),
              _jsx(GuideAQISection, { topic: topic, i18nLanguage: i18n.language }),
              _jsx(GuidePressureSection, { topic: topic, i18nLanguage: i18n.language }),
              _jsx(GuideHumiditySection, { topic: topic, i18nLanguage: i18n.language }),
              _jsx(GuideWindSection, { topic: topic, i18nLanguage: i18n.language }),
            ],
          }),
        ],
      }),
    }),
  });
}
export default WeatherGuideModal;
