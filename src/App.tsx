import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { get, set, del } from "idb-keyval";
import {
  LogFile,
  readLogFiles,
  createNewLogFile,
  readFileContent,
  writeFileContent,
  parseFallbackFiles,
} from "@/lib/fs";
import { Sidebar } from "@/components/Sidebar";
import { GridSqView } from "@/components/GridSqView";
import { ListView } from "@/components/ListView";
import { EditorModal } from "@/components/EditorModal";
import { Theme, getThemeColors } from "@/lib/theme";
import {
  TtsVoiceOption,
  LOCAL_EDGE_VOICE_IDS,
  LOCAL_EDGE_VOICE_OPTIONS,
  LOCAL_EDGE_PRESETS,
  getVoicePreset,
  LocalEdgeTtsHealthResult,
  isLocalEdgeVoice,
  checkLocalEdgeTtsHealth,
  formatEdgeTtsRate,
  formatEdgeTtsPitch,
  playLocalEdgeTtsQueue,
  stopLocalEdgeTts,
  updateLocalEdgeTtsVolume,
  isLocalEdgeTtsPlaying,
  subscribeLocalEdgeTtsState,
} from "@/src/localEdgeTts";
import {
  Settings2,
  X,
  ChevronDown,
  PanelLeftClose,
  PanelLeft,
  Palette,
  Maximize,
  Minimize,
  ExternalLink,
  Check,
  Play,
  Square,
  RefreshCw,
  RotateCcw,
} from "lucide-react";

const LOCAL_EDGE_PRESET_KEY = "lv_tts_local_edge_preset_v1";
const TTS_PRESETS_V2_KEY = "lv_tts_presets_v2";

const extractBrowserVoiceOptions = (): TtsVoiceOption[] => {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  const voices = window.speechSynthesis.getVoices();
  const jpVoices = voices.filter((v) => {
    const lang = (v.lang || "").toLowerCase();
    if (!lang.startsWith("ja")) return false;
    const lower = v.name.toLowerCase();
    if (
      lower.includes("ayumi") ||
      v.name.includes("あゆみ") ||
      lower.includes("sayaka") ||
      v.name.includes("さやか")
    ) {
      return false;
    }
    return true;
  });

  const rank = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes("ichiro") || name.includes("一郎")) return 0;
    if (lower.includes("haruka") || name.includes("遥")) return 1;
    if (lower.includes("nanami") || name.includes("七海")) return 2;
    if (lower.includes("keita") || name.includes("啓太")) return 3;
    return 4;
  };

  return [...jpVoices]
    .sort((a, b) => rank(a.name) - rank(b.name))
    .map((v) => {
      const lower = v.name.toLowerCase();
      let shortLabel = v.name;
      if (lower.includes("ichiro") || v.name.includes("一郎")) shortLabel = "一郎";
      else if (lower.includes("haruka") || v.name.includes("遥")) shortLabel = "遥";
      else if (lower.includes("nanami") || v.name.includes("七海")) shortLabel = "Edge七海";
      else if (lower.includes("keita") || v.name.includes("啓太")) shortLabel = "Edge啓太";
      else shortLabel = v.name.replace(/Microsoft\s*/i, "").trim();

      return {
        id: v.name,
        label: v.name,
        shortLabel,
        isLocalEdge: false,
        lang: v.lang,
      };
    });
};

const FONT_OPTIONS = [
  { label: "DEFAULT SANS", value: "ui-sans-serif, system-ui, sans-serif" },
  { label: "DEFAULT MONO", value: "ui-monospace, SFMono-Regular, monospace" },
  { label: "DEFAULT SERIF", value: "ui-serif, Georgia, serif" },
  { label: "MEIRYO", value: '"Meiryo", "メイリオ", sans-serif' },
  { label: "IMPACT", value: 'Impact, Charcoal, sans-serif' },
  { label: "ARIAL BLACK", value: '"Arial Black", Gadget, sans-serif' },
  {
    label: "NOTO SANS JP BLACK",
    value: '"Noto Sans JP", sans-serif',
    family: "Noto+Sans+JP:wght@900",
  },
  {
    label: "DELA GOTHIC ONE",
    value: '"Dela Gothic One", sans-serif',
    family: "Dela+Gothic+One",
  },
  { label: "TRAIN ONE", value: '"Train One", cursive', family: "Train+One" },
  { label: "REGGAE ONE", value: '"Reggae One", cursive', family: "Reggae+One" },
  {
    label: "DOTGOTHIC16",
    value: '"DotGothic16", sans-serif',
    family: "DotGothic16",
  },
  {
    label: "M PLUS 1P",
    value: '"M PLUS 1p", sans-serif',
    family: "M+PLUS+1p:wght@400;700",
  },
  {
    label: "NOTO SANS JP",
    value: '"Noto Sans JP", sans-serif',
    family: "Noto+Sans+JP:wght@400;700",
  },
  {
    label: "NOTO SERIF JP",
    value: '"Noto Serif JP", serif',
    family: "Noto+Serif+JP:wght@400;700",
  },
  {
    label: "SHIPPORI MINCHO",
    value: '"Shippori Mincho", serif',
    family: "Shippori+Mincho:wght@400;700",
  },
  {
    label: "HINA MINCHO",
    value: '"Hina Mincho", serif',
    family: "Hina+Mincho",
  },
  {
    label: "ZEN OLD MINCHO",
    value: '"Zen Old Mincho", serif',
    family: "Zen+Old+Mincho:wght@400;700",
  },
  { label: "ZEN DOTS", value: '"Zen Dots", cursive', family: "Zen+Dots" },
  {
    label: "RAMPART ONE",
    value: '"Rampart One", cursive',
    family: "Rampart+One",
  },
  {
    label: "KAISEI DECOL",
    value: '"Kaisei Decol", serif',
    family: "Kaisei+Decol",
  },
];

const THEME_OPTIONS: { value: Theme; label: string; swatch: string }[] = [
  { value: "JAPAN", label: "JAPAN", swatch: "#6E0005" },
  { value: "WHITE", label: "WHITE", swatch: "#FFFFFF" },
  { value: "GRAY", label: "GRAY", swatch: "#737373" },
  { value: "MONOTONE", label: "MONO", swatch: "#27272a" },
  { value: "BLACK", label: "BLACK", swatch: "#252932" },
  { value: "NAVY", label: "NAVY", swatch: "#1c2c40" },
  { value: "PEPER", label: "PAPER", swatch: "#D95430" },
  { value: "ROSE", label: "RED", swatch: "#8a2525" },
];

