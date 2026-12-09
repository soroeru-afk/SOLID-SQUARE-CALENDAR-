export type Theme = "JAPAN" | "WHITE" | "GRAY" | "MONOTONE" | "BLACK" | "NAVY" | "PEPER" | "ROSE";
export type TextSize = "SM" | "MD" | "LG";
export type FontType = "SANS" | "MONO" | "SERIF";

export function getThemeColors(theme: Theme) {
  if (theme === "WHITE") {
    return {
      isDark: false,
      bg: "bg-white",
      bgHover: "hover:bg-neutral-100",
      panelBg: "bg-white",
      itemBg: "bg-white",
      itemBgHover: "hover:bg-neutral-100",
      border: "border-neutral-300",
      borderStrong: "border-neutral-500",
      borderHover: "hover:border-neutral-900",
      textMain: "text-neutral-900",
      textSub: "text-neutral-600",
      textSubHover: "hover:text-neutral-900",
      textDim: "text-neutral-400",
      dateNum: "text-neutral-400",
      dateNumToday: "text-neutral-900",
      accentBg: "bg-neutral-100",
      accentBgHover: "hover:bg-neutral-200",
      activeBg: "bg-neutral-900",
      activeText: "text-white",
      ring: "ring-neutral-400",
      todayRing: "ring-neutral-900",
      todayBorder: "border-neutral-900",
      todayBadge: "bg-neutral-900 text-white",
      todayStripe: "today-stripe-white",
      monthWatermark: "text-neutral-900 opacity-[0.08]",
      shadow: "shadow-none",
      shadowLg: "shadow-xl shadow-black/10",
    };
  }

  if (theme === "GRAY") {
    return {
      isDark: false,
      bg: "bg-[#dcdcdc]",
      bgHover: "hover:bg-neutral-300",
      panelBg: "bg-[#e5e5e5]",
      itemBg: "bg-[#f8f8f8]",
      itemBgHover: "hover:bg-neutral-200",
      border: "border-neutral-400",
      borderStrong: "border-neutral-600",
      borderHover: "hover:border-neutral-900",
      textMain: "text-neutral-900",
      textSub: "text-neutral-600",
      textSubHover: "hover:text-neutral-900",
      textDim: "text-neutral-500",
      dateNum: "text-neutral-500",
      dateNumToday: "text-neutral-900",
      accentBg: "bg-neutral-300",
      accentBgHover: "hover:bg-neutral-300",
      activeBg: "bg-neutral-800",
      activeText: "text-white",
      ring: "ring-neutral-500",
      todayRing: "ring-neutral-800",
      todayBorder: "border-neutral-800",
      todayBadge: "bg-neutral-800 text-white",
      todayStripe: "today-stripe-gray",
      monthWatermark: "text-neutral-900 opacity-[0.09]",
      shadow: "shadow-none",
      shadowLg: "shadow-xl shadow-black/15",
    };
  }

  if (theme === "PEPER") {
    return {
      isDark: false,
      bg: "bg-[#F2EFE6]",
      bgHover: "hover:bg-[#EBE4D5]",
      panelBg: "bg-[#EBE4D5]",
      itemBg: "bg-white",
      itemBgHover: "hover:bg-[#FAF8F5]",
      border: "border-[#73634F]/35",
      borderStrong: "border-[#73634F]",
      borderHover: "hover:border-[#73634F]",
      textMain: "text-[#2D2319]",
      textSub: "text-[#73634F]",
      textSubHover: "hover:text-[#2D2319]",
      textDim: "text-[#8C7D6B]",
      dateNum: "text-[#524637]",
      dateNumToday: "text-[#D95430]",
      accentBg: "bg-[#E5DEC9]",
      accentBgHover: "hover:bg-[#DACFBA]",
      activeBg: "bg-[#D95430]",
      activeText: "text-white",
      ring: "ring-[#73634F]/40",
      todayRing: "ring-[#D95430]",
      todayBorder: "border-[#D95430]",
      todayBadge: "bg-[#D95430] text-white",
      todayStripe: "today-stripe-peper",
      monthWatermark: "text-[#73634F] opacity-[0.09]",
      shadow: "shadow-none",
      shadowLg: "shadow-xl shadow-[#73634F]/15",
    };
  }

  if (theme === "MONOTONE") {
    return {
      isDark: true,
      bg: "bg-zinc-950",
      bgHover: "hover:bg-zinc-800",
      panelBg: "bg-black", // Header and Sidebar look
      itemBg: "bg-zinc-900",
      itemBgHover: "hover:bg-zinc-800",
      border: "border-zinc-800",
      borderStrong: "border-zinc-700",
      borderHover: "hover:border-zinc-600",
      textMain: "text-zinc-100",
      textSub: "text-zinc-400",
      textSubHover: "hover:text-zinc-200",
      textDim: "text-zinc-600",
      dateNum: "text-zinc-700",
      dateNumToday: "text-zinc-300",
      accentBg: "bg-zinc-900",
      accentBgHover: "hover:bg-zinc-800",
      activeBg: "bg-zinc-800",
      activeText: "text-white",
      ring: "ring-zinc-700",
      todayRing: "ring-zinc-600",
      todayBorder: "border-zinc-600",
      todayBadge: "bg-zinc-200 text-zinc-950",
      todayStripe: "today-stripe-dark",
      monthWatermark: "text-zinc-100 opacity-[0.09]",
      shadow: "shadow-none",
      shadowLg: "shadow-2xl shadow-black",
    };
  }

  if (theme === "BLACK") {
    return {
      isDark: true,
      bg: "bg-[#14161a]",
      bgHover: "hover:bg-[#1c2026]",
      panelBg: "bg-[#0b0c0d]",
      itemBg: "bg-[#181b20]",
      itemBgHover: "hover:bg-[#252932]",
      border: "border-[#252932]",
      borderStrong: "border-[#353c48]",
      borderHover: "hover:border-[#4b5565]",
      textMain: "text-[#e1e4ea]",
      textSub: "text-[#7b8494]",
      textSubHover: "hover:text-[#b8c2d1]",
      textDim: "text-[#4a5260]",
      dateNum: "text-[#353c48]",
      dateNumToday: "text-[#9aa1b0]",
      accentBg: "bg-[#181b20]",
      accentBgHover: "hover:bg-[#252932]",
      activeBg: "bg-[#2b313c]",
      activeText: "text-white",
      ring: "ring-[#353c48]",
      todayRing: "ring-[#4b5565]",
      todayBorder: "border-[#4b5565]",
      todayBadge: "bg-[#353c48] text-[#e1e4ea]",
      todayStripe: "today-stripe-dark",
      monthWatermark: "text-[#e1e4ea] opacity-[0.09]",
      shadow: "shadow-none",
      shadowLg: "shadow-2xl shadow-black/80",
    };
  }

  if (theme === "ROSE") {
    return {
      isDark: true,
      bg: "bg-[#0f0404]",
      bgHover: "hover:bg-[#331111]",
      panelBg: "bg-[#080202]", // Header and Sidebar look
      itemBg: "bg-[#1f0909]",
      itemBgHover: "hover:bg-[#331111]",
      border: "border-[#331111]",
      borderStrong: "border-[#4d1a1a]",
      borderHover: "hover:border-[#662222]",
      textMain: "text-[#fdf2f2]",
      textSub: "text-[#c26666]",
      textSubHover: "hover:text-[#e68a8a]",
      textDim: "text-[#8a3333]",
      dateNum: "text-[#4d1a1a]",
      dateNumToday: "text-[#fdf2f2]",
      accentBg: "bg-[#1f0909]",
      accentBgHover: "hover:bg-[#331111]",
      activeBg: "bg-[#331111]",
      activeText: "text-[#fdf2f2]",
      ring: "ring-[#4d1a1a]",
      todayRing: "ring-[#662222]",
      todayBorder: "border-[#662222]",
      todayBadge: "bg-[#c26666] text-white",
      todayStripe: "today-stripe-rose",
      monthWatermark: "text-[#fdf2f2] opacity-[0.09]",
      shadow: "shadow-none",
      shadowLg: "shadow-2xl shadow-black",
    };
  }

  if (theme === "JAPAN") {
    return {
      isDark: false,
      bg: "bg-[#f8f9fa]",
      bgHover: "hover:bg-slate-100",
      panelBg: "bg-white",
      itemBg: "bg-white",
      itemBgHover: "hover:bg-slate-300",
      border: "border-slate-300",
      borderStrong: "border-slate-400",
      borderHover: "hover:border-slate-400",
      textMain: "text-slate-900",
      textSub: "text-slate-500",
      textSubHover: "hover:text-slate-800",
      textDim: "text-slate-400",
      dateNum: "text-slate-900",
      dateNumToday: "text-slate-900",
      accentBg: "bg-slate-100",
      accentBgHover: "hover:bg-slate-200",
      activeBg: "bg-slate-200",
      activeText: "text-slate-900",
      ring: "ring-slate-400",
      todayRing: "ring-slate-400",
      todayBorder: "border-slate-400",
      todayBadge: "bg-slate-800 text-white",
      todayStripe: "today-stripe-japan",
      monthWatermark: "text-slate-900 opacity-[0.08]",
      shadow: "shadow-none",
      shadowLg: "shadow-xl shadow-slate-200/50",
    };
  }

  return {
    isDark: true,
    bg: "bg-[#0B121C]",
    bgHover: "hover:bg-[#1A2A40]",
    panelBg: "bg-[#060A11]",
    itemBg: "bg-[#0E1724]",
    itemBgHover: "hover:bg-[#131F33]",
    border: "border-[#1C2C40]",
    borderStrong: "border-[#2B405C]",
    borderHover: "hover:border-[#385273]",
    textMain: "text-[#CFE1F0]",
    textSub: "text-[#6A86A1]",
    textSubHover: "hover:text-[#A3BBD1]",
    textDim: "text-[#455D75]",
    dateNum: "text-[#2B405C]",
    dateNumToday: "text-[#6A86A1]",
    accentBg: "bg-[#111B2B]",
    accentBgHover: "hover:bg-[#1A2A40]",
    activeBg: "bg-[#20334C]",
    activeText: "text-[#FFFFFF]",
    ring: "ring-[#2B405C]",
    todayRing: "ring-[#385273]",
    todayBorder: "border-[#385273]",
    todayBadge: "bg-[#2B405C] text-[#CFE1F0]",
    todayStripe: "today-stripe-dark",
    monthWatermark: "text-[#CFE1F0] opacity-[0.09]",
    shadow: "shadow-none",
    shadowLg: "shadow-2xl shadow-black/80",
  };
}

export function getTextSizeClasses(size: TextSize) {
  switch (size) {
    case "SM":
      return "text-[9px] leading-[1.4]";
    case "MD":
      return "text-[12px] leading-[1.5]";
    case "LG":
      return "text-[15px] leading-[1.6]";
    default:
      return "text-[9px]";
  }
}

export function getHeaderSizeClasses(size: TextSize) {
  switch (size) {
    case "SM":
      return "text-[10px]";
    case "MD":
      return "text-xs";
    case "LG":
      return "text-sm";
    default:
      return "text-[10px]";
  }
}

export function getDateNumberSizeClasses(size: TextSize) {
  switch (size) {
    case "SM":
      return "text-4xl";
    case "MD":
      return "text-6xl";
    case "LG":
      return "text-8xl";
    default:
      return "text-4xl";
  }
}

export function getFontFamilyClass(font: FontType) {
  switch (font) {
    case "SANS":
      return "font-sans";
    case "MONO":
      return "font-mono";
    case "SERIF":
      return "font-serif";
    default:
      return "font-sans";
  }
}
