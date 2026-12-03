import { LogFile } from "@/lib/fs";
import { getCalendarDays, toYYYYMMDD, formatTimeStr } from "@/lib/date-utils";
import { Theme, getThemeColors } from "@/lib/theme";
import * as JapaneseHolidays from "japanese-holidays";

export function GridSqView({
  currentDate,
  logs,
  onLogClick,
  onNewLog,
  theme,
  textSize,
  previewWidth,
  previewHeight,
  previewOpacity,
  textFont,
  dateSize,
  dateFont,
  showLogTitles,
}: any) {
  const days = getCalendarDays(
    currentDate.getFullYear(),
    currentDate.getMonth(),
  );
  const todayYYYYMMDD = toYYYYMMDD(new Date());

  const colors = getThemeColors(theme as Theme);

  const logsByDate = logs.reduce(
    (acc: Record<string, LogFile[]>, log: LogFile) => {
      if (!acc[log.dateStr]) acc[log.dateStr] = [];
      acc[log.dateStr].push(log);
      return acc;
    },
    {},
  );

  const getLogsForDay = (dateStr: string) => {
    return logsByDate[dateStr] || [];
  };

  const dayNames = (theme === "JAPAN" || theme === "PEPER") 
    ? ["日曜", "月曜", "火曜", "水曜", "木曜", "金曜", "土曜"] 
    : ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

  const getHeaderColor = (idx: number) => {
    if (theme === "JAPAN" || theme === "PEPER") {
      if (idx === 0) return theme === "PEPER" ? "text-[#D95430]" : "text-[#6E0005]";
      if (idx === 6) return theme === "PEPER" ? "text-[#3E5C76]" : "text-[#082666]";
    }
    return colors.textMain;
  };

  return (
    <div className="h-full flex flex-col p-4 w-full">
      <div className="flex-none flex items-center justify-between mb-2">
        <div
          className={`text-[10px] ${colors.textMain} tracking-widest uppercase`}
        >
          04 CALENDAR BANKS
        </div>
        <div
          className={`text-[10px] ${colors.textSub} tracking-widest flex gap-3`}
        >
          <span>
            SORT: <span className={`${colors.textMain}`}>DATE ↓</span>
          </span>
          <span className={`${colors.textMain} font-bold`}>GRID-SQ VIEW</span>
        </div>
      </div>

      {/* Header Row */}
      <div className="grid grid-cols-7 gap-1 flex-none mb-1">
        {dayNames.map((name, idx) => (
          <div
            key={name}
            className={`text-xs font-bold ${getHeaderColor(idx)} tracking-widest text-center py-1`}
          >
            {name}
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="flex-1 grid grid-cols-7 grid-rows-5 gap-[2px] overflow-hidden">
        {days.slice(0, 35).map((dateStrObj: Date, idx: number) => {
          const dateStr = toYYYYMMDD(dateStrObj);
          const isCurrentMonth =
            dateStrObj.getMonth() === currentDate.getMonth();
          const dayLogs = getLogsForDay(dateStr);
          const isToday = dateStr === todayYYYYMMDD;
          
          const isRightSide = (idx % 7) >= 4;
          const isBottom = idx >= 21;
          const dayOfWeek = idx % 7;
          
          let dateNumColor = isToday ? colors.dateNumToday : colors.dateNum;
          let holidayName = undefined;
          
          if (theme === "JAPAN" || theme === "PEPER") {
            holidayName = JapaneseHolidays.isHoliday(dateStrObj);
            if (dayOfWeek === 0 || holidayName) {
              dateNumColor = theme === "PEPER" ? "text-[#D95430]" : "text-[#6E0005]";
            } else if (dayOfWeek === 6) {
              dateNumColor = theme === "PEPER" ? "text-[#3E5C76]" : "text-[#082666]";
            }
          }

          return (
            <div
              key={dateStr + idx}
              className={`relative border flex flex-col group transition-all duration-300 hover:z-50 hover:opacity-100
                ${isCurrentMonth ? `${colors.border} ${colors.itemBg}` : `${colors.border} ${theme === "PEPER" || theme === "GRAY" ? "bg-white/60" : ""} opacity-50`} 
                ${isToday ? `ring-1 ring-inset ${colors.todayRing}` : ""}
              `}
            >
              {/* TODAY STRIPED BACKGROUND */}
              {isToday && (
                <div
                  className={`absolute inset-0 pointer-events-none z-0 ${colors.todayStripe}`}
                  aria-hidden="true"
                />
              )}

              {/* DEFAULT VIEW (CLIPPED) */}
              <div className="absolute inset-0 p-1 flex flex-col overflow-hidden pointer-events-none group-hover:opacity-0 transition-opacity z-10">
                {/* TODAY BADGE */}
                {isToday && (
                  <div className="absolute top-1 left-1.5 z-20">
                    <span className={`px-1.5 py-0.5 text-[9px] font-bold font-sans tracking-wider leading-none select-none rounded-[2px] shadow-xs ${colors.todayBadge}`}>
                      {(theme === "JAPAN" || theme === "PEPER") ? "今日" : "TODAY"}
                    </span>
                  </div>
                )}

                {/* DATE NUMBER */}
                <div
                  className={`absolute top-0 right-1 font-bold select-none leading-none pt-1 flex flex-col items-end ${dateNumColor}`}
                >
                  <span style={{ fontSize: `${dateSize}px`, fontFamily: dateFont }}>
                    {dateStrObj.getDate()}
                  </span>
                </div>
                
                {holidayName && (
                  <div className={`absolute bottom-1 right-1 text-[11px] font-sans font-bold leading-none tracking-tight z-10 max-w-[95%] truncate text-right ${dateNumColor}`}>
                    {holidayName}
                  </div>
                )}

                <div className="flex-1 mt-6 flex flex-col gap-[2px]">
                  {showLogTitles &&
                    dayLogs.slice(0, 3).map((log: LogFile) => (
                      <div
                        key={log.name}
                        onClick={(e) => {
                          e.stopPropagation();
                          onLogClick(log);
                        }}
                        className={`border ${colors.borderStrong} ${
                          theme === "PEPER"
                            ? "bg-white hover:bg-[#D95430] hover:text-white hover:border-[#D95430]"
                            : theme === "WHITE" || theme === "GRAY"
                            ? "bg-white hover:bg-neutral-200 hover:border-neutral-900 text-neutral-900"
                            : theme === "JAPAN"
                            ? "bg-white hover:bg-slate-300 hover:border-slate-400 text-slate-900"
                            : `${colors.panelBg} ${colors.itemBgHover} ${colors.borderHover} ${colors.textMain}`
                        } py-[1px] px-1.5 leading-tight truncate pointer-events-auto cursor-pointer ${colors.shadow} transition-colors`}
                        style={{
                          fontSize: `${textSize}px`,
                          fontFamily: textFont,
                        }}
                      >
                        {log.title}
                      </div>
                    ))}
                  {showLogTitles && dayLogs.length > 3 && (
                    <div
                      className={`text-[9px] ${colors.textSub} mt-0.5 pl-1 font-bold`}
                    >
                      + {dayLogs.length - 3} LOGS
                    </div>
                  )}
                </div>
              </div>

              {/* OVERLAY EXPANDED VIEW (VISIBLE ON HOVER) */}
              <div
                className={`absolute ${isBottom ? 'bottom-0' : 'top-0'} ${isRightSide ? 'right-0' : 'left-0'} min-h-full ${colors.itemBg} border ${isToday ? colors.todayBorder : colors.borderStrong} ${colors.shadowLg} flex flex-col pointer-events-auto overlay-preview z-50 overflow-y-auto no-scrollbar`}
                style={{
                  width: `${previewWidth}%`,
                  maxHeight: `${previewHeight}px`,
                  "--preview-opacity": previewOpacity / 100,
                } as React.CSSProperties}
              >
                {/* PREVIEW HEADER */}
                <div className={`sticky top-0 left-0 w-full flex items-center justify-between z-30 p-1 mb-1 border-b ${colors.borderStrong} ${colors.itemBg}`}>
                  <button
                    onClick={() => onNewLog(dateStrObj)}
                    className={`shrink-0 w-4 h-4 ${colors.panelBg} border ${colors.borderStrong} ${colors.textSub} flex items-center justify-center text-[10px] ${colors.accentBgHover} ${colors.textSubHover} cursor-pointer shadow-sm transition-colors`}
                  >
                    +
                  </button>
                  <div 
                    className={`font-bold text-right leading-none flex items-center gap-1.5 ${(theme === "JAPAN" || theme === "PEPER") ? dateNumColor : colors.textMain}`}
                    style={{ fontSize: `12px`, fontFamily: dateFont, letterSpacing: '0.1em' }}
                  >
                    {isToday && (
                      <span className={`px-1 py-0.5 text-[8px] font-sans font-bold leading-none rounded-[2px] ${colors.todayBadge}`}>
                        {(theme === "JAPAN" || theme === "PEPER") ? "今日" : "TODAY"}
                      </span>
                    )}
                    {(theme === "JAPAN" || theme === "PEPER") 
                      ? `${dateStrObj.getMonth() + 1}月${dateStrObj.getDate()}日`
                      : `${dateStrObj.toLocaleString("en-US", { month: "short" }).toUpperCase()} ${dateStrObj.getDate()}`
                    }
                  </div>
                </div>

                {/* LOG STACK */}
                <div className="relative z-20 flex flex-col gap-[2px] p-1 pt-0">
                  {dayLogs.map((log: LogFile) => (
                    <div
                      key={log.name}
                      onClick={() => onLogClick(log)}
                      className={`border ${colors.borderStrong} ${
                        theme === "PEPER"
                          ? "bg-white hover:bg-[#D95430] hover:text-white hover:border-[#D95430] text-[#2D2319]"
                          : theme === "WHITE" || theme === "GRAY"
                          ? "bg-white hover:bg-neutral-200 hover:border-neutral-900 text-neutral-900"
                          : theme === "JAPAN"
                          ? "bg-white hover:bg-slate-300 hover:border-slate-400 text-slate-900"
                          : `${colors.panelBg} ${colors.itemBgHover} ${colors.borderHover} ${colors.textMain}`
                      } group/logitem py-[1px] px-1.5 leading-tight truncate cursor-pointer ${colors.shadow} transition-colors`}
                      title={log.title}
                      style={{
                        fontSize: `${textSize}px`,
                        fontFamily: textFont,
                      }}
                    >
                      <span
                        className={`mr-1.5 ${
                          theme === "PEPER"
                            ? "opacity-60 group-hover/logitem:text-white group-hover/logitem:opacity-95"
                            : theme === "WHITE" || theme === "GRAY"
                            ? "text-neutral-500 group-hover/logitem:text-neutral-900"
                            : theme === "JAPAN"
                            ? "text-slate-500 group-hover/logitem:text-slate-800"
                            : "opacity-50"
                        }`}
                      >
                        {formatTimeStr(log.timeStr)}
                      </span>
                      {log.title}
                    </div>
                  ))}
                  {dayLogs.length === 0 && (
                    <div className={`text-[9px] ${colors.textDim} mt-1 pl-1`}>
                      NO LOGS
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
