// src/components/WeatherRadar.tsx
import React, { useState, useEffect, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Weather } from "@/lib/weather";
import {
  type RainViewerData,
  type RainViewerFrame,
  getRainViewerMetadata,
  lon2tile,
  lat2tile,
  getRadarTileUrl,
  getBaseMapTileUrl,
} from "@/lib/rainViewer";
import { describe } from "@/lib/weather";

export interface WeatherRadarProps {
  weather?: Weather | null;
  lat?: number;
  lon?: number;
  cityName?: string;
}

const RADAR_DICT_EN = {
  title: "Live Rain Radar",
  subtitle: "Real-time precipitation & storm tracking",
  play: "Play Loop",
  pause: "Pause",
  recenter: "Recenter City",
  opacity: "Radar Opacity",
  light: "Light",
  moderate: "Moderate",
  heavy: "Heavy",
  severe: "Severe / Hail",
  zoomIn: "Zoom In",
  zoomOut: "Zoom Out",
  loadingRadar: "Loading radar stream...",
  hidePin: "Hide Pin",
  showPin: "Show Pin",
  futureTimeline: "Future Rain Timeline (Next 6 Hours)",
  noRainNext6h: "No rain expected in the next 6 hours",
  clearOutlook: "Clear Outlook",
  thisHour: "this hour",
  inHours: "in {h} hours",
  rainExpected: "Rain expected {time} ({prob}% chance)",
  highChance: "High Chance",
  moderateRain: "Moderate Rain",
  now: "Now",
  live: "LIVE",
  agoMins: "{m}m ago",
  inMins: "in {m}m",
  radarFrame: "Radar Frame",
};

type RadarDictKey = keyof typeof RADAR_DICT_EN;

