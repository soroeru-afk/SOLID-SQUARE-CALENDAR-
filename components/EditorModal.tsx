"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { LogFile } from "@/lib/fs";
import { motion, AnimatePresence } from "motion/react";
import { Theme, getThemeColors } from "@/lib/theme";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Play,
  Pause,
  Square,
} from "lucide-react";
import {
  TtsVoiceOption,
  isLocalEdgeVoice,
  isLocalEdgeTtsPlaying,
  playLocalEdgeTtsQueue,
  pauseLocalEdgeTts,
  resumeLocalEdgeTts,
  stopLocalEdgeTts,
  subscribeLocalEdgeTtsState,
  subscribeLocalEdgeTtsPauseState,
  splitTextChunksWithOffsets,
  getCompactVoiceLabel,
} from "@/src/localEdgeTts";

export function EditorModal({
  log,
  onClose,
  onSave,
  isFallbackMode,
  theme,
  textSize,
  setEditorTextSize,
  textFont,
  editorMaxWidth = 760,
  setEditorMaxWidth,
  editorLineHeight = 1.75,
  setEditorLineHeight,
  speechVoice = "Ichiro",
  speechRate = 2.0,
  speechVolume = 1.0,
  speechPitch = 1.0,
  ttsVoices = [],
  onSelectVoice,
  onNavigate,
  hasPrev,
  hasNext,
}: any) {
  const [content, setContent] = useState(log.content || "");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isEditing, setIsEditing] = useState(log.isNew || false);

  const activeTextRef = useRef<string>("");
  const resumeOffsetRef = useRef<number>(0);
  const speechGenRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);
  const isPausedRef = useRef<boolean>(false);
  const isRelayingRef = useRef<boolean>(false);
  const prevVoiceRef = useRef<string>(speechVoice);
  const activeVoiceAtPauseRef = useRef<string>(speechVoice);

  const stopAllSpeech = useCallback(() => {
    speechGenRef.current += 1;
    isPlayingRef.current = false;
    isPausedRef.current = false;
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    stopLocalEdgeTts();
    setIsPlaying(false);
    setIsPaused(false);
  }, []);

  useEffect(() => {
    setContent(log.content || "");
    setIsEditing(log.isNew || false);
    stopAllSpeech();
  }, [log, stopAllSpeech]);

  const [textAlign, setTextAlign] = useState<"left" | "center" | "right">(
    "left",
  );
  const [isVertical, setIsVertical] = useState(() => localStorage.getItem("solid-square-is-vertical") === "true");
  const [isPaperMode, setIsPaperMode] = useState(() => localStorage.getItem("solid-square-is-paper") === "true");
  
  useEffect(() => {
    localStorage.setItem("solid-square-is-vertical", String(isVertical));
  }, [isVertical]);
  
  useEffect(() => {
    localStorage.setItem("solid-square-is-paper", String(isPaperMode));
  }, [isPaperMode]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<number | null>(null);

  const getScrollEl = useCallback(() => {
    return isEditing ? textareaRef.current : previewRef.current;
  }, [isEditing]);

  const startScroll = (direction: -1 | 1) => {
    const el = getScrollEl();
    if (!el) return;
    const scrollStep = () => {
      const currentEl = getScrollEl();
      if (currentEl) {
        currentEl.scrollBy({ left: direction * 10 });
      }
      scrollRef.current = requestAnimationFrame(scrollStep);
    };
    scrollStep();
  };

  const stopScroll = () => {
    if (scrollRef.current !== null) {
      cancelAnimationFrame(scrollRef.current);
      scrollRef.current = null;
    }
  };

  const scrollToBeginning = useCallback(() => {
    const el = getScrollEl();
    if (!el) return;
    if (isVertical) {
      // 縦書き (vertical-rl) の先頭は文章の書き始め (右端)
      el.scrollLeft = 0;
      el.scrollTo({ left: 0, behavior: "instant" });
    } else {
      // 横書きの先頭 (上端)
      el.scrollTop = 0;
      el.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [isVertical, getScrollEl]);

  const scrollToEnd = useCallback(() => {
    const el = getScrollEl();
    if (!el) return;
    if (isVertical) {
      // 縦書き (vertical-rl) の末尾は文章の終わり (左端)
      // 現代ブラウザ (Chromium, Safari, Firefox) は -scrollWidth
      el.scrollLeft = -el.scrollWidth;
      el.scrollTo({ left: -el.scrollWidth, behavior: "instant" });
    } else {
      // 横書きの末尾 (下端)
      el.scrollTop = el.scrollHeight;
      el.scrollTo({ top: el.scrollHeight, behavior: "instant" });
    }
  }, [isVertical, getScrollEl]);

  // Speech Synthesis & Local Edge-TTS (with Relay Playback)
  const speakFromOffset = useCallback(
    (
      offset: number,
      voiceId: string,
      rate: number,
      pitch: number,
      volume: number,
    ) => {
      const remaining = activeTextRef.current.slice(offset);
      if (!remaining.trim()) {
        stopAllSpeech();
        return;
      }

      const gen = ++speechGenRef.current;
      isRelayingRef.current = true;
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      stopLocalEdgeTts();
      isRelayingRef.current = false;

      resumeOffsetRef.current = offset;
      isPlayingRef.current = true;
      isPausedRef.current = false;
      setIsPlaying(true);
      setIsPaused(false);

      if (isLocalEdgeVoice(voiceId)) {
        playLocalEdgeTtsQueue({
          text: remaining,
          voice: voiceId,
          rate,
          pitch,
          volume,
          onChunkStart: (_idx, startOffset) => {
            if (speechGenRef.current === gen) {
              resumeOffsetRef.current = offset + startOffset;
            }
          },
          onChunkEnd: (_idx, endOffset) => {
            if (speechGenRef.current === gen) {
              resumeOffsetRef.current = offset + endOffset;
            }
          },
          onEnd: () => {
            if (speechGenRef.current === gen) {
              isPlayingRef.current = false;
              isPausedRef.current = false;
              setIsPlaying(false);
              setIsPaused(false);
            }
          },
          onError: (err) => {
            console.warn("Local Edge-TTS server unreachable:", err.message);
            if (speechGenRef.current === gen) {
              isPlayingRef.current = false;
              isPausedRef.current = false;
              setIsPlaying(false);
              setIsPaused(false);
            }
          },
        });
        return;
      }

      if (typeof window !== "undefined" && window.speechSynthesis) {
        const chunks = splitTextChunksWithOffsets(remaining);
        if (chunks.length === 0) {
          if (speechGenRef.current === gen) {
            isPlayingRef.current = false;
            isPausedRef.current = false;
            setIsPlaying(false);
            setIsPaused(false);
          }
          return;
        }

        const voices = window.speechSynthesis.getVoices();
        const selectedVoice =
          voices.find((v) => v.name === voiceId || v.name.includes(voiceId)) ||
          voices.find((v) => v.lang.includes("ja-JP"));

        const speakChunkAt = (chunkIdx: number) => {
          if (speechGenRef.current !== gen) return;
          if (chunkIdx >= chunks.length) {
            isPlayingRef.current = false;
            isPausedRef.current = false;
            setIsPlaying(false);
            setIsPaused(false);
            return;
          }

          const chunk = chunks[chunkIdx];
          resumeOffsetRef.current = offset + chunk.startOffset;

          const utterance = new SpeechSynthesisUtterance(chunk.text);
          if (selectedVoice) {
            utterance.voice = selectedVoice;
          }
          utterance.rate = rate;
          utterance.volume = volume;
          utterance.pitch = pitch;

          utterance.onboundary = (e) => {
            if (
              speechGenRef.current === gen &&
              typeof e.charIndex === "number"
            ) {
              resumeOffsetRef.current = offset + chunk.startOffset + e.charIndex;
            }
          };

          utterance.onend = () => {
            if (speechGenRef.current !== gen) return;
            resumeOffsetRef.current = offset + chunk.endOffset;
            speakChunkAt(chunkIdx + 1);
          };

          utterance.onerror = () => {
            if (speechGenRef.current !== gen) return;
            isPlayingRef.current = false;
            isPausedRef.current = false;
            setIsPlaying(false);
            setIsPaused(false);
          };

          window.speechSynthesis.speak(utterance);
        };

        speakChunkAt(0);
      }
    },
    [stopAllSpeech],
  );

  const speakText = useCallback(
    (text: string) => {
      const normalized = text.replace(/\r\n/g, "\n");
      if (!normalized.trim()) {
        stopAllSpeech();
        return;
      }
      activeTextRef.current = normalized;
      resumeOffsetRef.current = 0;
      speakFromOffset(0, speechVoice, speechRate, speechPitch, speechVolume);
    },
    [stopAllSpeech, speakFromOffset, speechVoice, speechRate, speechPitch, speechVolume],
  );

  // Relay playback when voice changes mid-reading (from toolbar dropdown or settings panel)
  useEffect(() => {
    if (prevVoiceRef.current === speechVoice) return;
    prevVoiceRef.current = speechVoice;
    if (isPlayingRef.current && !isPausedRef.current) {
      const nextOffset = resumeOffsetRef.current;
      speakFromOffset(
        nextOffset,
        speechVoice,
        speechRate,
        speechPitch,
        speechVolume,
      );
    }
  }, [speechVoice, speechRate, speechPitch, speechVolume, speakFromOffset]);

  const pauseSpeech = useCallback(() => {
    if (!isPlayingRef.current || isPausedRef.current) return;
    isPausedRef.current = true;
    setIsPaused(true);
    activeVoiceAtPauseRef.current = speechVoice;

    if (isLocalEdgeVoice(speechVoice)) {
      void pauseLocalEdgeTts();
    } else {
      speechGenRef.current += 1;
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    }
  }, [speechVoice]);

  const resumeSpeech = useCallback(() => {
    if (!isPlayingRef.current || !isPausedRef.current) return;
    isPausedRef.current = false;
    setIsPaused(false);

    if (
      isLocalEdgeVoice(speechVoice) &&
      activeVoiceAtPauseRef.current === speechVoice &&
      isLocalEdgeTtsPlaying()
    ) {
      void resumeLocalEdgeTts();
      return;
    }

    speakFromOffset(
      resumeOffsetRef.current,
      speechVoice,
      speechRate,
      speechPitch,
      speechVolume,
    );
  }, [speechVoice, speechRate, speechPitch, speechVolume, speakFromOffset]);

  const togglePauseSpeech = useCallback(() => {
    if (!isPlayingRef.current) return;
    if (isPausedRef.current) {
      resumeSpeech();
    } else {
      pauseSpeech();
    }
  }, [pauseSpeech, resumeSpeech]);

  const toggleSpeech = () => {
    if (isPlaying || isLocalEdgeTtsPlaying()) {
      stopAllSpeech();
    } else {
      speakText(content);
    }
  };

  const handleTextareaClick = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    if (isEditing) return;

    const textarea = e.currentTarget;
    if (textarea.selectionStart !== textarea.selectionEnd) {
      // User is selecting text, do not trigger audio
      return;
    }

    if (isPlaying || isLocalEdgeTtsPlaying()) {
      stopAllSpeech();
    } else {
      const clickPos = textarea.selectionStart;
      if (typeof clickPos === "number") {
        let textToRead = content.substring(clickPos);
        if (!textToRead.trim()) {
          textToRead = content;
        }
        speakText(textToRead);
      }
    }
  };

  useEffect(() => {
    if (isEditing) {
      stopAllSpeech();
    }
  }, [isEditing, stopAllSpeech]);

  useEffect(() => {
    const unsubscribeState = subscribeLocalEdgeTtsState((playing) => {
      if (!playing && !isRelayingRef.current && isLocalEdgeVoice(speechVoice)) {
        isPlayingRef.current = false;
        isPausedRef.current = false;
        setIsPlaying(false);
        setIsPaused(false);
      }
    });
    const unsubscribePause = subscribeLocalEdgeTtsPauseState((paused) => {
      if (
        !isRelayingRef.current &&
        isLocalEdgeVoice(speechVoice) &&
        isPlayingRef.current
      ) {
        isPausedRef.current = paused;
        setIsPaused(paused);
      }
    });
    return () => {
      unsubscribeState();
      unsubscribePause();
    };
  }, [speechVoice]);

  useEffect(() => {
    return () => {
      stopAllSpeech();
    };
  }, [stopAllSpeech]);

  const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isEditing) return;

    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) {
      // ユーザーがテキスト選択中なら音声再生はトリガーしない
      return;
    }

    if (isPlaying || isLocalEdgeTtsPlaying()) {
      stopAllSpeech();
    } else {
      const previewEl = previewRef.current;
      if (!previewEl) return;

      let textToRead = "";
      let startNode: Node | null = null;
      let startOffset = 0;

      if (document.caretRangeFromPoint) {
        const pointRange = document.caretRangeFromPoint(e.clientX, e.clientY);
        if (pointRange && previewEl.contains(pointRange.startContainer)) {
          startNode = pointRange.startContainer;
          startOffset = pointRange.startOffset;
        }
      } else if ((document as any).caretPositionFromPoint) {
        const pos = (document as any).caretPositionFromPoint(e.clientX, e.clientY);
        if (pos && previewEl.contains(pos.offsetNode)) {
          startNode = pos.offsetNode;
          startOffset = pos.offset;
        }
      }

      if (startNode) {
        try {
          const range = document.createRange();
          range.setStart(startNode, startOffset);
          range.setEnd(previewEl, previewEl.childNodes.length);
          textToRead = range.toString();
        } catch {
          // ignore error
        }
      }

      // フォールバック: クリックされた要素(target)からpreviewElの末尾まで
      if (!textToRead.trim()) {
        const target = e.target as HTMLElement;
        if (previewEl.contains(target) && target !== previewEl) {
          try {
            const range = document.createRange();
            range.setStartBefore(target);
            range.setEnd(previewEl, previewEl.childNodes.length);
            textToRead = range.toString();
          } catch {
            // ignore error
          }
        }
      }

      if (!textToRead.trim()) {
        textToRead = previewEl.innerText || content;
      }

      if (textToRead.trim()) {
        speakText(textToRead);
      }
    }
  };

  // Handle vertical scroll with mouse wheel (supports both textarea and markdown preview)
  useEffect(() => {
    const el = isEditing ? textareaRef.current : previewRef.current;
    if (!el) return;

    const handleWheel = (event: Event) => {
      const e = event as WheelEvent;
      if (isVertical && e.deltaY !== 0) {
        e.preventDefault();
        // Since vertical-rl flow relies on horizontal scrolling, map deltaY to scrollLeft.
        // Scroll amount is adjusted for typical mouse wheel feel (reversed per user request)
        el.scrollLeft -= e.deltaY;
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      el.removeEventListener("wheel", handleWheel);
    };
  }, [isVertical, isEditing]);

  // タイトルを動的に生成
  const displayTitle = (() => {
    const contentToSearch = content.trim();
    if (!contentToSearch) return "UNTITLED";
    // 改行、または日本語の句点、感嘆符、疑問符、あるいは英語の末尾記号（.+スペース）で句切る。
    const match = contentToSearch.match(
      /^[\s\S]*?(?:[。！？\n]|[.!?](?:\s|$))/,
    );
    if (match) {
      return match[0].trim();
    } else {
      return contentToSearch.trim();
    }
  })();

  const colors = getThemeColors(theme as Theme);
  const isPaperActive = isPaperMode;
  const panelBgClass = isPaperActive ? "bg-[#FAF6F0]" : colors.panelBg;
  const textMainClass = isPaperActive ? "text-[#181818]" : colors.textMain;
  const textDimClass = isPaperActive ? "text-black/30" : colors.textDim;
  const controlBoxClass = colors.isDark
    ? `${colors.panelBg} ${colors.textMain}`
    : "bg-white";
  const inactiveButtonClass = colors.isDark
    ? `${colors.panelBg} ${colors.textSub} ${colors.textSubHover} ${colors.accentBgHover}`
    : `bg-white ${colors.textSubHover}`;
  const disabledNavButtonClass = colors.isDark
    ? `${colors.panelBg} ${colors.textSub} opacity-30 cursor-not-allowed`
    : "bg-white opacity-30 cursor-not-allowed";

  const tableBorderColor = isPaperActive
    ? "border-[#c8c0b2]"
    : colors.borderStrong;

  // テーブル内フォントサイズ（本文文字サイズに連動して約88%に調整、極小化を防ぐため最低12px）
  const tableFontSize = Math.max(12, Math.round(textSize * 0.88));
  // テーブル内行間（本文の行間に心地よく追従しつつ、枠線内で詰まりすぎず間延びもしないバランス）
  const tableLineHeight = Math.max(1.2, Math.min(1.8, Number(editorLineHeight) * 0.88)).toFixed(2);
  const bodyLineHeight = Number(editorLineHeight);

  const markdownComponents = {
    table: ({ node, ...props }: any) => (
      <div
        className={
          isVertical
            ? "max-h-full inline-block mx-4 my-auto overflow-y-auto overflow-x-visible thin-scrollbar align-top"
            : "w-full my-4 overflow-x-auto thin-scrollbar"
        }
        style={{ writingMode: isVertical ? "vertical-rl" : "horizontal-tb" }}
      >
        <table
          className={`border-collapse border ${tableBorderColor} ${
            isVertical ? "max-h-full" : "w-full my-1"
          }`}
          style={{
            writingMode: isVertical ? "vertical-rl" : "horizontal-tb",
            fontSize: `${tableFontSize}px`,
            lineHeight: tableLineHeight,
          }}
          {...props}
        />
      </div>
    ),
    thead: ({ node, ...props }: any) => (
      <thead
        className={`${
          isVertical ? "border-l-2" : "border-b-2"
        } ${tableBorderColor} ${
          isPaperActive ? "bg-black/5" : colors.isDark ? "bg-white/5" : "bg-slate-100"
        } font-bold`}
        {...props}
      />
    ),
    tbody: ({ node, ...props }: any) => (
      <tbody className="divide-y divide-inherit" {...props} />
    ),
    tr: ({ node, ...props }: any) => (
      <tr
        className={`${
          isVertical ? "border-l" : "border-b"
        } ${tableBorderColor} transition-colors hover:bg-black/5 dark:hover:bg-white/5`}
        {...props}
      />
    ),
    th: ({ node, ...props }: any) => (
      <th
        className={`p-2.5 sm:p-3 font-bold border ${tableBorderColor} align-top tracking-wider whitespace-normal`}
        style={{
          writingMode: isVertical ? "vertical-rl" : "horizontal-tb",
          fontSize: `${tableFontSize}px`,
          lineHeight: tableLineHeight,
        }}
        {...props}
      />
    ),
    td: ({ node, ...props }: any) => (
      <td
        className={`p-2.5 sm:p-3 border ${tableBorderColor} align-top break-words whitespace-normal`}
        style={{
          writingMode: isVertical ? "vertical-rl" : "horizontal-tb",
          fontSize: `${tableFontSize}px`,
          lineHeight: tableLineHeight,
        }}
        {...props}
      />
    ),
    h1: ({ node, ...props }: any) => (
      <h1
        className={`font-bold tracking-wide ${
          isVertical
            ? "mx-4 my-0 pr-1.5 border-r border-current/20"
            : "my-4 mx-0 pb-1.5 border-b border-current/20"
        }`}
        style={{
          fontSize: `${Math.round(textSize * 1.35)}px`,
          lineHeight: Math.max(1.2, bodyLineHeight * 0.9),
        }}
        {...props}
      />
    ),
    h2: ({ node, ...props }: any) => (
      <h2
        className={`font-bold tracking-wide ${
          isVertical
            ? "mx-3.5 my-0 pr-1 border-r border-current/15"
            : "my-3 mx-0 pb-1 border-b border-current/15"
        }`}
        style={{
          fontSize: `${Math.round(textSize * 1.2)}px`,
          lineHeight: Math.max(1.2, bodyLineHeight * 0.9),
        }}
        {...props}
      />
    ),
    h3: ({ node, ...props }: any) => (
      <h3
        className={`font-bold tracking-wide ${
          isVertical ? "mx-3 my-0" : "my-2 mx-0"
        }`}
        style={{
          fontSize: `${Math.round(textSize * 1.08)}px`,
          lineHeight: bodyLineHeight,
        }}
        {...props}
      />
    ),
    h4: ({ node, ...props }: any) => (
      <h4
        className={`font-bold ${
          isVertical ? "mx-2 my-0" : "my-2 mx-0"
        }`}
        style={{
          fontSize: `${textSize}px`,
          lineHeight: bodyLineHeight,
        }}
        {...props}
      />
    ),
    p: ({ node, ...props }: any) => (
      <p
        className={`whitespace-pre-wrap break-words ${
          isVertical ? "mx-2.5 my-0" : "my-2.5 mx-0"
        }`}
        style={{
          fontSize: `${textSize}px`,
          lineHeight: bodyLineHeight,
        }}
        {...props}
      />
    ),
    ul: ({ node, ...props }: any) => (
      <ul
        className={`list-disc list-outside space-y-1 ${
          isVertical ? "mx-3 my-0 pt-6" : "my-3 mx-0 pl-6"
        }`}
        style={{
          fontSize: `${textSize}px`,
          lineHeight: bodyLineHeight,
        }}
        {...props}
      />
    ),
    ol: ({ node, ...props }: any) => (
      <ol
        className={`list-decimal list-outside space-y-1 ${
          isVertical ? "mx-3 my-0 pt-6" : "my-3 mx-0 pl-6"
        }`}
        style={{
          fontSize: `${textSize}px`,
          lineHeight: bodyLineHeight,
        }}
        {...props}
      />
    ),
    li: ({ node, ...props }: any) => (
      <li
        style={{
          lineHeight: bodyLineHeight,
        }}
        {...props}
      />
    ),
    strong: ({ node, ...props }: any) => (
      <strong className="font-bold opacity-100" {...props} />
    ),
    blockquote: ({ node, ...props }: any) => (
      <blockquote
        className={`opacity-80 italic ${
          isVertical
            ? `border-r-4 ${tableBorderColor} pr-3 mx-3 my-0`
            : `border-l-4 ${tableBorderColor} pl-3 py-1 my-3 mx-0`
        }`}
        style={{
          lineHeight: bodyLineHeight,
        }}
        {...props}
      />
    ),
    code: ({ node, inline, ...props }: any) => (
      <code
        className="bg-black/10 dark:bg-white/10 px-1.5 py-0.5 rounded font-mono text-[0.9em]"
        {...props}
      />
    ),
    hr: ({ node, ...props }: any) => (
      <hr
        className={`${
          isVertical
            ? `mx-6 border-r ${tableBorderColor} inline-block h-full align-top`
            : `my-6 border-t ${tableBorderColor}`
        }`}
        {...props}
      />
    ),
  };

  // Focus on mount
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  }, []);

  const handleSave = useCallback(() => {
    onSave(log, content);
  }, [onSave, log, content]);

  const increaseTextSize = () => {
    if (setEditorTextSize) setEditorTextSize(Math.min(textSize + 2, 72));
  };

  const decreaseTextSize = () => {
    if (setEditorTextSize) setEditorTextSize(Math.max(textSize - 2, 8));
  };

  // Handle Ctrl+S, Space (Pause/Resume), and Navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        handleSave();
      }
      if (e.key === "Escape") {
        onClose();
      }

      // Space: Pause/Resume during voice read-aloud (preview mode)
      if (
        !isEditing &&
        (e.code === "Space" || e.key === " ") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        isPlayingRef.current
      ) {
        const target = e.target as HTMLElement | null;
        const tagName = target?.tagName?.toLowerCase();
        const isFormInput =
          tagName === "textarea" ||
          tagName === "input" ||
          tagName === "select" ||
          Boolean(target?.isContentEditable);
        if (!isFormInput) {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat) {
            togglePauseSpeech();
          }
          return;
        }
      }

      // j, k and Home, End navigation when not editing text
      if (!isEditing && e.target instanceof HTMLElement) {
        const tagName = e.target.tagName.toLowerCase();
        if (tagName !== "textarea" && tagName !== "input") {
          if (e.key === "k" && hasNext && onNavigate) {
            e.preventDefault();
            onNavigate("NEXT");
          }
          if (e.key === "j" && hasPrev && onNavigate) {
            e.preventDefault();
            onNavigate("PREV");
          }
          if (e.key === "Home") {
            e.preventDefault();
            scrollToBeginning();
          }
          if (e.key === "End") {
            e.preventDefault();
            scrollToEnd();
          }
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    content,
    log,
    handleSave,
    onClose,
    isEditing,
    hasPrev,
    hasNext,
    onNavigate,
    scrollToBeginning,
    scrollToEnd,
    togglePauseSpeech,
  ]);

  const formattedDate = (() => {
    if (!log.dateStr || log.dateStr.length !== 8) return "";
    const year = log.dateStr.substring(0, 4);
    const month = log.dateStr.substring(4, 6);
    const day = log.dateStr.substring(6, 8);
    
    if (theme === "JAPAN" || theme === "PEPER") {
      return `${year}年${parseInt(month, 10)}月${parseInt(day, 10)}日`;
    }
    return `${year} / ${month} / ${day}`;
  })();

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-12"
      >
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-black/60 backdrop-blur-md"
          onClick={onClose}
        ></div>

        {/* Editor Wrapper (Theme Design) */}
        <div
          className={`relative w-full h-[95vh] max-w-[2400px] flex flex-col ${colors.panelBg} ${colors.shadowLg} overflow-hidden rounded-md`}
        >
          {/* Editor Header (Stealth UI) */}
          <div
            className={`relative flex-none flex flex-col px-6 pt-6 pb-4 ${colors.panelBg} shrink-0 border-b border-black/5 dark:border-white/5`}
          >
            {/* Close Button */}
            <button
              onClick={onClose}
              title="閉じる"
              className={`absolute top-3 right-3 z-50 ${colors.borderStrong} border px-1.5 py-0.5 rounded-sm ${inactiveButtonClass} transition-colors flex items-center justify-center cursor-pointer`}
            >
              <X size={12} strokeWidth={2.5} />
            </button>

            {/* Title Display */}
            <div className="mb-4 pr-10 mt-1">
              <div
                className={`font-bold ${colors.textMain} whitespace-pre-wrap break-all`}
                style={{
                  fontSize: `${Math.max(18, textSize * 1.2)}px`,
                  fontFamily: textFont,
                  lineHeight: 1.4,
                  minHeight: "2.8em",
                }}
              >
                {displayTitle}
              </div>
              <div className="mt-2 flex items-center flex-wrap gap-2">
                {formattedDate && (
                  <div className={`text-xs font-bold ${colors.textMain} opacity-80`}>
                    {formattedDate}
                  </div>
                )}
                <div
                  className={`text-[10px] ${colors.textSub} opacity-40 truncate`}
                >
                  {log.name}
                </div>
              </div>
            </div>

            {/* Toolbar */}
            <div
              className={`flex items-center justify-between gap-x-4 gap-y-3 w-full text-[10px] uppercase tracking-wider ${colors.textMain} font-bold select-none flex-wrap overflow-x-auto no-scrollbar`}
            >
              <div className="flex items-center gap-3 flex-wrap">
                {/* Text Size Controls */}
                {setEditorTextSize && (
                  <div
                    className={`flex items-center gap-2 ${colors.borderStrong} border px-2 py-0.5 rounded-sm ${controlBoxClass}`}
                  >
                  <button
                    onClick={decreaseTextSize}
                    title="文字を小さく"
                    className={`${colors.textSubHover} hover:opacity-100 transition-colors px-1 font-mono`}
                  >
                    -
                  </button>
                  <span
                    className="font-mono w-[16px] text-center"
                    title="現在の文字サイズ"
                  >
                    {textSize}
                  </span>
                  <button
                    onClick={increaseTextSize}
                    title="文字を大きく"
                    className={`${colors.textSubHover} hover:opacity-100 transition-colors px-1 font-mono`}
                  >
                    +
                  </button>
                </div>
              )}

              {/* Layout Controls */}
              <div className="flex items-center gap-2">
                {setEditorMaxWidth && (
                  <div
                    className={`flex items-center gap-2 ${colors.borderStrong} border px-2 py-0.5 rounded-sm ${controlBoxClass}`}
                    title="幅"
                  >
                    <span className="opacity-50">W:</span>
                    <button
                      onClick={() =>
                        setEditorMaxWidth(Math.max(400, editorMaxWidth - 40))
                      }
                      className={`${colors.textSubHover} hover:opacity-100 transition-colors px-1 font-mono`}
                    >
                      -
                    </button>
                    <span className="font-mono w-[28px] text-center">
                      {editorMaxWidth}
                    </span>
                    <button
                      onClick={() =>
                        setEditorMaxWidth(Math.min(2400, editorMaxWidth + 40))
                      }
                      className={`${colors.textSubHover} hover:opacity-100 transition-colors px-1 font-mono`}
                    >
                      +
                    </button>
                  </div>
                )}

                {setEditorLineHeight && (
                  <div
                    className={`flex items-center gap-2 ${colors.borderStrong} border px-2 py-0.5 rounded-sm ${controlBoxClass}`}
                    title="行間"
                  >
                    <span className="opacity-50">LH:</span>
                    <button
                      onClick={() =>
                        setEditorLineHeight(
                          Math.max(
                            1,
                            Number((editorLineHeight - 0.1).toFixed(1)),
                          ),
                        )
                      }
                      className={`${colors.textSubHover} hover:opacity-100 transition-colors px-1 font-mono`}
                    >
                      -
                    </button>
                    <span className="font-mono w-[20px] text-center">
                      {editorLineHeight.toFixed(1)}
                    </span>
                    <button
                      onClick={() =>
                        setEditorLineHeight(
                          Math.min(
                            4,
                            Number((editorLineHeight + 0.1).toFixed(1)),
                          ),
                        )
                      }
                      className={`${colors.textSubHover} hover:opacity-100 transition-colors px-1 font-mono`}
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
              </div>

              <div className="flex items-center gap-3 flex-wrap ml-auto">
                {/* Align Group */}
                <div className="flex items-center gap-4">
                <button
                  onClick={() => setTextAlign("left")}
                  title="左寄せ"
                  className={`${colors.borderStrong} border px-2 py-0.5 rounded-sm transition-colors ${textAlign === "left" ? colors.activeText + " " + colors.activeBg : inactiveButtonClass}`}
                >
                  <AlignLeft size={14} strokeWidth={2.5} />
                </button>
                <button
                  onClick={() => setTextAlign("center")}
                  title="中央寄せ"
                  className={`${colors.borderStrong} border px-2 py-0.5 rounded-sm transition-colors ${textAlign === "center" ? colors.activeText + " " + colors.activeBg : inactiveButtonClass}`}
                >
                  <AlignCenter size={14} strokeWidth={2.5} />
                </button>
                <button
                  onClick={() => setTextAlign("right")}
                  title="右寄せ"
                  className={`${colors.borderStrong} border px-2 py-0.5 rounded-sm transition-colors ${textAlign === "right" ? colors.activeText + " " + colors.activeBg : inactiveButtonClass}`}
                >
                  <AlignRight size={14} strokeWidth={2.5} />
                </button>
              </div>

              <div className={`w-[1px] h-3 ${colors.borderStrong}`}></div>

              {/* Direction Group */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsVertical(false)}
                  title="横書き"
                  className={`${colors.borderStrong} border px-2 py-0.5 rounded-sm transition-colors ${!isVertical ? colors.activeText + " " + colors.activeBg : inactiveButtonClass}`}
                >
                  HORIZ
                </button>
                <button
                  onClick={() => setIsVertical(true)}
                  title="縦書き"
                  className={`${colors.borderStrong} border px-2 py-0.5 rounded-sm transition-colors ${isVertical ? colors.activeText + " " + colors.activeBg : inactiveButtonClass}`}
                >
                  VERT
                </button>
              </div>

              <div className={`w-[1px] h-3 ${colors.borderStrong}`}></div>

              <button
                onClick={() => setIsPaperMode(!isPaperMode)}
                title="ペーパーモード"
                className={`w-[92px] justify-center text-center ${colors.borderStrong} border py-0.5 rounded-sm inline-flex items-center transition-colors ${isPaperMode ? colors.activeText + " " + colors.activeBg : inactiveButtonClass}`}
              >
                PAPER / {isPaperMode ? "ON" : "OFF"}
              </button>

              <div className={`w-[1px] h-3 ${colors.borderStrong}`}></div>

              {/* Play Button + Voice Switcher Dropdown */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={(e) => {
                    e.currentTarget.blur();
                    toggleSpeech();
                  }}
                  className={`flex items-center gap-2 ${colors.borderStrong} border px-3 py-0.5 rounded-sm transition-colors ${isPlaying ? colors.activeText + " " + colors.activeBg : inactiveButtonClass}`}
                  title={
                    isPlaying
                      ? isPaused
                        ? "一時停止中（Space: 再開 / クリック: 停止）"
                        : "STOP（Space: 一時停止）"
                      : "VOICE"
                  }
                >
                  {isPlaying ? (
                    isPaused ? (
                      <Pause size={12} fill="currentColor" />
                    ) : (
                      <Square size={12} fill="currentColor" />
                    )
                  ) : (
                    <Play size={12} fill="currentColor" />
                  )}
                  <span>VOICE</span>
                </button>

                {onSelectVoice && (
                  <div className="relative flex items-center">
                    <select
                      value={speechVoice}
                      onChange={(e) => {
                        onSelectVoice(e.target.value);
                        e.currentTarget.blur();
                      }}
                      title="読み上げボイスを切り替え（再生中は続きからリレー再生）"
                      className={`appearance-none ${colors.borderStrong} border pl-2 pr-5 py-0.5 rounded-sm ${colors.isDark ? `${colors.panelBg} ${colors.textMain} ${colors.accentBgHover}` : "bg-white text-slate-900"} text-[10px] font-bold tracking-wider outline-none cursor-pointer transition-colors`}
                    >
                      {(ttsVoices || []).map((v: TtsVoiceOption) => (
                        <option
                          key={v.id}
                          value={v.id}
                          className="bg-slate-900 text-slate-100"
                        >
                          {getCompactVoiceLabel(v)}
                        </option>
                      ))}
                      {speechVoice &&
                        !(ttsVoices || []).some(
                          (v: TtsVoiceOption) => v.id === speechVoice,
                        ) && (
                          <option
                            value={speechVoice}
                            className="bg-slate-900 text-slate-100"
                          >
                            {speechVoice}
                          </option>
                        )}
                    </select>
                    <ChevronDown
                      size={11}
                      className={`absolute right-1.5 ${colors.isDark ? colors.textSub : "text-slate-600"} pointer-events-none`}
                    />
                  </div>
                )}
              </div>

              {/* Edit Toggle */}
              <button
                onClick={() => {
                  const nextState = !isEditing;
                  if (nextState) {
                    stopAllSpeech();
                  }
                  setIsEditing(nextState);
                  if (nextState) {
                    setTimeout(() => textareaRef.current?.focus(), 0);
                  }
                }}
                title={isEditing ? "プレビュー表示に戻る" : "テキスト編集モードにする"}
                className={`${colors.borderStrong} border px-3 py-0.5 rounded-sm flex items-center transition-colors ${isEditing ? colors.activeText + " " + colors.activeBg : inactiveButtonClass}`}
              >
                {isEditing ? "VIEW" : "EDIT"}
              </button>

              {/* Save Button */}
              <button
                onClick={handleSave}
                title="保存 (Ctrl+S)"
                className={`${colors.borderStrong} border px-3 py-0.5 rounded-sm ${inactiveButtonClass} transition-colors flex items-center gap-1`}
              >
                <span className="opacity-50">[CTRL+S]</span> SAVE
              </button>

              <div className={`w-[1px] h-3 ${colors.borderStrong}`}></div>

              {/* Navigation Group */}
              {onNavigate && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => hasPrev && onNavigate('PREV')}
                    disabled={!hasPrev}
                    title="古いファイルへ"
                    className={`${colors.borderStrong} border px-3 py-0.5 rounded-sm flex items-center transition-colors ${hasPrev ? inactiveButtonClass : disabledNavButtonClass}`}
                  >
                    PREV
                  </button>
                  <button
                    onClick={() => hasNext && onNavigate('NEXT')}
                    disabled={!hasNext}
                    title="新しいファイルへ"
                    className={`${colors.borderStrong} border px-3 py-0.5 rounded-sm flex items-center transition-colors ${hasNext ? inactiveButtonClass : disabledNavButtonClass}`}
                  >
                    NEXT
                  </button>
                </div>
              )}
              </div>

            </div>
          </div>

          {/* Editor Body */}
          <div
            className={`flex-1 w-full flex justify-center py-8 px-6 ${panelBgClass} overflow-hidden group relative`}
          >
            {isVertical && (
              <>
                {/* Left Controls: End & Scroll Left */}
                <div
                  className="absolute left-4 top-1/2 -translate-y-1/2 flex flex-col items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ zIndex: 20 }}
                >
                  <button
                    onClick={scrollToEnd}
                    className={`p-2 rounded-full ${colors.borderStrong} border bg-black/5 dark:bg-white/5 hover:bg-black/15 dark:hover:bg-white/15 transition-colors flex items-center justify-center cursor-pointer shadow-sm`}
                    title="一番最後へ移動 (末尾)"
                  >
                    <ChevronsLeft size={24} className={textMainClass} />
                  </button>
                  <button
                    onMouseDown={() => startScroll(-1)}
                    onMouseUp={stopScroll}
                    onMouseLeave={stopScroll}
                    onTouchStart={() => startScroll(-1)}
                    onTouchEnd={stopScroll}
                    className={`p-2 rounded-full ${colors.borderStrong} border bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors flex items-center justify-center cursor-pointer shadow-sm`}
                    title="左へスクロール (長押し)"
                  >
                    <ChevronLeft size={28} className={textMainClass} />
                  </button>
                </div>

                {/* Right Controls: Start & Scroll Right */}
                <div
                  className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ zIndex: 20 }}
                >
                  <button
                    onClick={scrollToBeginning}
                    className={`p-2 rounded-full ${colors.borderStrong} border bg-black/5 dark:bg-white/5 hover:bg-black/15 dark:hover:bg-white/15 transition-colors flex items-center justify-center cursor-pointer shadow-sm`}
                    title="一番前へ移動 (先頭)"
                  >
                    <ChevronsRight size={24} className={textMainClass} />
                  </button>
                  <button
                    onMouseDown={() => startScroll(1)}
                    onMouseUp={stopScroll}
                    onMouseLeave={stopScroll}
                    onTouchStart={() => startScroll(1)}
                    onTouchEnd={stopScroll}
                    className={`p-2 rounded-full ${colors.borderStrong} border bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors flex items-center justify-center cursor-pointer shadow-sm`}
                    title="右へスクロール (長押し)"
                  >
                    <ChevronRight size={28} className={textMainClass} />
                  </button>
                </div>
              </>
            )}

            <div
              className={`w-full h-full relative transition-all`}
              style={{ maxWidth: `${editorMaxWidth}px` }}
            >
              {content === "" && isEditing && (
                <div
                  className={`absolute top-0 left-0 ${textDimClass} font-bold pointer-events-none whitespace-pre-wrap select-none w-full`}
                  style={{
                    textAlign,
                    fontSize: `${textSize}px`,
                    fontFamily: textFont,
                    writingMode: isVertical ? "vertical-rl" : "horizontal-tb",
                  }}
                >
                  Type your text here...
                </div>
              )}
              {isEditing ? (
                <textarea
                  ref={textareaRef}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className={`w-full h-full bg-transparent resize-none outline-none ${textMainClass} thin-scrollbar relative z-10 font-sans`}
                  style={{
                    textAlign,
                    writingMode: isVertical ? "vertical-rl" : "horizontal-tb",
                    fontSize: `${textSize}px`,
                    fontFamily: textFont,
                    lineHeight: Number(editorLineHeight),
                  }}
                  spellCheck={false}
                />
              ) : (
                <div
                  ref={previewRef}
                  onDoubleClick={() => {
                    stopAllSpeech();
                    setIsEditing(true);
                    setTimeout(() => textareaRef.current?.focus(), 0);
                  }}
                  onClick={handlePreviewClick}
                  className={`w-full h-full overflow-auto outline-none ${textMainClass} thin-scrollbar relative z-10 font-sans select-text`}
                  style={{
                    textAlign,
                    writingMode: isVertical ? "vertical-rl" : "horizontal-tb",
                    fontSize: `${textSize}px`,
                    fontFamily: textFont,
                    lineHeight: Number(editorLineHeight),
                  }}
                  title="ダブルクリックで編集"
                >
                  {content.trim() === "" ? (
                    <div className={`${textDimClass} italic select-none`}>No content</div>
                  ) : (
                    <Markdown
                      remarkPlugins={[remarkGfm]}
                      components={markdownComponents}
                    >
                      {content}
                    </Markdown>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Footer Line */}
          <div
            className={`flex-none p-6 flex flex-col items-center justify-center text-[9px] ${colors.textDim} tracking-widest uppercase ${colors.panelBg}`}
          >
            <div>{content.length} CHARS • {isEditing ? "EDITING MODE" : "PREVIEW MODE (DOUBLE CLICK TO EDIT)"}</div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
