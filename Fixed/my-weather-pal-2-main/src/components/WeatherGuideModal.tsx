// src/components/WeatherGuideModal.tsx
import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap";
import { getLang, tDict, iconCatalog } from "./WeatherGuideHelpers";

import { GuideTopicTabs } from "./GuideTopicTabs";
import { GuideSpotlightCard } from "./GuideSpotlightCard";
import { GuideIconsSection } from "./GuideIconsSection";
import { GuideAstronomySection } from "./GuideAstronomySection";
import { GuideUVSection } from "./GuideUVSection";
import { GuideAQISection } from "./GuideAQISection";
import { GuidePressureSection } from "./GuidePressureSection";
import { GuideHumiditySection } from "./GuideHumiditySection";
import { GuideWindSection } from "./GuideWindSection";

import type { WeatherGuideModalProps, IconGuideItem } from "./WeatherGuideTypes";

import { useGuideTopic, useMatchedIcon } from "./guide-hooks";

export function WeatherGuideModal({
  isOpen,
  onClose,
  initialTopic = "all",
  selectedWeatherCode,
}: WeatherGuideModalProps) {
  const { t, i18n } = useTranslation();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const { topic, setTopic, lang, showSpotlight } = useGuideTopic(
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-3 lg:p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
      <FocusTrap active={true} onDeactivate={onClose} initialFocusRef={closeButtonRef}>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-modal-title"
          className="relative w-full max-w-sm sm:max-w-md md:max-w-lg lg:max-w-xl xl:max-w-2xl 2xl:max-w-4xl max-h-[95vh] sm:max-h-[90vh] bg-background border border-border/80 rounded-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="px-4 sm:px-5 py-3 sm:py-4 border-b border-border/60 flex items-center justify-between bg-card/40 flex-shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xl sm:text-2xl shrink-0" aria-hidden="true">
                📘
              </span>
              <div className="min-w-0">
                <h2
                  id="guide-modal-title"
                  className="text-sm sm:text-base lg:text-lg font-bold text-foreground truncate"
                >
                  {tDict(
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
                  )}
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground truncate">
                  {tDict(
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
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              ref={closeButtonRef}
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition cursor-pointer"
              aria-label={t("close", "Close")}
            >
              <span aria-hidden="true">✕</span>
            </button>
          </div>

          {/* Topic navigation pills */}
          <GuideTopicTabs
            activeTopic={topic}
            onTopicChange={setTopic}
            i18nLanguage={i18n.language}
          />

          {/* Scrollable content body */}
          <div
            className="flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 space-y-4 sm:space-y-5 lg:space-y-6"
            role="tabpanel"
          >
            {/* C3: the "Currently Selected Condition" spotlight renders only where it
                is relevant — the Overview and the Icons & WMO tab. It used to render
                on every topic, so tapping "UV Index Scale" put a wide condition card
                above the UV table and pushed the table the reader asked for down the
                screen. `showSpotlight` comes from useGuideTopic (SPOTLIGHT_TOPICS). */}
            {showSpotlight && (
              <GuideSpotlightCard
                matchedItem={matchedItem ?? undefined}
                selectedWeatherCode={selectedWeatherCode}
                i18nLanguage={i18n.language}
              />
            )}

            {/* SECTION: ICONS & WMO */}
            <GuideIconsSection
              topic={topic}
              selectedWeatherCode={selectedWeatherCode}
              i18nLanguage={i18n.language}
            />

            {/* SECTION: SUN & MOON ASTRONOMY */}
            <GuideAstronomySection topic={topic} i18nLanguage={i18n.language} />

            {/* SECTION: UV INDEX */}
            <GuideUVSection topic={topic} i18nLanguage={i18n.language} />

            {/* SECTION: AQI & PM2.5 */}
            <GuideAQISection topic={topic} i18nLanguage={i18n.language} />

            {/* SECTION: BAROMETRIC PRESSURE */}
            <GuidePressureSection topic={topic} i18nLanguage={i18n.language} />

            {/* SECTION: HUMIDITY & DEW POINT */}
            <GuideHumiditySection topic={topic} i18nLanguage={i18n.language} />

            {/* SECTION: WIND & BEAUFORT SCALE */}
            <GuideWindSection topic={topic} i18nLanguage={i18n.language} />
          </div>
        </div>
      </FocusTrap>
    </div>
  );
}

export default WeatherGuideModal;