const RADAR_DICT_ALL: Record<string, Record<RadarDictKey, string>> = {
  en: RADAR_DICT_EN,
  th: {
    title: "เรดาร์ตรวจฝนสด",
    subtitle: "ติดตามกลุ่มฝนฟ้าคะนองและพายุแบบเรียลไทม์",
    play: "เล่นภาพเคลื่อนไหว",
    pause: "หยุดชั่วคราว",
    recenter: "กลับมาที่เมืองนี้",
    opacity: "ความโปร่งแสงเรดาร์",
    light: "เบาบาง",
    moderate: "ปานกลาง",
    heavy: "หนัก",
    severe: "หนักมาก / ลูกเห็บ",
    zoomIn: "ซูมเข้า",
    zoomOut: "ซูมออก",
    loadingRadar: "กำลังโหลดข้อมูลเรดาร์สด...",
    hidePin: "ซ่อนหมุด",
    showPin: "แสดงหมุด",
    futureTimeline: "พยากรณ์ฝนล่วงหน้า (6 ชั่วโมงถัดไป)",
    noRainNext6h: "ไม่มีฝนตกในอีก 6 ชั่วโมงข้างหน้า",
    clearOutlook: "แห้ง/แจ่มใส",
    thisHour: "ในชั่วโมงนี้",
    inHours: "ในอีก {h} ชั่วโมง",
    rainExpected: "คาดว่าฝนจะตก {time} (โอกาส {prob}%)",
    highChance: "โอกาสฝนสูง",
    moderateRain: "ฝนปานกลาง",
    now: "ตอนนี้",
    live: "สด",
    agoMins: "{m} นาทีที่แล้ว",
    inMins: "อีก {m} นาที",
    radarFrame: "เฟรมเรดาร์",
  },
  es: {
    title: "Radar de Lluvia en Vivo",
    subtitle: "Seguimiento de tormentas y precipitaciones en tiempo real",
    play: "Reproducir",
    pause: "Pausar",
    recenter: "Centrar Ciudad",
    opacity: "Opacidad",
    light: "Ligera",
    moderate: "Moderada",
    heavy: "Fuerte",
    severe: "Severa / Granizo",
    zoomIn: "Acercar",
    zoomOut: "Alejar",
    loadingRadar: "Cargando radar...",
    hidePin: "Ocultar Marcador",
    showPin: "Mostrar Marcador",
    futureTimeline: "Línea de lluvia prevista (próximas 6 horas)",
    noRainNext6h: "No se esperan lluvias en las próximas 6 horas",
    clearOutlook: "Despejado",
    thisHour: "en esta hora",
    inHours: "en {h} horas",
    rainExpected: "Se espera lluvia {time} ({prob}% de probabilidad)",
    highChance: "Alta probabilidad",
    moderateRain: "Lluvia moderada",
    now: "Ahora",
    live: "EN VIVO",
    agoMins: "hace {m} min",
    inMins: "en {m} min",
    radarFrame: "Marco de radar",
  },
  ja: {
    title: "リアルタイム雨雲レーダー",
    subtitle: "降水量と台風・雨雲の最新動向",
    play: "再生",
    pause: "一時停止",
    recenter: "街を再センタリング",
    opacity: "レーダー透過度",
    light: "弱い雨",
    moderate: "並の雨",
    heavy: "強い雨",
    severe: "激しい雨・雹",
    zoomIn: "拡大",
    zoomOut: "縮小",
    loadingRadar: "レーダー画像を読み込み中...",
    hidePin: "ピンを非表示",
    showPin: "ピンを表示",
    futureTimeline: "今後の降水タイムライン (今後6時間)",
    noRainNext6h: "今後6時間は雨の心配はありません",
    clearOutlook: "快晴・乾燥",
    thisHour: "1時間以内",
    inHours: "{h}時間後",
    rainExpected: "{time}に雨の予報 (確率 {prob}%)",
    highChance: "高確率の雨",
    moderateRain: "並の雨",
    now: "現在",
    live: "LIVE",
    agoMins: "{m}分前",
    inMins: "{m}分後",
    radarFrame: "レーダーフレーム",
  },
  zh: {
    title: "实时降雨雷达图",
    subtitle: "实时追踪降水分布与强对流天气",
    play: "播放动态",
    pause: "暂停",
    recenter: "重新定位于当前城市",
    opacity: "雷达透明度",
    light: "小雨",
    moderate: "中雨",
    heavy: "大雨",
    severe: "暴雨 / 冰雹",
    zoomIn: "放大",
    zoomOut: "缩小",
    loadingRadar: "正在加载雷达回波图...",
    hidePin: "隐藏图钉",
    showPin: "显示图钉",
    futureTimeline: "未来降雨时间线 (未来 6 小时)",
    noRainNext6h: "未来 6 小时内无降水",
    clearOutlook: "晴朗干燥",
    thisHour: "当前一小时内",
    inHours: "{h} 小时后",
    rainExpected: "预计 {time} 降雨 (概率 {prob}%)",
    highChance: "降雨概率高",
    moderateRain: "中雨",
    now: "当前",
    live: "实时",
    agoMins: "{m} 分钟前",
    inMins: "{m} 分钟后",
    radarFrame: "雷达画面",
  },
  hi: {
    title: "लाइव वर्षा रडार",
    subtitle: "वास्तविक समय बारिश और तूफान ट्रैकिंग",
    play: "चलाएं",
    pause: "रोकें",
    recenter: "शहर केंद्रित करें",
    opacity: "रडार पारदर्शिता",
    light: "हल्की",
    moderate: "मध्यम",
    heavy: "भारी",
    severe: "अत्यधिक / ओले",
    zoomIn: "ज़ूम इन",
    zoomOut: "ज़ूम आउट",
    loadingRadar: "रडार डेटा लोड हो रहा है...",
    hidePin: "पिन छिपाएं",
    showPin: "पिन दिखाएं",
    futureTimeline: "आगामी वर्षा समयरेखा (अगले 6 घंटे)",
    noRainNext6h: "अगले 6 घंटों में बारिश की संभावना नहीं है",
    clearOutlook: "साफ मौसम",
    thisHour: "इस घंटे में",
    inHours: "{h} घंटे में",
    rainExpected: "{time} बारिश की संभावना ({prob}% संभावना)",
    highChance: "अधिक संभावना",
    moderateRain: "मध्यम वर्षा",
    now: "अभी",
    live: "लाइव",
    agoMins: "{m} मि पहले",
    inMins: "{m} मि में",
    radarFrame: "रडार फ्रेम",
  },
  fr: {
    title: "Radar des Pluies en Direct",
    subtitle: "Suivi des précipitations et des orages en temps réel",
    play: "Lecture",
    pause: "Pause",
    recenter: "Recentrer la ville",
    opacity: "Opacité",
    light: "Faible",
    moderate: "Modérée",
    heavy: "Forte",
    severe: "Violente / Grêle",
    zoomIn: "Zoom avant",
    zoomOut: "Zoom arrière",
    loadingRadar: "Chargement du radar...",
    hidePin: "Masquer le repère",
    showPin: "Afficher le repère",
    futureTimeline: "Prévision des pluies (6 prochaines heures)",
    noRainNext6h: "Aucune pluie prévue dans les 6 prochaines heures",
    clearOutlook: "Temps sec",
    thisHour: "dans l'heure",
    inHours: "dans {h} heures",
    rainExpected: "Pluie prévue {time} (probabilité {prob}%)",
    highChance: "Forte probabilité",
    moderateRain: "Pluie modérée",
    now: "Actuel",
    live: "EN DIRECT",
    agoMins: "il y a {m} min",
    inMins: "dans {m} min",
    radarFrame: "Image radar",
  },
  de: {
    title: "Live-Regenradar",
    subtitle: "Echtzeit-Niederschlags- und Gewitterverfolgung",
    play: "Abspielen",
    pause: "Pause",
    recenter: "Stadt zentrieren",
    opacity: "Radar-Transparenz",
    light: "Leicht",
    moderate: "Mäßig",
    heavy: "Stark",
    severe: "Unwetter / Hagel",
    zoomIn: "Vergrößern",
    zoomOut: "Verkleinern",
    loadingRadar: "Radar wird geladen...",
    hidePin: "Pin ausblenden",
    showPin: "Pin anzeigen",
    futureTimeline: "Niederschlagsvorschau (Nächste 6 Stunden)",
    noRainNext6h: "Kein Regen in den nächsten 6 Stunden erwartet",
    clearOutlook: "Trocken / Heiter",
    thisHour: "in dieser Stunde",
    inHours: "in {h} Stunden",
    rainExpected: "Regen erwartet {time} ({prob}% Wahrscheinlichkeit)",
    highChance: "Hohes Regenrisiko",
    moderateRain: "Mäßiger Regen",
    now: "Jetzt",
    live: "LIVE",
    agoMins: "vor {m} Min",
    inMins: "in {m} Min",
    radarFrame: "Radarbild",
  },
  pt: {
    title: "Radar de Chuva em Tempo Real",
    subtitle: "Rastreamento ao vivo de precipitação e tempestades",
    play: "Reproduzir",
    pause: "Pausar",
    recenter: "Centralizar Cidade",
    opacity: "Opacidade do Radar",
    light: "Fraca",
    moderate: "Moderada",
    heavy: "Forte",
    severe: "Severa / Granizo",
    zoomIn: "Aproximar",
    zoomOut: "Afastar",
    loadingRadar: "Carregando radar...",
    hidePin: "Ocultar Marcador",
    showPin: "Mostrar Marcador",
    futureTimeline: "Linha do tempo de chuva (próximas 6 horas)",
    noRainNext6h: "Sem chuva prevista para as próximas 6 horas",
    clearOutlook: "Tempo firme",
    thisHour: "nesta hora",
    inHours: "em {h} horas",
    rainExpected: "Chuva prevista {time} ({prob}% de probabilidade)",
    highChance: "Alta probabilidade",
    moderateRain: "Chuva moderada",
    now: "Agora",
    live: "AO VIVO",
    agoMins: "há {m} min",
    inMins: "em {m} min",
    radarFrame: "Quadro do radar",
  },
  ru: {
    title: "Онлайн Радар Осадков",
    subtitle: "Отслеживание дождей и гроз в реальном времени",
    play: "Воспроизведение",
    pause: "Пауза",
    recenter: "К центру города",
    opacity: "Прозрачность радара",
    light: "Слабый",
    moderate: "Умеренный",
    heavy: "Сильный",
    severe: "Шторм / Град",
    zoomIn: "Приблизить",
    zoomOut: "Отдалить",
    loadingRadar: "Загрузка радара...",
    hidePin: "Скрыть метку",
    showPin: "Показать метку",
    futureTimeline: "Прогноз осадков (на 6 часов)",
    noRainNext6h: "Осадков в ближайшие 6 часов не ожидается",
    clearOutlook: "Ясно / Без осадков",
    thisHour: "в течение часа",
    inHours: "через {h} ч",
    rainExpected: "Ожидается дождь {time} (вероятность {prob}%)",
    highChance: "Высокая вероятность",
    moderateRain: "Умеренный дождь",
    now: "Сейчас",
    live: "ЭФИР",
    agoMins: "{m} мин назад",
    inMins: "через {m} мин",
    radarFrame: "Кадр радара",
  },
  ar: {
    title: "رادار الأمطار المباشر",
    subtitle: "متابعة الأمطار والعواصف في الوقت الفعلي",
    play: "تشغيل",
    pause: "إيقاف مؤقت",
    recenter: "إعادة التمركز",
    opacity: "شفافية الرادار",
    light: "خفيف",
    moderate: "متوسط",
    heavy: "غزير",
    severe: "عاصف / بَرَد",
    zoomIn: "تكبير",
    zoomOut: "تصغير",
    loadingRadar: "جارٍ تحميل الرادار...",
    hidePin: "إخفاء الدبوس",
    showPin: "إظهار الدبوس",
    futureTimeline: "جدول الأمطار القادمة (خلال 6 ساعات)",
    noRainNext6h: "لا يُتوقع هطول أمطار خلال الساعات الست القادمة",
    clearOutlook: "أجواء صحوة",
    thisHour: "خلال هذه الساعة",
    inHours: "خلال {h} ساعات",
    rainExpected: "أمطار متوقعة {time} (احتمال {prob}%)",
    highChance: "فرصة هطول عالية",
    moderateRain: "أمطار معتدلة",
    now: "الآن",
    live: "مباشر",
    agoMins: "منذ {m} د",
    inMins: "خلال {m} د",
    radarFrame: "إطار الرادار",
  },
  ko: {
    title: "실시간 비구름 레이더",
    subtitle: "실시간 강수량 및 강우·태풍 이동 경로 추적",
    play: "재생",
    pause: "일시정지",
    recenter: "도시 재중심",
    opacity: "레이더 투명도",
    light: "약한 비",
    moderate: "보통 비",
    heavy: "강한 비",
    severe: "폭우 / 우박",
    zoomIn: "확대",
    zoomOut: "축소",
    loadingRadar: "레이더 데이터 로딩 중...",
    hidePin: "핀 숨기기",
    showPin: "핀 표시",
    futureTimeline: "향후 강수 타임라인 (향후 6시간)",
    noRainNext6h: "향후 6시간 동안 비 소식 없음",
    clearOutlook: "맑음 / 건조",
    thisHour: "1시간 이내",
    inHours: "{h}시간 후",
    rainExpected: "{time} 비 예상 (확률 {prob}%)",
    highChance: "강수 확률 높음",
    moderateRain: "보통 비",
    now: "현재",
    live: "라이브",
    agoMins: "{m}분 전",
    inMins: "{m}분 후",
    radarFrame: "레이더 프레임",
  },
  id: {
    title: "Radar Hujan Langsung",
    subtitle: "Pemantauan presipitasi dan badai secara real-time",
    play: "Putar Loop",
    pause: "Jeda",
    recenter: "Pusatkan Kota",
    opacity: "Transparansi Radar",
    light: "Ringan",
    moderate: "Sedang",
    heavy: "Lebat",
    severe: "Ekstrem / Es",
    zoomIn: "Perbesar",
    zoomOut: "Perkecil",
    loadingRadar: "Memuat radar langsung...",
    hidePin: "Sembunyikan Pin",
    showPin: "Tampilkan Pin",
    futureTimeline: "Lini Masa Hujan (6 Jam ke Depan)",
    noRainNext6h: "Tidak ada perkiraan hujan dalam 6 jam ke depan",
    clearOutlook: "Cerah & Kering",
    thisHour: "dalam jam ini",
    inHours: "dalam {h} jam",
    rainExpected: "Hujan diperkirakan {time} (kemungkinan {prob}%)",
    highChance: "Peluang Tinggi",
    moderateRain: "Hujan Sedang",
    now: "Sekarang",
    live: "LANGSUNG",
    agoMins: "{m} mnt lalu",
    inMins: "dalam {m} mnt",
    radarFrame: "Bingkai Radar",
  },
  vi: {
    title: "Rada Mưa Trực Tiếp",
    subtitle: "Theo dõi lượng mưa và giông bão theo thời gian thực",
    play: "Phát chuyển động",
    pause: "Tạm dừng",
    recenter: "Căn giữa thành phố",
    opacity: "Độ mờ rada",
    light: "Nhẹ",
    moderate: "Vừa",
    heavy: "To",
    severe: "Rất to / Mưa đá",
    zoomIn: "Phóng to",
    zoomOut: "Thu nhỏ",
    loadingRadar: "Đang tải dữ liệu rada...",
    hidePin: "Ẩn ghim",
    showPin: "Hiện ghim",
    futureTimeline: "Dự báo mưa sắp tới (6 giờ tới)",
    noRainNext6h: "Không có mưa trong 6 giờ tới",
    clearOutlook: "Khô ráo / Tạnh ráo",
    thisHour: "trong giờ này",
    inHours: "trong {h} giờ tới",
    rainExpected: "Dự kiến có mưa {time} (xác suất {prob}%)",
    highChance: "Khả năng mưa cao",
    moderateRain: "Mưa vừa",
    now: "Hiện tại",
    live: "TRỰC TIẾP",
    agoMins: "{m} phút trước",
    inMins: "trong {m} phút",
    radarFrame: "Khung hình rada",
  },
};

