// src/components/GuideTopicTabs.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers";
import type { GuideTopicItem } from "./WeatherGuideTypes";

import type { GuideTopic } from "./WeatherGuideTypes";

interface GuideTopicTabsProps {
  activeTopic: GuideTopic;
  onTopicChange: (topic: GuideTopic) => void;
  i18nLanguage: string;
}

export function GuideTopicTabs({ activeTopic, onTopicChange, i18nLanguage }: GuideTopicTabsProps) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);

  const topics: GuideTopicItem[] = [
    {
      id: "all",
      label: tDict(
        {
          en: "Overview",
          th: "ภาพรวมทั้งหมด",
          ja: "全概要",
          ko: "전체 개요",
          zh: "全部总览",
          es: "Resumen",
          fr: "Vue d'ensemble",
          de: "Übersicht",
          id: "Ringkasan",
          vi: "Tổng quan",
          pt: "Visão Geral",
          ru: "Обзор",
          ar: "نظرة عامة",
          hi: "अवलोकन",
        },
        lang,
      ),
      icon: "📖",
    },
    {
      id: "icons",
      label: tDict(
        {
          en: "Weather Icons & WMO",
          th: "ไอคอนสภาพอากาศ & WMO",
          ja: "気象アイコンとWMOコード",
          ko: "날씨 아이콘 및 WMO 코드",
          zh: "天气图标与WMO",
          es: "Iconos y Códigos WMO",
          fr: "Icônes et Codes WMO",
          de: "Wettersymbole & WMO",
          id: "Ikon Cuaca & WMO",
          vi: "Biểu tượng thời tiết & WMO",
          pt: "Ícones de Tempo e WMO",
          ru: "Значки погоды и WMO",
          ar: "رموز الطقس وWMO",
          hi: "मौसम आइकन और WMO",
        },
        lang,
      ),
      icon: "🌤️",
    },
    {
      id: "astronomy",
      label: tDict(
        {
          en: "Sun & Moon Trajectory",
          th: "วิถีดวงอาทิตย์ & จันทร์",
          ja: "太陽と月の軌道",
          ko: "태양과 달의 궤적",
          zh: "日月运行轨迹",
          es: "Trayectoria Solar y Lunar",
          fr: "Trajectoire Soleil & Lune",
          de: "Sonnen- & Mondbahn",
          id: "Lintasan Matahari & Bulan",
          vi: "Quỹ đạo Mặt Trời & Trăng",
          pt: "Trajetória do Sol e da Lua",
          ru: "Траектория Солнца и Луны",
          ar: "مسار الشمس والقمر",
          hi: "सूर्य और चंद्रमा का प्रक्षेपवक्र",
        },
        lang,
      ),
      icon: "☀️🌙",
    },
    {
      id: "uv",
      label: tDict(
        {
          en: "UV Index Scale",
          th: "ดัชนีรังสียูวี (UV)",
          ja: "UVインデックス指標",
          ko: "자외선(UV) 지수",
          zh: "紫外线指数 (UV)",
          es: "Índice UV",
          fr: "Indice UV",
          de: "UV-Index",
          id: "Indeks UV",
          vi: "Chỉ số UV",
          pt: "Índice UV",
          ru: "Индекс УФ",
          ar: "مؤشر الأشعة فوق البنفسجية",
          hi: "यूवी सूचकांक",
        },
        lang,
      ),
      icon: "🧴",
    },
    {
      id: "aqi",
      label: tDict(
        {
          en: "Air Quality & PM2.5",
          th: "คุณภาพอากาศ & PM2.5",
          ja: "空気質 (AQI) と PM2.5",
          ko: "공기질 (AQI) 및 미세먼지",
          zh: "空气质量与PM2.5",
          es: "Calidad del Aire y PM2.5",
          fr: "Qualité de l'Air & PM2.5",
          de: "Luftqualität & PM2.5",
          id: "Kualitas Udara & PM2.5",
          vi: "Chất lượng không khí & PM2.5",
          pt: "Qualidade do Ar e PM2.5",
          ru: "Качество воздуха и PM2.5",
          ar: "جودة الهواء وPM2.5",
          hi: "वायु गुणवत्ता और PM2.5",
        },
        lang,
      ),
      icon: "🍃",
    },
    {
      id: "pressure",
      label: tDict(
        {
          en: "Barometric Pressure",
          th: "ความกดอากาศ (Pressure)",
          ja: "気圧 (hPa)",
          ko: "기압 (hPa)",
          zh: "气压变化",
          es: "Presión Barométrica",
          fr: "Pression Barométrique",
          de: "Luftdruck",
          id: "Tekanan Barometrik",
          vi: "Áp suất khí quyển",
          pt: "Pressão Barométrica",
          ru: "Барометрическое давление",
          ar: "الضغط الجوي",
          hi: "वायुमंडलीय दबाव",
        },
        lang,
      ),
      icon: "🧭",
    },
    {
      id: "humidity",
      label: tDict(
        {
          en: "Humidity & Dew Point",
          th: "ความชื้น & จุดน้ำค้าง",
          ja: "湿度と露点温度",
          ko: "습도 및 이슬점",
          zh: "湿度与露点",
          es: "Humedad y Punto de Rocío",
          fr: "Humidité & Point de Rosée",
          de: "Luftfeuchtigkeit & Taupunkt",
          id: "Kelembaban & Titik Embun",
          vi: "Độ ẩm & Điểm sương",
          pt: "Umidade e Ponto de Orvalho",
          ru: "Влажность и точка росы",
          ar: "الرطوبة ونقطة الندى",
          hi: "आर्द्रता और ओस बिंदु",
        },
        lang,
      ),
      icon: "💧",
    },
    {
      id: "wind",
      label: tDict(
        {
          en: "Wind & Beaufort Scale",
          th: "ระดับลม & โบฟอร์ต",
          ja: "風速とビューフォート風力階級",
          ko: "풍속 및 보퍼트 계급",
          zh: "风力与蒲福风级",
          es: "Viento y Escala Beaufort",
          fr: "Vent & Échelle de Beaufort",
          de: "Wind & Beaufort-Skala",
          id: "Angin & Skala Beaufort",
          vi: "Gió & Thang Beaufort",
          pt: "Vento e Escala Beaufort",
          ru: "Ветер и шкала Бофорта",
          ar: "الرياح ومقياس بوفورت",
          hi: "हवा और ब्यूफोर्ट पैमाना",
        },
        lang,
      ),
      icon: "💨",
    },
  ];

  return (
    <div className="px-3 sm:px-4 py-2.5 border-b border-border/50 bg-card/20 flex gap-2 overflow-x-auto scrollbar-none">
      {topics.map((tItem) => (
        <button
          key={tItem.id}
          type="button"
          onClick={() => onTopicChange(tItem.id)}
          className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 min-h-[44px] ${
            activeTopic === tItem.id
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-muted/40 text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          }`}
        >
          <span className="shrink-0">{tItem.icon}</span>
          <span>{tItem.label}</span>
        </button>
      ))}
    </div>
  );
}

export default GuideTopicTabs;