const loadFontDynamically = (fontValue: string) => {
  const fontOption = FONT_OPTIONS.find((f) => f.value === fontValue);
  if (fontOption && fontOption.family) {
    const linkId = `font-${fontOption.family}`;
    if (!document.getElementById(linkId)) {
      const link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${fontOption.family}&display=swap`;
      document.head.appendChild(link);
    }
  }
};

export default function App() {
  const [dirHandle, setDirHandle] = useState<any | null>(null);
  const [logs, setLogs] = useState<LogFile[]>([]);
  const [viewMode, setViewMode] = useState<"SQUARE" | "LIST">("SQUARE");
  const [selectedLog, setSelectedLog] = useState<LogFile | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isFallbackMode, setIsFallbackMode] = useState(false);
  const [theme, setTheme] = useState<Theme>("MONOTONE");
  const [textSize, setTextSize] = useState<number>(12);
  const [previewWidth, setPreviewWidth] = useState<number>(150);
  const [previewHeight, setPreviewHeight] = useState<number>(150);
  const [previewOpacity, setPreviewOpacity] = useState<number>(70);
  const [textFont, setTextFont] = useState<string>(
    "ui-sans-serif, system-ui, sans-serif",
  );
  const [dateSize, setDateSize] = useState<number>(54);
  const [dateFont, setDateFont] = useState<string>(
    '"Arial Black", Gadget, sans-serif',
  );
  const [editorTextSize, setEditorTextSize] = useState<number>(20);
  const [editorMaxWidth, setEditorMaxWidth] = useState<number>(960);
  const [editorLineHeight, setEditorLineHeight] = useState<number>(1.75);
  const [showLogTitlesSquare, setShowLogTitlesSquare] =
    useState<boolean>(false);
  const [showLogTitlesList, setShowLogTitlesList] = useState<boolean>(true);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [isThemeDropdownOpen, setIsThemeDropdownOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const [settingsTab, setSettingsTab] = useState<
    "GENERAL" | "EDITOR" | "AUDIO"
  >("GENERAL");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [systemFont, setSystemFont] = useState<string>(
    "'Space Mono', 'Rajdhani', ui-monospace, SFMono-Regular, monospace",
  );
  const [showMonthWatermark, setShowMonthWatermark] = useState<boolean>(true);
  const [monthWatermarkSize, setMonthWatermarkSize] = useState<number>(180);
  const [monthWatermarkOpacity, setMonthWatermarkOpacity] = useState<number>(10);
  const [monthWatermarkOffsetY, setMonthWatermarkOffsetY] = useState<number>(-15);

  // Audio Settings
  const [browserVoiceOptions, setBrowserVoiceOptions] = useState<TtsVoiceOption[]>([]);
  const [speechVoice, setSpeechVoice] = useState<string>(LOCAL_EDGE_VOICE_IDS.NANAMI);
  const [speechRate, setSpeechRate] = useState<number>(
    LOCAL_EDGE_PRESETS[LOCAL_EDGE_VOICE_IDS.NANAMI].rate,
  );
  const [speechVolume, setSpeechVolume] = useState<number>(
    LOCAL_EDGE_PRESETS[LOCAL_EDGE_VOICE_IDS.NANAMI].volume,
  );
  const [speechPitch, setSpeechPitch] = useState<number>(
    LOCAL_EDGE_PRESETS[LOCAL_EDGE_VOICE_IDS.NANAMI].pitch,
  );
  const [voiceRates, setVoiceRates] = useState<Record<string, number>>({
    [LOCAL_EDGE_VOICE_IDS.NANAMI]: LOCAL_EDGE_PRESETS[LOCAL_EDGE_VOICE_IDS.NANAMI].rate,
    [LOCAL_EDGE_VOICE_IDS.KEITA]: LOCAL_EDGE_PRESETS[LOCAL_EDGE_VOICE_IDS.KEITA].rate,
  });
  const [voicePitches, setVoicePitches] = useState<Record<string, number>>({
    [LOCAL_EDGE_VOICE_IDS.NANAMI]: LOCAL_EDGE_PRESETS[LOCAL_EDGE_VOICE_IDS.NANAMI].pitch,
    [LOCAL_EDGE_VOICE_IDS.KEITA]: LOCAL_EDGE_PRESETS[LOCAL_EDGE_VOICE_IDS.KEITA].pitch,
  });
  const [voiceVolumes, setVoiceVolumes] = useState<Record<string, number>>({
    [LOCAL_EDGE_VOICE_IDS.NANAMI]: LOCAL_EDGE_PRESETS[LOCAL_EDGE_VOICE_IDS.NANAMI].volume,
    [LOCAL_EDGE_VOICE_IDS.KEITA]: LOCAL_EDGE_PRESETS[LOCAL_EDGE_VOICE_IDS.KEITA].volume,
  });
  const [edgeHealth, setEdgeHealth] = useState<LocalEdgeTtsHealthResult | null>(null);
  const [isCheckingEdgeHealth, setIsCheckingEdgeHealth] = useState(false);
  const [isAudioTesting, setIsAudioTesting] = useState(false);

  const ttsVoices = useMemo<TtsVoiceOption[]>(
    () => [...LOCAL_EDGE_VOICE_OPTIONS, ...browserVoiceOptions],
    [browserVoiceOptions],
  );

  const currentVoiceOption = useMemo(() => {
    return (
      ttsVoices.find((v) => v.id === speechVoice) ||
      ttsVoices.find((v) => v.id.includes(speechVoice)) ||
      null
    );
  }, [ttsVoices, speechVoice]);

  const currentVoiceShortLabel = useMemo(() => {
    if (currentVoiceOption) return currentVoiceOption.shortLabel;
    if (speechVoice === LOCAL_EDGE_VOICE_IDS.NANAMI) return "七海";
    if (speechVoice === LOCAL_EDGE_VOICE_IDS.KEITA) return "啓太";
    if (speechVoice.toLowerCase().includes("ichiro")) return "一郎";
    if (speechVoice.toLowerCase().includes("haruka")) return "遥";
    return speechVoice || "音声";
  }, [currentVoiceOption, speechVoice]);

  const [isLoaded, setIsLoaded] = useState(false);
  const [needsResume, setNeedsResume] = useState<any | null>(null);

  // --- LOCAL STORAGE & INDEXEDDB PERSISTENCE ---
  useEffect(() => {
    try {
      const savedSettings = localStorage.getItem("solid-square-settings");
      let loadedRates: Record<string, number> = {};
      let loadedPitches: Record<string, number> = {};
      let loadedVolumes: Record<string, number> = {};
      let loadedVoice: string = LOCAL_EDGE_VOICE_IDS.NANAMI;

      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        if (parsed.theme) {
          setTheme(parsed.theme === "LIGHT" ? "WHITE" : parsed.theme);
        }
        if (parsed.textSize) setTextSize(parsed.textSize);
        if (parsed.previewWidth) setPreviewWidth(parsed.previewWidth);
        if (parsed.previewHeight) setPreviewHeight(parsed.previewHeight);
        if (parsed.previewOpacity) setPreviewOpacity(parsed.previewOpacity);
        if (parsed.textFont) setTextFont(parsed.textFont);
        if (parsed.dateSize) {
          setDateSize(parsed.dateSize === 84 ? 54 : parsed.dateSize);
        }
        if (parsed.dateFont) {
          setDateFont(
            parsed.dateFont === "ui-sans-serif, system-ui, sans-serif"
              ? '"Arial Black", Gadget, sans-serif'
              : parsed.dateFont,
          );
        }
        if (parsed.systemFont) setSystemFont(parsed.systemFont);
        if (parsed.showMonthWatermark !== undefined)
          setShowMonthWatermark(parsed.showMonthWatermark);
        if (parsed.monthWatermarkSize) {
          setMonthWatermarkSize(
            parsed.monthWatermarkSize === 104 ? 180 : parsed.monthWatermarkSize,
          );
        }
        if (parsed.monthWatermarkOpacity !== undefined)
          setMonthWatermarkOpacity(parsed.monthWatermarkOpacity);
        if (parsed.monthWatermarkOffsetY !== undefined)
          setMonthWatermarkOffsetY(parsed.monthWatermarkOffsetY);
        if (parsed.editorTextSize) setEditorTextSize(parsed.editorTextSize);
        if (parsed.editorMaxWidth) setEditorMaxWidth(parsed.editorMaxWidth);
        if (parsed.editorLineHeight)
          setEditorLineHeight(parsed.editorLineHeight);
        if (parsed.showLogTitlesSquare !== undefined)
          setShowLogTitlesSquare(parsed.showLogTitlesSquare);
        else if (parsed.showLogTitles !== undefined)
          setShowLogTitlesSquare(parsed.showLogTitles); // Legacy fallback
        if (parsed.showLogTitlesList !== undefined)
          setShowLogTitlesList(parsed.showLogTitlesList);
        if (parsed.viewMode) setViewMode(parsed.viewMode);

        if (parsed.voiceRates && typeof parsed.voiceRates === "object") {
          loadedRates = { ...parsed.voiceRates };
        }
        if (parsed.voicePitches && typeof parsed.voicePitches === "object") {
          loadedPitches = { ...parsed.voicePitches };
        }
        if (parsed.voiceVolumes && typeof parsed.voiceVolumes === "object") {
          loadedVolumes = { ...parsed.voiceVolumes };
        }
        if (parsed.speechVoice) {
          loadedVoice = parsed.speechVoice;
        }
        if (typeof parsed.speechRate === "number") {
          loadedRates[loadedVoice] = loadedRates[loadedVoice] ?? parsed.speechRate;
        }
        if (typeof parsed.speechPitch === "number") {
          loadedPitches[loadedVoice] = loadedPitches[loadedVoice] ?? parsed.speechPitch;
        }
        if (typeof parsed.speechVolume === "number") {
          loadedVolumes[loadedVoice] = loadedVolumes[loadedVoice] ?? parsed.speechVolume;
        }
      }

      // Apply recommended local Edge-TTS & Ichiro/Haruka presets once
      const presetAppliedV1 = localStorage.getItem(LOCAL_EDGE_PRESET_KEY);
      const presetAppliedV2 = localStorage.getItem(TTS_PRESETS_V2_KEY);

      if (!presetAppliedV1) {
        for (const [voiceId, preset] of Object.entries(LOCAL_EDGE_PRESETS)) {
          if (loadedRates[voiceId] === undefined) loadedRates[voiceId] = preset.rate;
          if (loadedPitches[voiceId] === undefined) loadedPitches[voiceId] = preset.pitch;
          if (loadedVolumes[voiceId] === undefined) loadedVolumes[voiceId] = preset.volume;
        }
        localStorage.setItem(LOCAL_EDGE_PRESET_KEY, "1");
      } else {
        for (const [voiceId, preset] of Object.entries(LOCAL_EDGE_PRESETS)) {
          if (loadedRates[voiceId] === undefined) loadedRates[voiceId] = preset.rate;
          if (loadedPitches[voiceId] === undefined) loadedPitches[voiceId] = preset.pitch;
          if (loadedVolumes[voiceId] === undefined) loadedVolumes[voiceId] = preset.volume;
        }
      }

      if (!presetAppliedV2) {
        const ichiroPreset = getVoicePreset("Ichiro");
        const harukaPreset = getVoicePreset("Haruka");
        loadedRates["Ichiro"] = loadedRates["Ichiro"] ?? ichiroPreset.rate;
        loadedPitches["Ichiro"] =
          loadedPitches["Ichiro"] === 1.0 || loadedPitches["Ichiro"] === undefined
            ? ichiroPreset.pitch
            : loadedPitches["Ichiro"];
        loadedVolumes["Ichiro"] = loadedVolumes["Ichiro"] ?? ichiroPreset.volume;

        loadedRates["Haruka"] = loadedRates["Haruka"] ?? harukaPreset.rate;
        loadedPitches["Haruka"] = loadedPitches["Haruka"] ?? harukaPreset.pitch;
        loadedVolumes["Haruka"] = loadedVolumes["Haruka"] ?? harukaPreset.volume;

        localStorage.setItem(TTS_PRESETS_V2_KEY, "1");
      }

      const fallbackPreset = getVoicePreset(loadedVoice);
      const initialRate = loadedRates[loadedVoice] ?? fallbackPreset.rate;
      const initialPitch = loadedPitches[loadedVoice] ?? fallbackPreset.pitch;
      const initialVolume = loadedVolumes[loadedVoice] ?? fallbackPreset.volume;

      setVoiceRates(loadedRates);
      setVoicePitches(loadedPitches);
      setVoiceVolumes(loadedVolumes);
      setSpeechVoice(loadedVoice);
      setSpeechRate(initialRate);
      setSpeechPitch(initialPitch);
      setSpeechVolume(initialVolume);

      const savedLogs = localStorage.getItem("solid-square-logs");
      if (savedLogs) {
        const parsedLogs = JSON.parse(savedLogs);
        if (Array.isArray(parsedLogs) && parsedLogs.length > 0) {
          setLogs(parsedLogs);
          setDirHandle({ name: "CACHED_DATA", isFallback: true });
          setIsFallbackMode(true);
        }
      }
    } catch (e) {
      console.error("Failed to load settings", e);
    }

    const initDirHandle = async () => {
      try {
        const handle = await get("solid-square-dir-handle");
        if (handle) {
          const permission = await handle.queryPermission({ mode: "readwrite" });
          if (permission === "granted") {
            setDirHandle(handle);
            setIsFallbackMode(false);
            setLogs(await readLogFiles(handle));
          } else {
            setNeedsResume(handle);
          }
        }
      } catch (err) {
        console.error("Failed to load dir handle from idb", err);
      }
      setIsLoaded(true);
    };

    initDirHandle();

    // Pre-load speech synthesis voices and extract JP browser voices
    const syncBrowserVoices = () => {
      setBrowserVoiceOptions(extractBrowserVoiceOptions());
    };
    if (typeof window !== "undefined" && window.speechSynthesis) {
      syncBrowserVoices();
      window.speechSynthesis.onvoiceschanged = syncBrowserVoices;
    }

    // Enforce uppercase document title to prevent PWA title duplication
    document.title = "SOLID SQUARE CALENDAR";

    const unsubscribeTts = subscribeLocalEdgeTtsState((playing) => {
      if (!playing) {
        setIsAudioTesting((prev) => (prev ? false : prev));
      }
    });
    return () => {
      unsubscribeTts();
    };
  }, []);

  useEffect(() => {
    let metaColor = "#000000";
    switch (theme) {
      case "MONOTONE":
        metaColor = "#000000";
        break;
      case "BLACK":
        metaColor = "#0b0c0d";
        break;
      case "ROSE":
        metaColor = "#080202";
        break;
      case "JAPAN":
        metaColor = "#ffffff";
        break;
      case "WHITE":
        metaColor = "#ffffff";
        break;
      case "GRAY":
        metaColor = "#e5e5e5";
        break;
      case "NAVY":
        metaColor = "#060A11";
        break;
      case "PEPER":
        metaColor = "#EBE4D5";
        break;
    }

    let metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (!metaThemeColor) {
      metaThemeColor = document.createElement('meta');
      metaThemeColor.setAttribute('name', 'theme-color');
      document.head.appendChild(metaThemeColor);
    }
    metaThemeColor.setAttribute('content', metaColor);
  }, [theme]);

  useEffect(() => {
    loadFontDynamically(textFont);
    loadFontDynamically(dateFont);
    loadFontDynamically(systemFont);
  }, [textFont, dateFont, systemFont]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setIsThemeDropdownOpen(false);
      }
    };
    if (isThemeDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isThemeDropdownOpen]);

  const runEdgeHealthCheck = useCallback(async () => {
    setIsCheckingEdgeHealth(true);
    try {
      const result = await checkLocalEdgeTtsHealth();
      setEdgeHealth(result);
    } finally {
      setIsCheckingEdgeHealth(false);
    }
  }, []);

  useEffect(() => {
    if (isThemeMenuOpen && settingsTab === "AUDIO") {
      runEdgeHealthCheck();
    }
  }, [isThemeMenuOpen, settingsTab, runEdgeHealthCheck]);

  useEffect(() => {
    if (!isLoaded || browserVoiceOptions.length === 0) return;
    if (!ttsVoices.some((v) => v.id === speechVoice)) {
      const matched = browserVoiceOptions.find((v) =>
        v.id.toLowerCase().includes(speechVoice.toLowerCase()),
      );
      if (matched) {
        const preset = getVoicePreset(matched.id);
        const migratedRate = voiceRates[matched.id] ?? voiceRates[speechVoice] ?? preset.rate;
        const migratedPitch = voicePitches[matched.id] ?? voicePitches[speechVoice] ?? preset.pitch;
        const migratedVolume = voiceVolumes[matched.id] ?? voiceVolumes[speechVoice] ?? preset.volume;
        setVoiceRates((prev) => ({ ...prev, [matched.id]: migratedRate }));
        setVoicePitches((prev) => ({ ...prev, [matched.id]: migratedPitch }));
        setVoiceVolumes((prev) => ({ ...prev, [matched.id]: migratedVolume }));
        setSpeechVoice(matched.id);
        setSpeechRate(migratedRate);
        setSpeechPitch(migratedPitch);
        setSpeechVolume(migratedVolume);
      }
    }
  }, [
    isLoaded,
    browserVoiceOptions,
    ttsVoices,
    speechVoice,
    voiceRates,
    voicePitches,
    voiceVolumes,
  ]);

  const handleAudioTestStop = useCallback(() => {
    stopLocalEdgeTts();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsAudioTesting(false);
  }, []);

  const handleVoiceChange = useCallback(
    (newVoiceId: string) => {
      if (newVoiceId === speechVoice) return;

      if (isAudioTesting) {
        handleAudioTestStop();
      }

      const updatedRates = { ...voiceRates, [speechVoice]: speechRate };
      const updatedPitches = { ...voicePitches, [speechVoice]: speechPitch };
      const updatedVolumes = { ...voiceVolumes, [speechVoice]: speechVolume };

      const preset = getVoicePreset(newVoiceId);
      const nextRate = updatedRates[newVoiceId] ?? preset.rate;
      const nextPitch = updatedPitches[newVoiceId] ?? preset.pitch;
      const nextVolume = updatedVolumes[newVoiceId] ?? preset.volume;

      updatedRates[newVoiceId] = nextRate;
      updatedPitches[newVoiceId] = nextPitch;
      updatedVolumes[newVoiceId] = nextVolume;

      setVoiceRates(updatedRates);
      setVoicePitches(updatedPitches);
      setVoiceVolumes(updatedVolumes);
      setSpeechVoice(newVoiceId);
      setSpeechRate(nextRate);
      setSpeechPitch(nextPitch);
      setSpeechVolume(nextVolume);
    },
    [
      speechVoice,
      speechRate,
      speechPitch,
      speechVolume,
      voiceRates,
      voicePitches,
      voiceVolumes,
      isAudioTesting,
      handleAudioTestStop,
    ],
  );

  const handleRateChange = useCallback(
    (val: number) => {
      setSpeechRate(val);
      setVoiceRates((prev) => ({ ...prev, [speechVoice]: val }));
    },
    [speechVoice],
  );

  const handleVolumeChange = useCallback(
    (val: number) => {
      setSpeechVolume(val);
      setVoiceVolumes((prev) => ({ ...prev, [speechVoice]: val }));
      if (isLocalEdgeTtsPlaying()) {
        updateLocalEdgeTtsVolume(val);
      }
    },
    [speechVoice],
  );

  const handlePitchChange = useCallback(
    (val: number) => {
      setSpeechPitch(val);
      setVoicePitches((prev) => ({ ...prev, [speechVoice]: val }));
    },
    [speechVoice],
  );

  const handleResetCurrentVoice = useCallback(() => {
    const preset = getVoicePreset(speechVoice);
    setSpeechRate(preset.rate);
    setSpeechPitch(preset.pitch);
    setSpeechVolume(preset.volume);
    setVoiceRates((prev) => ({ ...prev, [speechVoice]: preset.rate }));
    setVoicePitches((prev) => ({ ...prev, [speechVoice]: preset.pitch }));
    setVoiceVolumes((prev) => ({ ...prev, [speechVoice]: preset.volume }));
    if (isLocalEdgeTtsPlaying()) {
      updateLocalEdgeTtsVolume(preset.volume);
    }
  }, [speechVoice]);

  const handleResetAllVoices = useCallback(() => {
    const nextRates: Record<string, number> = {};
    const nextPitches: Record<string, number> = {};
    const nextVolumes: Record<string, number> = {};

    const allIds = new Set<string>([
      ...ttsVoices.map((v) => v.id),
      "Ichiro",
      "Haruka",
      speechVoice,
    ]);

    for (const id of allIds) {
      const preset = getVoicePreset(id);
      nextRates[id] = preset.rate;
      nextPitches[id] = preset.pitch;
      nextVolumes[id] = preset.volume;
    }

    const currentPreset = getVoicePreset(speechVoice);
    setVoiceRates(nextRates);
    setVoicePitches(nextPitches);
    setVoiceVolumes(nextVolumes);
    setSpeechRate(currentPreset.rate);
    setSpeechPitch(currentPreset.pitch);
    setSpeechVolume(currentPreset.volume);

    if (isLocalEdgeTtsPlaying()) {
      updateLocalEdgeTtsVolume(currentPreset.volume);
    }
  }, [ttsVoices, speechVoice]);

  const handleAudioTestPlay = useCallback(() => {
    handleAudioTestStop();
    const sampleText =
      "こんにちは。ローカル音声合成エンジンの再生テストです。速度、音程、音量をご確認ください。";

    if (isLocalEdgeVoice(speechVoice)) {
      setIsAudioTesting(true);
      playLocalEdgeTtsQueue({
        text: sampleText,
        voice: speechVoice,
        rate: speechRate,
        pitch: speechPitch,
        volume: speechVolume,
        onEnd: () => setIsAudioTesting(false),
        onError: () => setIsAudioTesting(false),
      });
      return;
    }

    if (typeof window !== "undefined" && window.speechSynthesis) {
      const utterance = new SpeechSynthesisUtterance(sampleText);
      const voices = window.speechSynthesis.getVoices();
      const selected =
        voices.find((v) => v.name === speechVoice || v.name.includes(speechVoice)) ||
        voices.find((v) => v.lang.includes("ja-JP"));
      if (selected) utterance.voice = selected;
      utterance.rate = speechRate;
      utterance.volume = speechVolume;
      utterance.pitch = speechPitch;
      utterance.onend = () => setIsAudioTesting(false);
      utterance.onerror = () => setIsAudioTesting(false);
      setIsAudioTesting(true);
      window.speechSynthesis.speak(utterance);
    }
  }, [handleAudioTestStop, speechVoice, speechRate, speechPitch, speechVolume]);

  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(
        "solid-square-settings",
        JSON.stringify({
          theme,
          textSize,
          previewWidth,
          previewHeight,
          previewOpacity,
          textFont,
          dateSize,
          dateFont,
          systemFont,
          showMonthWatermark,
          monthWatermarkSize,
          monthWatermarkOpacity,
          monthWatermarkOffsetY,
          editorTextSize,
          editorMaxWidth,
          editorLineHeight,
          showLogTitlesSquare,
          showLogTitlesList,
          viewMode,
          speechVoice,
          speechRate,
          speechVolume,
          speechPitch,
          voiceRates,
          voicePitches,
          voiceVolumes,
        }),
      );
    } catch (e) {
      console.error("Failed to save settings", e);
    }
  }, [
    theme,
    textSize,
    previewWidth,
    previewHeight,
    previewOpacity,
    textFont,
    dateSize,
    dateFont,
    systemFont,
    showMonthWatermark,
    monthWatermarkSize,
    monthWatermarkOpacity,
    monthWatermarkOffsetY,
    editorTextSize,
    editorMaxWidth,
    editorLineHeight,
    showLogTitlesSquare,
    showLogTitlesList,
    viewMode,
    speechVoice,
    speechRate,
    speechVolume,
    speechPitch,
    voiceRates,
    voicePitches,
    voiceVolumes,
    isLoaded,
  ]);

  useEffect(() => {
    try {
      if (logs.length > 0) {
        // Strip out non-serializable objects (like handle, fallbackFile) before saving
        const serializableLogs = logs.map((l) => ({
          name: l.name,
          dateStr: l.dateStr,
          timeStr: l.timeStr,
          title: l.title,
          content: l.content || "",
          isFallback: true,
        }));
        localStorage.setItem(
          "solid-square-logs",
          JSON.stringify(serializableLogs),
        );
      } else {
        localStorage.removeItem("solid-square-logs");
      }
    } catch (e) {
      console.error("Failed to save logs to local storage", e);
    }
  }, [logs]);
  // ---------------------------------

  const handleFallbackLoad = async (files: FileList) => {
    const fileArray = Array.from(files);
    const fetchedLogs = await parseFallbackFiles(fileArray);
    setLogs(fetchedLogs);
    setDirHandle({ name: "MEMORY_IMPORT", isFallback: true });
    setIsFallbackMode(true);
  };

  const clearDirHandle = async () => {
    setDirHandle(null);
    setLogs([]);
    setIsFallbackMode(false);
    await del("solid-square-dir-handle");
    setNeedsResume(null);
  };

  const handleNewFolder = async () => {
    if (window.self !== window.top) {
      alert("【プレビュー環境の制限】\nセキュリティ制限により、このプレビュー画面（iFrame）内ではフォルダを選択・開くことができません。\n\nアプリを新しいタブで開くか、ローカル環境でご利用ください。\n※プレビューでの一時的な読み込みには下の「DIRECTORY IMPORT」をご利用いただけます。");
      return;
    }
    try {
      const handle = await window.showDirectoryPicker({ mode: "readwrite" });
      setDirHandle(handle);
      setIsFallbackMode(false);
      setLogs(await readLogFiles(handle));
      await set("solid-square-dir-handle", handle);
      setNeedsResume(null);
    } catch (e: any) {
      if (e.name !== "AbortError") {
        console.error(e);
        if (e.message && e.message.includes("Cross origin")) {
          alert(
            "【プレビュー環境の制限】\nセキュリティ制限により、このプレビュー画面内ではフォルダの選択や開くことができません。\n\nアプリを新しいタブで開くか、ローカル環境でお試しください。",
          );
        } else {
          alert("Failed to open directory.");
        }
      }
    }
  };

  const handleResumeFolder = async () => {
    if (window.self !== window.top) {
      alert("【プレビュー環境の制限】\nセキュリティ制限により、このプレビュー画面（iFrame）内ではフォルダに再接続することができません。\n\nアプリを新しいタブで開くか、ローカル環境でご利用ください。");
      return;
    }
    try {
      if (needsResume) {
        const permission = await needsResume.requestPermission({ mode: "readwrite" });
        if (permission === "granted") {
          setDirHandle(needsResume);
          setIsFallbackMode(false);
          setLogs(await readLogFiles(needsResume));
          setNeedsResume(null);
        }
      }
    } catch (e: any) {
      console.error(e);
    }
  };

  const handleRefresh = async () => {
    if (dirHandle) {
      if (!isFallbackMode) {
        setLogs(await readLogFiles(dirHandle));
      }
    }
  };

  const handleLogClick = async (log: LogFile) => {
    try {
      let content = log.content || "";
      if (!content) {
        if (log.fallbackFile) {
          content = await readFileContent(null, log.fallbackFile);
        } else if (log.handle) {
          content = await readFileContent(log.handle);
        }
      }
      setSelectedLog({ ...log, content });
      setIsEditorOpen(true);
    } catch (e) {
      console.error(e);
      alert("Failed to read file content.");
    }
  };

  const handleNavigate = async (dir: "PREV" | "NEXT") => {
    if (!selectedLog) return;
    const currentIndex = logs.findIndex((l) => l.name === selectedLog.name);
    if (currentIndex === -1) return;

    let newIndex = currentIndex;
    if (dir === "PREV") {
      newIndex = currentIndex + 1; // older file
    } else {
      newIndex = currentIndex - 1; // newer file
    }

    if (newIndex >= 0 && newIndex < logs.length) {
      await handleLogClick(logs[newIndex]);
    }
  };

  const handleNewLog = async (date: Date) => {
    // Generate current time for the specific date
    const now = new Date();
    const specificDate = new Date(date);
    specificDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds());

    const tempLog: LogFile = {
      handle: null,
      name: `NEW_LOG_${specificDate.getTime()}`,
      dateStr:
        specificDate.getFullYear() +
        String(specificDate.getMonth() + 1).padStart(2, "0") +
        String(specificDate.getDate()).padStart(2, "0"),
      timeStr:
        String(specificDate.getHours()).padStart(2, "0") +
        String(specificDate.getMinutes()).padStart(2, "0"),
      title: "",
      content: "",
      isNew: true,
      dateObj: specificDate,
    };

    setSelectedLog(tempLog);
    setIsEditorOpen(true);
  };

  const handleSaveLog = async (logToSave: any, newContent: string) => {
    try {
      if (logToSave.isNew) {
        // Extract title from the first non-empty line of content
        let extractedTitle = "UNTITLED";
        const contentToSearch = newContent.trim();
        if (contentToSearch) {
          const match = contentToSearch.match(
            /^[\s\S]*?(?:[。！？\n]|[.!?](?:\s|$))/,
          );
          if (match) {
            extractedTitle = match[0].trim();
          } else {
            extractedTitle = contentToSearch.trim();
          }
        }

        let newLog = { ...logToSave, title: extractedTitle };

        if (dirHandle && !dirHandle.isFallback) {
          newLog = await createNewLogFile(
            dirHandle,
            logToSave.dateObj,
            extractedTitle,
          );
          await writeFileContent(newLog.handle, newContent);
        } else {
          // Use SaveFilePicker or fallback to download for iframes/viewer mode
          const yyyy = logToSave.dateObj.getFullYear();
          const mm = String(logToSave.dateObj.getMonth() + 1).padStart(2, "0");
          const dd = String(logToSave.dateObj.getDate()).padStart(2, "0");
          const HH = String(logToSave.dateObj.getHours()).padStart(2, "0");
          const MM = String(logToSave.dateObj.getMinutes()).padStart(2, "0");
          const safeTitle =
            extractedTitle.replace(/[/\\?%*:|"<>]/g, "-").trim() || "UNTITLED";
          const suggestedName = `${yyyy}${mm}${dd}_${HH}${MM}_${safeTitle}.txt`;

          newLog.name = suggestedName;

          try {
            const fileHandle = await window.showSaveFilePicker({
              suggestedName,
              types: [
                {
                  description: "Text Document",
                  accept: { "text/plain": [".txt"] },
                },
              ],
            });
            await writeFileContent(fileHandle, newContent);
            newLog.handle = fileHandle;
          } catch (e: any) {
            if (e.name !== "AbortError") {
              // Fallback to manual download if File System API is blocked in iframe
              const blob = new Blob([newContent], { type: "text/plain" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = suggestedName;
              a.click();
              URL.revokeObjectURL(url);
            } else {
              throw e;
            }
          }
        }

        setSelectedLog({ ...newLog, content: newContent, isNew: false });

        if (!dirHandle || dirHandle.isFallback) {
          setLogs((prev) => [
            ...prev,
            { ...newLog, content: newContent, isFallback: true },
          ]);
        }
      } else {
        if (logToSave.handle) {
          await writeFileContent(logToSave.handle, newContent);
        } else {
          // Fallback missing handle: prompt to save manually or download
          try {
            const fileHandle = await window.showSaveFilePicker({
              suggestedName: logToSave.name,
              types: [
                {
                  description: "Text Document",
                  accept: { "text/plain": [".txt"] },
                },
              ],
            });
            await writeFileContent(fileHandle, newContent);

            // Update the log in memory so next save works directly
            const updatedLog = {
              ...logToSave,
              handle: fileHandle,
              content: newContent,
            };
            setSelectedLog(updatedLog);
            setLogs((prevLogs) =>
              prevLogs.map((l) => (l.name === logToSave.name ? updatedLog : l)),
            );
          } catch (e: any) {
            if (e.name !== "AbortError") {
              // Fallback to download
              const blob = new Blob([newContent], { type: "text/plain" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = logToSave.name;
              a.click();
              URL.revokeObjectURL(url);

              // Update in memory
              const updatedLog = { ...logToSave, content: newContent };
              setSelectedLog(updatedLog);
              setLogs((prevLogs) =>
                prevLogs.map((l) =>
                  l.name === logToSave.name ? updatedLog : l,
                ),
              );
            } else {
              throw e;
            }
          }
        }
      }

      if (dirHandle && !dirHandle.isFallback) {
        await handleRefresh();
      }
    } catch (e: any) {
      if (e.name !== "AbortError") {
        console.error("Save Error:", e);
      }
    }
  };

  const changeMonth = (delta: number) => {
    const d = new Date(currentDate);
    d.setMonth(d.getMonth() + delta);
    setCurrentDate(d);
  };

  const colors = getThemeColors(theme as Theme);

  let sliderBorder, sliderTrack, sliderThumb;
  if (theme === "WHITE") {
    sliderBorder = "#737373";
    sliderTrack = "#e5e5e5";
    sliderThumb = "#171717";
  } else if (theme === "GRAY") {
    sliderBorder = "#737373";
    sliderTrack = "#d4d4d4";
    sliderThumb = "#404040";
  } else if (theme === "ROSE") {
    sliderBorder = "#4f1818";
    sliderTrack = "#260909";
    sliderThumb = "#b85454";
  } else if (theme === "MONOTONE") {
    sliderBorder = "#3f3f46";
    sliderTrack = "#18181b";
    sliderThumb = "#a1a1aa";
  } else if (theme === "BLACK") {
    sliderBorder = "#353c48";
    sliderTrack = "#181b20";
    sliderThumb = "#9aa1b0";
  } else if (theme === "JAPAN") {
    sliderBorder = "#cbd5e1";
    sliderTrack = "#e2e8f0";
    sliderThumb = "#000000";
  } else if (theme === "PEPER") {
    sliderBorder = "#73634F";
    sliderTrack = "#E5DEC9";
    sliderThumb = "#D95430";
  } else {
    sliderBorder = "#334155";
    sliderTrack = "#1e293b";
    sliderThumb = "#94a3b8";
  }

  const sliderStyle = {
    "--slider-border": sliderBorder,
    "--slider-track": sliderTrack,
    "--slider-thumb": sliderThumb,
    backgroundColor:
      theme === "PEPER" || theme === "GRAY" || theme === "WHITE"
        ? "#ffffff"
        : "transparent",
  } as React.CSSProperties;

  const showLogTitles =
    viewMode === "SQUARE" ? showLogTitlesSquare : showLogTitlesList;
  const setShowLogTitles = (val: boolean) => {
    if (viewMode === "SQUARE") {
      setShowLogTitlesSquare(val);
    } else {
      setShowLogTitlesList(val);
    }
  };

  const controlTextClass =
    theme === "WHITE" || theme === "GRAY"
      ? "text-neutral-900"
      : theme === "JAPAN"
        ? "text-slate-600"
        : theme === "PEPER"
          ? "text-[#73634F]"
          : colors.textMain;

  const isLightSurfaceTheme = theme === "PEPER" || theme === "GRAY";

  return (
    <div
      className={`flex flex-col h-screen w-full ${colors.bg} ${colors.textMain}`}
      style={{ fontFamily: systemFont }}
    >
      {/* HEADER */}
      <header
        className={`flex-none h-12 flex items-center justify-between border-b ${colors.border} px-4 ${colors.panelBg} relative z-40`}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className={`w-6 h-6 border ${colors.border} ${isLightSurfaceTheme ? "bg-white" : ""} flex items-center justify-center text-[10px] ${colors.textSub} ${colors.accentBgHover} transition-colors`}
            title="Toggle Sidebar"
          >
            {isSidebarOpen ? (
              <PanelLeftClose size={14} />
            ) : (
              <PanelLeft size={14} />
            )}
          </button>
          <h1
            className={`text-xs font-bold tracking-[0.2em] ${controlTextClass}`}
          >
            SOLID SQUARE CALENDAR
          </h1>
        </div>

        <div className="flex items-center gap-2 md:gap-4">
          <div className="flex items-center gap-1.5">
            <a
              href={typeof window !== "undefined" ? window.location.href : "/"}
              target="_blank"
              rel="noopener noreferrer"
              title="別ウィンドウ／新しいタブで開く"
              aria-label="別ウィンドウ／新しいタブで開く"
              className={`w-6 h-6 flex items-center justify-center border ${colors.border} ${isLightSurfaceTheme ? "bg-white" : ""} ${colors.textSub} ${colors.accentBgHover} transition-colors cursor-pointer`}
            >
              <ExternalLink size={12} />
            </a>
            <button
              onClick={() => {
                if (!document.fullscreenElement) {
                  document.documentElement.requestFullscreen().catch(() => {});
                } else {
                  document.exitFullscreen().catch(() => {});
                }
              }}
              title="フルスクリーン切り替え"
              className={`w-6 h-6 flex items-center justify-center border ${colors.border} ${isLightSurfaceTheme ? "bg-white" : ""} ${colors.textSub} ${colors.accentBgHover} transition-colors`}
            >
              {document.fullscreenElement ? <Minimize size={12} /> : <Maximize size={12} />}
            </button>
          </div>

          <div className={`hidden md:flex items-center gap-2 border ${colors.border} ${isLightSurfaceTheme ? "bg-white" : ""} px-2 h-6`}>
             <span className={`text-[10px] font-bold ${controlTextClass} tracking-widest`}>SIZE</span>
             <div className="w-20 h-full flex items-center">
               <input
                 type="range"
                 min="12"
                 max="140"
                 value={dateSize}
                 onChange={(e) => setDateSize(Number(e.target.value))}
                 className="square-slider !h-5 !border-none"
                 style={{ ...sliderStyle, padding: "0 2px" }}
               />
             </div>
             <span className={`text-[10px] font-bold ${controlTextClass} tracking-widest min-w-[32px] text-right`}>{dateSize}PX</span>
          </div>

          <div className={`hidden md:flex relative items-center h-6 border ${colors.border} ${isLightSurfaceTheme ? "bg-white" : ""} pl-2 pr-1 w-32`}>
            <select
              value={dateFont}
              onChange={(e) => setDateFont(e.target.value)}
              className={`text-[10px] w-full font-bold ${controlTextClass} tracking-widest bg-transparent appearance-none outline-none pr-4 cursor-pointer truncate`}
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f.label} value={f.value} className="bg-slate-900 text-slate-100">
                  {f.label}
                </option>
              ))}
            </select>
            <ChevronDown size={10} className={`absolute right-1 ${colors.textSub} pointer-events-none`} />
          </div>

          {/* THEME TOGGLE (NAME) & PULLDOWN (ARROW) */}
          <div className="relative hidden md:block" ref={themeMenuRef}>
            <div
              className={`flex items-stretch h-6 border ${colors.border} ${isLightSurfaceTheme ? "bg-white" : colors.panelBg} rounded-[2px] transition-colors`}
            >
              {/* Left Button: Swatch + Theme Name (Click to Toggle) */}
              <button
                type="button"
                onClick={() => {
                  const idx = THEME_OPTIONS.findIndex((t) => t.value === theme);
                  const nextTheme = THEME_OPTIONS[(idx + 1) % THEME_OPTIONS.length].value;
                  setTheme(nextTheme);
                }}
                className={`h-full flex items-center gap-1.5 px-2 cursor-pointer ${isLightSurfaceTheme ? "hover:bg-neutral-50" : colors.accentBgHover} transition-colors select-none`}
                title="クリックで次のテーマへ切り替え (トグル)"
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full inline-block shrink-0 shadow-xs ${
                    theme === "WHITE" ? "border border-neutral-500" : ""
                  }`}
                  style={{
                    backgroundColor:
                      THEME_OPTIONS.find((t) => t.value === theme)?.swatch || "#D95430",
                  }}
                />
                <span
                  className={`text-[10px] font-bold ${controlTextClass} tracking-widest uppercase`}
                >
                  {THEME_OPTIONS.find((t) => t.value === theme)?.label || theme}
                </span>
              </button>

              {/* Right Button: Arrow (Click to Open Dropdown) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsThemeDropdownOpen((prev) => !prev);
                }}
                className={`h-full px-1.5 flex items-center justify-center border-l ${colors.border} ${isLightSurfaceTheme ? "hover:bg-neutral-50" : colors.accentBgHover} cursor-pointer transition-colors`}
                title="テーマ一覧を開く (プルダウン)"
              >
                <span
                  className={`text-[7px] leading-none ${colors.textSub} select-none transition-transform duration-150 inline-block ${
                    isThemeDropdownOpen ? "rotate-180" : ""
                  }`}
                >
                  ▼
                </span>
              </button>
            </div>

            {/* Dropdown Menu */}
            {isThemeDropdownOpen && (
              <div
                className="absolute top-8 right-0 w-44 bg-white border border-neutral-300 rounded-md shadow-2xl py-1 z-50 text-neutral-800"
                style={{
                  boxShadow:
                    "0 10px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.15)",
                }}
              >
                {/* Header: 🎨 テーマ切り替え */}
                <div className="px-3 py-2 border-b border-neutral-100 flex items-center gap-2 text-xs font-bold text-neutral-700 select-none">
                  <span className="text-sm">🎨</span>
                  <span>テーマ切り替え</span>
                </div>

                {/* Theme List */}
                <div className="py-1 flex flex-col">
                  {THEME_OPTIONS.map((t) => {
                    const isSelected = theme === t.value;
                    return (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => {
                          setTheme(t.value);
                          setIsThemeDropdownOpen(false);
                        }}
                        className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors cursor-pointer text-xs font-bold ${
                          isSelected
                            ? "bg-neutral-100 text-neutral-950"
                            : "text-neutral-800 hover:bg-neutral-50"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {/* Radio style circle indicator */}
                          <div
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              isSelected ? "border-neutral-900" : "border-neutral-500"
                            }`}
                          >
                            <div
                              className={`w-2 h-2 rounded-full ${
                                !isSelected && t.value === "WHITE"
                                  ? "border border-neutral-400"
                                  : ""
                              }`}
                              style={{
                                backgroundColor: isSelected ? "#171717" : t.swatch,
                              }}
                            />
                          </div>
                          <span className="tracking-wider">{t.label}</span>
                        </div>

                        {isSelected && (
                          <Check size={14} className="text-neutral-900 stroke-[2.5]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div
            className={`${colors.textSub} text-[10px] uppercase font-bold tracking-widest hidden md:block ml-1`}
          >
            v1.2.1 OS
          </div>
          <button
            onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)}
            className={`w-8 h-8 flex items-center justify-center border ${isThemeMenuOpen ? colors.activeBg : colors.border} ${isThemeMenuOpen ? colors.activeText : isLightSurfaceTheme ? "bg-white text-neutral-700" : colors.textSub} ${colors.accentBgHover} transition-colors ml-1`}
          >
            <Settings2 size={16} />
          </button>
        </div>

        {/* SETTINGS POPOVER */}
        {isThemeMenuOpen && (
          <div
            className={`absolute top-12 right-4 w-80 border ${colors.borderStrong} ${colors.panelBg} ${colors.shadowLg} flex flex-col p-4 gap-3 max-h-[calc(100vh-64px)] overflow-y-auto overflow-x-hidden no-scrollbar`}
          >
            {/* TABS */}
            <div className="flex border-b border-black/10 dark:border-white/10 mb-1">
              {(["GENERAL", "EDITOR", "AUDIO"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setSettingsTab(tab)}
                  className={`flex-1 py-1.5 text-[10px] font-bold tracking-widest ${
                    settingsTab === tab
                      ? theme === "PEPER"
                        ? "text-[#D95430] border-b-2 border-[#D95430]"
                        : `${colors.textMain} border-b-2 border-current`
                      : `${colors.textSub} opacity-60 hover:opacity-100`
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {settingsTab === "GENERAL" && (
              <div className="flex flex-col gap-3.5 w-full overflow-x-hidden pb-3">
                {/* THEME */}
                <div className="flex flex-col gap-1.5">
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between`}
                  >
                    <span>THEME</span>
                    <span className={colors.textMain}>
                      {THEME_OPTIONS.find((t) => t.value === theme)?.label || theme}
                    </span>
                  </div>
                  <div
                    className="grid grid-cols-4 gap-0.5 bg-black/10 border border-black/20 p-0.5"
                    style={{ borderColor: "var(--border-color)" }}
                  >
                    {THEME_OPTIONS.map((t) => (
                      <button
                        key={t.value}
                        onClick={() => setTheme(t.value)}
                        className={`py-1 text-[9px] font-bold font-mono tracking-wider flex items-center justify-center gap-1 ${theme === t.value ? `${colors.activeBg} ${colors.activeText} shadow-sm` : `${isLightSurfaceTheme ? "bg-white/70" : ""} ${colors.textSub}`}`}
                        title={t.label}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            t.value === "WHITE" ? "border border-neutral-400" : ""
                          }`}
                          style={{ backgroundColor: t.swatch }}
                        />
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* SYSTEM FONT */}
                <div className="flex flex-col gap-2">
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between`}
                  >
                    <span>SYSTEM FONT</span>
                  </div>
                  <div className="relative group">
                    <select
                      value={systemFont}
                      onChange={(e) => setSystemFont(e.target.value)}
                      className={`w-full appearance-none border ${colors.borderStrong} ${isLightSurfaceTheme ? "bg-white" : "bg-transparent"} px-3 py-1.5 text-xs font-bold tracking-wider ${colors.textMain} outline-none cursor-pointer hover:border-neutral-500 transition-colors uppercase`}
                      style={{ fontFamily: systemFont }}
                    >
                      <option
                        value="'Space Mono', 'Rajdhani', ui-monospace, SFMono-Regular, monospace"
                        className="bg-slate-900 text-slate-100 py-1"
                        style={{
                          fontFamily:
                            "'Space Mono', 'Rajdhani', ui-monospace, SFMono-Regular, monospace",
                        }}
                      >
                        SPACE MONO
                      </option>
                      {FONT_OPTIONS.map((opt) => (
                        <option
                          key={opt.label}
                          value={opt.value}
                          className="bg-slate-900 text-slate-100 py-1"
                          style={{ fontFamily: opt.value }}
                        >
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={14}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 ${colors.textSub} pointer-events-none group-hover:text-slate-300`}
                    />
                  </div>
                </div>

                {/* DATE FONT */}
                <div className="flex flex-col gap-2">
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between`}
                  >
                    <span>DATE FONT</span>
                  </div>
                  <div className="relative group">
                    <select
                      value={dateFont}
                      onChange={(e) => setDateFont(e.target.value)}
                      className={`w-full appearance-none border ${colors.borderStrong} ${isLightSurfaceTheme ? "bg-white" : "bg-transparent"} px-3 py-1.5 text-xs font-bold tracking-wider ${colors.textMain} outline-none cursor-pointer hover:border-neutral-500 transition-colors uppercase`}
                      style={{ fontFamily: dateFont }}
                    >
                      {FONT_OPTIONS.map((opt) => (
                        <option
                          key={opt.label}
                          value={opt.value}
                          className="bg-slate-900 text-slate-100 py-1"
                          style={{ fontFamily: opt.value }}
                        >
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={14}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 ${colors.textSub} pointer-events-none group-hover:text-slate-300`}
                    />
                  </div>
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between mt-0.5`}
                  >
                    <span>SIZE</span>
                    <span className={colors.textMain}>{dateSize}PX</span>
                  </div>
                  <input
                    type="range"
                    min="24"
                    max="120"
                    step="2"
                    value={dateSize}
                    onChange={(e) => setDateSize(parseInt(e.target.value))}
                    className="square-slider w-full"
                    style={sliderStyle}
                  />
                </div>

                {/* MONTH WATERMARK (SIDEBAR MINI CALENDAR) */}
                <div className="flex flex-col gap-2 pt-2 border-t border-dashed border-zinc-700/40">
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between`}
                  >
                    <span>MONTH WATERMARK</span>
                    <div className={`flex border ${theme === "PEPER" ? "border-[#73634F] bg-white" : isLightSurfaceTheme ? "border-neutral-500 bg-white" : "border-zinc-700/60"} p-0.5 shrink-0`}>
                      <button
                        onClick={() => setShowMonthWatermark(true)}
                        className={`px-3 py-0.5 text-[9px] font-bold transition-colors ${
                          showMonthWatermark
                            ? `${colors.activeBg} ${colors.activeText}`
                            : `${colors.textSub} ${isLightSurfaceTheme ? "bg-white" : colors.bgHover}`
                        }`}
                      >
                        ON
                      </button>
                      <button
                        onClick={() => setShowMonthWatermark(false)}
                        className={`px-3 py-0.5 text-[9px] font-bold transition-colors ${
                          !showMonthWatermark
                            ? `${colors.activeBg} ${colors.activeText}`
                            : `${colors.textSub} ${isLightSurfaceTheme ? "bg-white" : colors.bgHover}`
                        }`}
                      >
                        OFF
                      </button>
                    </div>
                  </div>

                  {showMonthWatermark && (
                    <div className="flex flex-col gap-2 mt-0.5">
                      <div className={`text-[8.5px] font-sans ${colors.textSub} tracking-wider`}>
                        ※ フォントはカレンダー日付フォントと自動連動しています
                      </div>

                      <div
                        className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between`}
                      >
                        <span>SIZE</span>
                        <span className={colors.textMain}>{monthWatermarkSize}PX</span>
                      </div>
                      <input
                        type="range"
                        min="60"
                        max="240"
                        step="2"
                        value={monthWatermarkSize}
                        onChange={(e) => setMonthWatermarkSize(parseInt(e.target.value))}
                        className="square-slider w-full"
                        style={sliderStyle}
                      />

                      <div
                        className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between mt-0.5`}
                      >
                        <span>OPACITY</span>
                        <span className={colors.textMain}>{monthWatermarkOpacity}%</span>
                      </div>
                      <input
                        type="range"
                        min="3"
                        max="25"
                        step="1"
                        value={monthWatermarkOpacity}
                        onChange={(e) => setMonthWatermarkOpacity(parseInt(e.target.value))}
                        className="square-slider w-full"
                        style={sliderStyle}
                      />
                      <div
                        className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between mt-0.5`}
                      >
                        <span>VERTICAL POSITION</span>
                        <span className={colors.textMain}>
                          {monthWatermarkOffsetY > 0
                            ? `+${monthWatermarkOffsetY}PX`
                            : `${monthWatermarkOffsetY}PX`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="-60"
                        max="60"
                        step="1"
                        value={monthWatermarkOffsetY}
                        onChange={(e) =>
                          setMonthWatermarkOffsetY(parseInt(e.target.value))
                        }
                        className="square-slider w-full"
                        style={sliderStyle}
                      />

                      <div className="flex justify-end pt-0.5">
                        <button
                          onClick={() => {
                            setMonthWatermarkSize(180);
                            setMonthWatermarkOpacity(10);
                            setMonthWatermarkOffsetY(-15);
                          }}
                          title="初期値にリセット (SIZE: 180PX, OPACITY: 10%, VERTICAL: -15PX)"
                          className={`text-[8.5px] font-mono font-bold px-2 py-1 border ${colors.borderStrong} ${theme === "PEPER" ? "bg-white text-[#73634F]" : isLightSurfaceTheme ? "bg-white text-neutral-700" : colors.textSub} hover:${colors.textMain} hover:border-neutral-500 transition-colors uppercase rounded-[2px] cursor-pointer flex items-center gap-1.5 leading-none shadow-xs`}
                        >
                          <span>⟲</span>
                          <span>RESET TO DEFAULT</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {settingsTab === "EDITOR" && (
              <div className="flex flex-col gap-6">
                {/* LOG TEXT */}
                <div className="flex flex-col gap-3">
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between`}
                  >
                    <span>LOG FONT</span>
                  </div>
                  <div className="relative group">
                    <select
                      value={textFont}
                      onChange={(e) => setTextFont(e.target.value)}
                      className={`w-full appearance-none border ${colors.borderStrong} ${isLightSurfaceTheme ? "bg-white" : "bg-transparent"} px-3 py-2 text-xs font-bold tracking-wider ${colors.textMain} outline-none cursor-pointer hover:border-neutral-500 transition-colors uppercase`}
                      style={{ fontFamily: textFont }}
                    >
                      {FONT_OPTIONS.map((opt) => (
                        <option
                          key={opt.label}
                          value={opt.value}
                          className="bg-slate-900 text-slate-100 py-1"
                          style={{ fontFamily: opt.value }}
                        >
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={14}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 ${colors.textSub} pointer-events-none group-hover:text-slate-300`}
                    />
                  </div>
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between mt-1`}
                  >
                    <span>PREVIEW SIZE</span>
                    <span className={colors.textMain}>{textSize}PX</span>
                  </div>
                  <input
                    type="range"
                    min="8"
                    max="24"
                    step="1"
                    value={textSize}
                    onChange={(e) => setTextSize(parseInt(e.target.value))}
                    className="square-slider"
                    style={sliderStyle}
                  />

                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between mt-3`}
                  >
                    <span>PREVIEW WIDTH</span>
                    <span className={colors.textMain}>{previewWidth}%</span>
                  </div>
                  <input
                    type="range"
                    min="100"
                    max="300"
                    step="10"
                    value={previewWidth}
                    onChange={(e) => setPreviewWidth(parseInt(e.target.value))}
                    className="square-slider"
                    style={sliderStyle}
                  />

                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between mt-3`}
                  >
                    <span>PREVIEW HEIGHT</span>
                    <span className={colors.textMain}>{previewHeight}PX</span>
                  </div>
                  <input
                    type="range"
                    min="150"
                    max="600"
                    step="10"
                    value={previewHeight}
                    onChange={(e) => setPreviewHeight(parseInt(e.target.value))}
                    className="square-slider"
                    style={sliderStyle}
                  />

                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between mt-3`}
                  >
                    <span>PREVIEW OPACITY</span>
                    <span className={colors.textMain}>{previewOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    step="10"
                    value={previewOpacity}
                    onChange={(e) => setPreviewOpacity(parseInt(e.target.value))}
                    className="square-slider"
                    style={sliderStyle}
                  />
                </div>

                <div className="flex flex-col gap-3">
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between mt-1`}
                  >
                    <span>EDITOR SIZE</span>
                    <span className={colors.textMain}>{editorTextSize}PX</span>
                  </div>
                  <input
                    type="range"
                    min="8"
                    max="48"
                    step="1"
                    value={editorTextSize}
                    onChange={(e) =>
                      setEditorTextSize(parseInt(e.target.value))
                    }
                    className="square-slider"
                    style={sliderStyle}
                  />
                </div>
              </div>
            )}

            {settingsTab === "AUDIO" && (
              <div className="flex flex-col gap-5 pb-2">
                {/* LOCAL EDGE-TTS HEALTH STATUS */}
                <div
                  className={`border ${colors.borderStrong} p-2.5 flex flex-col gap-2`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[9px] font-bold tracking-widest ${colors.textMain}`}
                    >
                      LOCAL EDGE-TTS (127.0.0.1:5055)
                    </span>
                    <button
                      type="button"
                      onClick={runEdgeHealthCheck}
                      disabled={isCheckingEdgeHealth}
                      className={`border ${colors.borderStrong} ${isLightSurfaceTheme ? "bg-white" : ""} px-2 py-0.5 text-[9px] font-bold tracking-wider ${colors.textMain} ${colors.accentBgHover} transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50`}
                    >
                      <RefreshCw
                        size={10}
                        className={isCheckingEdgeHealth ? "animate-spin" : ""}
                      />
                      <span>再確認</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-bold">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isCheckingEdgeHealth
                          ? "bg-amber-500 animate-pulse"
                          : edgeHealth?.ok
                            ? "bg-emerald-500"
                            : "bg-rose-500"
                      }`}
                    />
                    <span className={colors.textSub}>
                      {isCheckingEdgeHealth
                        ? "疎通確認中..."
                        : edgeHealth
                          ? edgeHealth.message
                          : "未確認"}
                    </span>
                  </div>
                </div>

                {/* VOICE QUICK BUTTONS & DROPDOWN */}
                <div className="flex flex-col gap-2.5">
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between`}
                  >
                    <span>VOICE</span>
                  </div>

                  {/* Quick Voice Buttons for Local Nanami & Keita */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {LOCAL_EDGE_VOICE_OPTIONS.map((v) => {
                      const isSelected = speechVoice === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => handleVoiceChange(v.id)}
                          className={`py-1.5 px-2 text-[10px] font-bold border transition-colors cursor-pointer truncate ${
                            isSelected
                              ? `${colors.activeBg} ${colors.borderStrong} ${colors.activeText}`
                              : `${colors.borderStrong} ${isLightSurfaceTheme ? "bg-white" : ""} ${colors.textSub} ${colors.accentBgHover}`
                          }`}
                          title={v.label}
                        >
                          ★ [ローカル] {v.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative group">
                    <select
                      value={speechVoice}
                      onChange={(e) => handleVoiceChange(e.target.value)}
                      className={`w-full appearance-none border ${colors.borderStrong} ${isLightSurfaceTheme ? "bg-white" : "bg-transparent"} px-3 py-2 text-xs font-bold tracking-wider ${colors.textMain} outline-none cursor-pointer hover:border-neutral-500 transition-colors`}
                    >
                      {ttsVoices.map((v) => (
                        <option
                          key={v.id}
                          value={v.id}
                          className="bg-slate-900 text-slate-100 py-1"
                        >
                          {v.label}
                        </option>
                      ))}
                      {speechVoice &&
                        !ttsVoices.some((v) => v.id === speechVoice) && (
                          <option
                            value={speechVoice}
                            className="bg-slate-900 text-slate-100 py-1"
                          >
                            {speechVoice} (Browser)
                          </option>
                        )}
                    </select>
                    <ChevronDown
                      size={14}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 ${colors.textSub} pointer-events-none group-hover:text-slate-300`}
                    />
                  </div>

                  {/* TEST PLAY / STOP BUTTONS */}
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={handleAudioTestPlay}
                      className={`py-1.5 px-2 text-[10px] font-bold border ${colors.borderStrong} flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        isAudioTesting
                          ? `${colors.activeBg} ${colors.activeText}`
                          : `${isLightSurfaceTheme ? "bg-white" : ""} ${colors.textMain} ${colors.accentBgHover}`
                      }`}
                    >
                      <Play size={10} fill="currentColor" />
                      <span>再生テスト</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAudioTestStop}
                      className={`py-1.5 px-2 text-[10px] font-bold border ${colors.borderStrong} ${isLightSurfaceTheme ? "bg-white" : ""} ${colors.textMain} ${colors.accentBgHover} flex items-center justify-center gap-1.5 cursor-pointer transition-colors`}
                    >
                      <Square size={10} fill="currentColor" />
                      <span>停止</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between mt-1`}
                  >
                    <span>SPEED (RATE)</span>
                    <span className={colors.textMain}>
                      {speechRate.toFixed(2)}X
                      {isLocalEdgeVoice(speechVoice) && (
                        <span className={`ml-1.5 ${colors.textSub}`}>
                          ({formatEdgeTtsRate(speechRate)})
                        </span>
                      )}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="3.0"
                    step="0.05"
                    value={speechRate}
                    onChange={(e) => handleRateChange(parseFloat(e.target.value))}
                    className="square-slider"
                    style={sliderStyle}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between mt-1`}
                  >
                    <span>VOLUME — {currentVoiceShortLabel}専用</span>
                    <span className={colors.textMain}>
                      {Math.round(speechVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={speechVolume}
                    onChange={(e) =>
                      handleVolumeChange(parseFloat(e.target.value))
                    }
                    className="square-slider"
                    style={sliderStyle}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div
                    className={`text-[10px] font-bold ${colors.textMain} tracking-widest flex items-center justify-between mt-1`}
                  >
                    <span>PITCH</span>
                    <span className={colors.textMain}>
                      {speechPitch.toFixed(2)}
                      {isLocalEdgeVoice(speechVoice) && (
                        <span className={`ml-1.5 ${colors.textSub}`}>
                          ({formatEdgeTtsPitch(speechPitch)})
                        </span>
                      )}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="2"
                    step="0.05"
                    value={speechPitch}
                    onChange={(e) => handlePitchChange(parseFloat(e.target.value))}
                    className="square-slider"
                    style={sliderStyle}
                  />
                </div>

                {/* RESET BUTTONS */}
                <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed border-zinc-700/40">
                  <button
                    type="button"
                    onClick={handleResetCurrentVoice}
                    className={`w-full py-1.5 px-2.5 text-[10px] font-bold border ${colors.borderStrong} ${isLightSurfaceTheme ? "bg-white" : ""} ${colors.textMain} ${colors.accentBgHover} flex items-center justify-center gap-1.5 cursor-pointer transition-colors`}
                  >
                    <RotateCcw size={11} />
                    <span>「{currentVoiceShortLabel}」を初期設定</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAllVoices}
                    className={`w-full py-1.5 px-2.5 text-[10px] font-bold border ${colors.borderStrong} ${isLightSurfaceTheme ? "bg-white" : ""} ${colors.textSub} ${colors.accentBgHover} flex items-center justify-center gap-1.5 cursor-pointer transition-colors`}
                  >
                    <RotateCcw size={11} />
                    <span>全ボイス初期設定</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </header>

      {/* BODY */}
      <div className="flex-1 flex overflow-hidden">
        {/* SIDEBAR */}
        {isSidebarOpen && (
          <Sidebar
            currentDate={currentDate}
            changeMonth={changeMonth}
            viewMode={viewMode}
            setViewMode={setViewMode}
            dirHandle={dirHandle}
            logs={logs}
            isFallbackMode={isFallbackMode}
            onFallbackLoad={handleFallbackLoad}
            onClearDir={clearDirHandle}
            onNewFolder={handleNewFolder}
            needsResume={needsResume}
            onResumeFolder={handleResumeFolder}
            onRefresh={handleRefresh}
            theme={theme}
            systemFont={systemFont}
            dateFont={dateFont}
            showMonthWatermark={showMonthWatermark}
            monthWatermarkSize={monthWatermarkSize}
            monthWatermarkOpacity={monthWatermarkOpacity}
            monthWatermarkOffsetY={monthWatermarkOffsetY}
            showLogTitles={showLogTitles}
            setShowLogTitles={setShowLogTitles}
          />
        )}

        {/* MAIN CANVAS */}
        <main className={`flex-1 overflow-hidden ${colors.bg} relative`}>
          {viewMode === "SQUARE" && (
            <GridSqView
              currentDate={currentDate}
              logs={logs}
              onLogClick={handleLogClick}
              onNewLog={handleNewLog}
              theme={theme}
              textSize={textSize}
              previewWidth={previewWidth}
              previewHeight={previewHeight}
              previewOpacity={previewOpacity}
              textFont={textFont}
              dateSize={dateSize}
              dateFont={dateFont}
              showLogTitles={showLogTitles}
            />
          )}

          {viewMode === "LIST" && (
            <ListView
              currentDate={currentDate}
              logs={logs}
              onLogClick={handleLogClick}
              onNewLog={handleNewLog}
              theme={theme}
              textSize={textSize}
              previewWidth={previewWidth}
              previewHeight={previewHeight}
              previewOpacity={previewOpacity}
              textFont={textFont}
              dateSize={dateSize}
              dateFont={dateFont}
              showLogTitles={showLogTitles}
            />
          )}
        </main>
      </div>

      {/* EDITOR */}
      {isEditorOpen && selectedLog && (() => {
        const currentIndex = logs.findIndex((l) => l.name === selectedLog.name);
        const hasPrev = currentIndex >= 0 && currentIndex < logs.length - 1;
        const hasNext = currentIndex > 0;
        return (
          <EditorModal
            log={selectedLog}
            onClose={() => setIsEditorOpen(false)}
            onSave={handleSaveLog}
            onNavigate={handleNavigate}
            hasPrev={hasPrev}
            hasNext={hasNext}
            isFallbackMode={isFallbackMode}
            theme={theme}
            textSize={editorTextSize}
            setEditorTextSize={setEditorTextSize}
            editorMaxWidth={editorMaxWidth}
            setEditorMaxWidth={setEditorMaxWidth}
            editorLineHeight={editorLineHeight}
            setEditorLineHeight={setEditorLineHeight}
            textFont={textFont}
            speechVoice={speechVoice}
            speechRate={speechRate}
            speechVolume={speechVolume}
            speechPitch={speechPitch}
            ttsVoices={ttsVoices}
            onSelectVoice={handleVoiceChange}
          />
        );
      })()}
    </div>
  );
}