export const WeatherRadar: React.FC<WeatherRadarProps> = ({
  weather,
  lat: propLat,
  lon: propLon,
  cityName: propCityName,
}) => {
  const { t, i18n } = useTranslation();
  const rawLang = (i18n.language || "en").slice(0, 2).toLowerCase();
  const dict = RADAR_DICT_ALL[rawLang] ?? RADAR_DICT_EN;

  // Center coordinates (read from explicit props or weather object, fallback to Bangkok)
  const cityLat = propLat ?? weather?.place?.lat ?? 13.7563;
  const cityLon = propLon ?? weather?.place?.lon ?? 100.5018;
  const cityName = propCityName ?? weather?.place?.name ?? "City";

  // Map viewport state
  const [zoom, setZoom] = useState<number>(7);
  const [centerOffset, setCenterOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState<number>(0.75);
  const [showPin, setShowPin] = useState<boolean>(true);

  // Radar data state
  const [metadata, setMetadata] = useState<RainViewerData | null>(null);
  const [frames, setFrames] = useState<RainViewerFrame[]>([]);
  const [currentFrameIndex, setCurrentFrameIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);

  // Dragging / Pan interaction state
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset pan offset whenever city or coordinates change
  useEffect(() => {
    setCenterOffset({ x: 0, y: 0 });
  }, [cityLat, cityLon, cityName]);

  // Load RainViewer metadata
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    getRainViewerMetadata().then((data) => {
      if (!mounted) return;
      if (data && data.radar && data.radar.past) {
        setMetadata(data);
        const allFrames = [...data.radar.past, ...(data.radar.nowcast || [])];
        setFrames(allFrames);
        setCurrentFrameIndex(Math.max(0, allFrames.length - 1));
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Animation Loop for radar playback
  useEffect(() => {
    if (!isPlaying || frames.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentFrameIndex((prev) => (prev + 1) % frames.length);
    }, 700);

    return () => clearInterval(interval);
  }, [isPlaying, frames.length]);

  const handleRecenter = () => {
    setCenterOffset({ x: 0, y: 0 });
  };

  const handleZoomIn = () => {
    setZoom((z) => Math.min(z + 1, 10));
  };

  const handleZoomOut = () => {
    setZoom((z) => Math.max(z - 1, 4));
  };

  // Drag & Touch Event Handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    startOffsetRef.current = { ...centerOffset };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setCenterOffset({
      x: startOffsetRef.current.x + dx,
      y: startOffsetRef.current.y + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  // Slippy Map Math: compute which 256x256 tiles cover the container
  const containerW = 460;
  const containerH = 300;
  const tileSize = 256;

  // Center tile coordinates for the city
  const centerTileX = lon2tile(cityLon, zoom);
  const centerTileY = lat2tile(cityLat, zoom);

  // Pixel coordinate of city center in world space
  const worldCenterX = centerTileX * tileSize - centerOffset.x;
  const worldCenterY = centerTileY * tileSize - centerOffset.y;

  // Top-left pixel coordinate of visible viewport
  const viewLeft = worldCenterX - containerW / 2;
  const viewTop = worldCenterY - containerH / 2;

  // Calculate visible tile range
  const minTileX = Math.floor(viewLeft / tileSize);
  const maxTileX = Math.floor((viewLeft + containerW) / tileSize);
  const minTileY = Math.floor(viewTop / tileSize);
  const maxTileY = Math.floor((viewTop + containerH) / tileSize);

  const numTiles = Math.pow(2, zoom);

  // Generate list of tiles to render
  const visibleTiles = useMemo(() => {
    const list: { x: number; y: number; posX: number; posY: number; key: string }[] = [];
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        const wrappedX = ((tx % numTiles) + numTiles) % numTiles;
        if (ty >= 0 && ty < numTiles) {
          const posX = tx * tileSize - viewLeft;
          const posY = ty * tileSize - viewTop;
          list.push({
            x: wrappedX,
            y: ty,
            posX,
            posY,
            key: `${zoom}-${wrappedX}-${ty}`,
          });
        }
      }
    }
    return list;
  }, [minTileX, maxTileX, minTileY, maxTileY, numTiles, viewLeft, viewTop, zoom]);

  // Current radar frame path
  const activeFrame = frames[currentFrameIndex];
  const activeTimeLabel = useMemo(() => {
    if (!activeFrame) return "";
    const diffSec = Math.round((Date.now() - activeFrame.time * 1000) / 1000);
    const diffMins = Math.round(diffSec / 60);

    if (diffMins <= 2 && diffMins >= -2) {
      return `${dict.live} (${dict.now})`;
    }
    if (diffMins > 0) {
      return dict.agoMins.replace("{m}", String(diffMins));
    }
    return dict.inMins.replace("{m}", String(Math.abs(diffMins)));
  }, [activeFrame, dict]);

  // Marker screen position for current city
  const markerX = centerTileX * tileSize - viewLeft;
  const markerY = centerTileY * tileSize - viewTop;

  const pinButtonText = showPin ? dict.hidePin : dict.showPin;

  // Future precipitation forecast from weather model (Next 6 Hours)
  const futureHours = useMemo(() => {
    if (!weather?.hourly || weather.hourly.length === 0) return [];
    return weather.hourly.slice(0, 6);
  }, [weather?.hourly]);

  // Analyze upcoming rain within next 6 hours
  const upcomingRainInsight = useMemo(() => {
    if (futureHours.length === 0) return null;

    const rainHourIndex = futureHours.findIndex(
      (h) =>
        h.precipProb >= 35 ||
        (h.code >= 51 && h.code <= 67) ||
        (h.code >= 80 && h.code <= 82) ||
        h.code >= 95,
    );

    if (rainHourIndex === -1) {
      return {
        hasRain: false,
        label: dict.noRainNext6h,
        badge: dict.clearOutlook,
      };
    }

    const rainHour = futureHours[rainHourIndex];
    if (!rainHour) return null;

    const timeStr =
      rainHourIndex === 0 ? dict.thisHour : dict.inHours.replace("{h}", String(rainHourIndex + 1));

    const label = dict.rainExpected
      .replace("{time}", timeStr)
      .replace("{prob}", String(rainHour.precipProb));

    return {
      hasRain: true,
      label,
      badge: rainHour.precipProb >= 70 ? dict.highChance : dict.moderateRain,
    };
  }, [futureHours, dict]);

  return (
    <section className="p-4 rounded-2xl bg-card border border-border/70 shadow-xs text-card-foreground space-y-3">
      {/* Header with Title & Action Controls */}
      <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="text-base">📡</span>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <span>{dict.title}</span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                <span>{dict.live}</span>
              </span>
            </h3>
            <p className="text-[11px] text-muted-foreground font-normal">
              {cityName} • {dict.subtitle}
            </p>
          </div>
        </div>

        {/* Action Controls: Hide/Show Pin & Recenter */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowPin((prev) => !prev)}
            className={`text-xs font-medium px-2.5 py-1 rounded-lg border transition cursor-pointer active:scale-95 flex items-center gap-1 ${
              showPin
                ? "bg-muted/60 hover:bg-muted text-foreground border-border/50"
                : "bg-primary/10 text-primary border-primary/30"
            }`}
            title={pinButtonText}
            aria-label={pinButtonText}
          >
            <span>{showPin ? "📍" : "📍⃠"}</span>
            <span className="hidden sm:inline">{pinButtonText}</span>
          </button>

          <button
            type="button"
            onClick={handleRecenter}
            className="text-xs font-medium px-2.5 py-1 rounded-lg bg-muted/60 hover:bg-muted text-foreground border border-border/50 transition cursor-pointer active:scale-95 flex items-center gap-1"
            title={dict.recenter}
          >
            <span>🎯</span>
            <span className="hidden sm:inline">{dict.recenter}</span>
          </button>
        </div>
      </div>

      {/* Interactive Map Viewport Container */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative w-full h-[280px] sm:h-[320px] rounded-2xl overflow-hidden border border-border/60 bg-muted/20 select-none cursor-grab active:cursor-grabbing touch-none"
        style={{ touchAction: "none" }}
      >
        {/* Render Base Map Tiles */}
        <div className="absolute inset-0 pointer-events-none">
          {visibleTiles.map((t) => (
            <img
              key={`base-${t.key}`}
              src={getBaseMapTileUrl(zoom, t.x, t.y)}
              alt=""
              loading="lazy"
              className="absolute w-[256px] h-[256px] select-none"
              style={{
                left: `${t.posX}px`,
                top: `${t.posY}px`,
                filter: "saturate(0.85) contrast(1.05)",
              }}
            />
          ))}
        </div>

        {/* Render RainViewer Animated Radar Tiles */}
        {metadata && activeFrame && (
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-300"
            style={{ opacity }}
          >
            {visibleTiles.map((t) => (
              <img
                key={`radar-${activeFrame.time}-${t.key}`}
                src={getRadarTileUrl(metadata.host, activeFrame.path, zoom, t.x, t.y, 2, 1, 1)}
                alt=""
                className="absolute w-[256px] h-[256px] select-none pointer-events-none"
                style={{
                  left: `${t.posX}px`,
                  top: `${t.posY}px`,
                }}
              />
            ))}
          </div>
        )}

        {/* City Location Pin Marker */}
        {showPin &&
          markerX >= 0 &&
          markerX <= containerW &&
          markerY >= 0 &&
          markerY <= containerH && (
            <div
              className="absolute z-20 -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center"
              style={{ left: `${markerX}px`, top: `${markerY}px` }}
            >
              <div className="px-2 py-0.5 rounded-md bg-background/90 text-foreground font-bold text-[10px] shadow-sm border border-border/80 backdrop-blur-xs whitespace-nowrap mb-0.5">
                📍 {cityName}
              </div>
              <div className="w-3 h-3 rounded-full bg-primary border-2 border-background shadow-md animate-pulse" />
            </div>
          )}

        {/* Floating Zoom Controls */}
        <div className="absolute top-3 right-3 z-30 flex flex-col gap-1.5 shadow-sm">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleZoomIn();
            }}
            className="w-8 h-8 rounded-xl bg-background/90 hover:bg-background text-foreground border border-border/70 flex items-center justify-center font-bold text-sm shadow-xs backdrop-blur-md cursor-pointer active:scale-95"
            title={dict.zoomIn}
          >
            +
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleZoomOut();
            }}
            className="w-8 h-8 rounded-xl bg-background/90 hover:bg-background text-foreground border border-border/70 flex items-center justify-center font-bold text-sm shadow-xs backdrop-blur-md cursor-pointer active:scale-95"
            title={dict.zoomOut}
          >
            −
          </button>
        </div>

        {/* Active Frame Timestamp Badge */}
        <div className="absolute top-3 left-3 z-30 pointer-events-none">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-background/90 backdrop-blur-md border border-border/70 shadow-sm text-xs font-bold text-foreground">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <span>{activeTimeLabel || dict.radarFrame}</span>
          </div>
        </div>

        {/* Loading Spinner */}
        {loading && (
          <div className="absolute inset-0 bg-background/60 backdrop-blur-xs flex items-center justify-center z-40">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground bg-background/90 px-3 py-2 rounded-xl border border-border/60 shadow-md">
              <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span>{dict.loadingRadar}</span>
            </div>
          </div>
        )}
      </div>

      {/* Radar Animation Scrubber & Play/Pause Controls */}
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => setIsPlaying(!isPlaying)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer active:scale-95 border ${
            isPlaying
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-muted/70 hover:bg-muted text-foreground border-border/60"
          }`}
        >
          <span>{isPlaying ? "⏸️" : "▶️"}</span>
          <span>{isPlaying ? dict.pause : dict.play}</span>
        </button>

        {/* Scrubber slider across frames */}
        <div className="flex-1 flex flex-col justify-center">
          <input
            type="range"
            min={0}
            max={Math.max(0, frames.length - 1)}
            value={currentFrameIndex}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentFrameIndex(Number(e.target.value));
            }}
            className="w-full accent-primary h-1.5 rounded-lg bg-muted cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-muted-foreground font-medium mt-1">
            <span>−2h</span>
            <span className="font-bold text-foreground">{activeTimeLabel}</span>
            <span>{dict.now}</span>
          </div>
        </div>

        {/* Opacity slider */}
        <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="text-[11px]">💧</span>
          <input
            type="range"
            min={0.3}
            max={1.0}
            step={0.05}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            className="w-16 accent-primary h-1.5 rounded-lg bg-muted cursor-pointer"
            title={dict.opacity}
          />
        </div>
      </div>

      {/* FUTURE RAIN TIMELINE (Next 6 Hours) */}
      {futureHours.length > 0 && (
        <div className="p-3 rounded-xl bg-muted/30 border border-border/50 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <span>⏱</span>
              <span>{dict.futureTimeline}</span>
            </div>
            {upcomingRainInsight && (
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  upcomingRainInsight.hasRain
                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
                    : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                }`}
              >
                {upcomingRainInsight.badge}
              </span>
            )}
          </div>

          {upcomingRainInsight && (
            <p className="text-[11px] text-muted-foreground">{upcomingRainInsight.label}</p>
          )}

          {/* 6-Hour Horizontal Pill Strip */}
          <div className="grid grid-cols-6 gap-1.5 pt-1">
            {futureHours.map((hour, idx) => {
              const displayTime = hour.time
                ? hour.time.includes("T")
                  ? (hour.time.split("T")[1]?.slice(0, 5) ?? `+${idx + 1}h`)
                  : hour.time
                : `+${idx + 1}h`;

              const prob = hour.precipProb ?? 0;
              const probColor =
                prob >= 75
                  ? "bg-rose-500"
                  : prob >= 50
                    ? "bg-amber-500"
                    : prob >= 25
                      ? "bg-emerald-500"
                      : "bg-blue-400/40";

              const { icon } = describe(hour.code, t);

              return (
                <div
                  key={`future-${idx}-${hour.time}`}
                  className="p-1.5 rounded-lg bg-background/70 border border-border/60 flex flex-col items-center justify-between text-center gap-1 shadow-2xs"
                >
                  <span className="text-[10px] font-medium text-muted-foreground">
                    {idx === 0 ? dict.now : displayTime}
                  </span>
                  <span className="text-sm">{icon}</span>
                  <span className="text-[11px] font-bold text-foreground">
                    {Math.round(hour.temp ?? 0)}°
                  </span>
                  {/* Probability Bar */}
                  <div className="w-full space-y-0.5">
                    <div className="w-full h-1 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full ${probColor} transition-all duration-300`}
                        style={{ width: `${Math.max(8, prob)}%` }}
                      />
                    </div>
                    <span className="text-[9px] font-semibold text-muted-foreground block">
                      {prob}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Color Intensity Scale Legend */}
      <div className="pt-2 border-t border-border/40 flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <span className="text-muted-foreground font-medium">{dict.subtitle}</span>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1">
            <span className="w-3 h-2 rounded-xs bg-[#40e0d0]" />
            <span className="text-muted-foreground">{dict.light}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-3 h-2 rounded-xs bg-[#00ff00]" />
            <span className="text-muted-foreground">{dict.moderate}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-3 h-2 rounded-xs bg-[#ffff00]" />
            <span className="text-muted-foreground">{dict.heavy}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-3 h-2 rounded-xs bg-[#ff0000]" />
            <span className="text-muted-foreground">{dict.severe}</span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default WeatherRadar;
