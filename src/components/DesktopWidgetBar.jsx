import React, { useState, useRef, useEffect } from 'react'
import {
  Pin,
  PinOff,
  Minus,
  X,
  Calendar,
  Settings,
  LayoutGrid,
  Square,
  Droplets,
  Layers
} from 'lucide-react'

export default function DesktopWidgetBar({
  isWidget,
  widgetView = 'grid', // 'grid' (DesktopCal 대형) | 'compact' (슬림 위젯)
  isLocked,
  onToggleLock,
  onToggleWidgetMode,
  onToggleViewType,
  widgetOpacity = 90,
  onChangeOpacity,
  onMinimizeToTray,
  onClose,
  onOpenSettings
}) {
  const [showOpacityPopover, setShowOpacityPopover] = useState(false)
  const popoverRef = useRef(null)

  // 외부 클릭 시 투명도 팝오버 닫기
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setShowOpacityPopover(false)
      }
    }
    if (showOpacityPopover) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showOpacityPopover])

  return (
    <div
      className={`w-full flex items-center justify-between px-3 py-1.5 select-none border-b transition-colors relative z-40 ${isWidget
        ? 'bg-black/25 text-white border-white/10 rounded-t-xl'
        : 'bg-white dark:bg-[#1A1918] text-[#181715] dark:text-[#F3F1EC] border-[#E6E4DD] dark:border-[#2A2926]'
        } ${isLocked ? '' : 'cursor-move'}`}
      style={{ WebkitAppRegion: isLocked ? 'no-drag' : 'drag' }}
    >
      {/* Left: Brand / Title */}
      <div className="flex items-center gap-2" style={{ WebkitAppRegion: isLocked ? 'no-drag' : 'drag' }}>
        <div className="w-5 h-5 rounded-md bg-[#181715] dark:bg-[#F3F1EC] flex items-center justify-center text-white dark:text-[#181715]">
          <Calendar className="w-3 h-3" />
        </div>
        <span className="text-xs font-bold tracking-tight drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]">DailyMate</span>
        {isWidget && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/80 font-medium">
            {widgetView === 'grid' ? '바탕화면 달력' : '미니 위젯'}
          </span>
        )}
      </div>

      {/* Right: Actions */}
      <div
        className="flex items-center gap-1"
        style={{ WebkitAppRegion: 'no-drag' }}
      >
        {!isWidget && onToggleWidgetMode && (
          <button
            type="button"
            onClick={onToggleWidgetMode}
            title="바탕화면 위젯 모드로 돌아가기"
            className="p-1 px-2 rounded-md transition-colors flex items-center gap-1 text-[11px] font-semibold bg-[#181715] text-white hover:bg-[#2E2C28] dark:bg-[#F3F1EC] dark:text-[#181715] dark:hover:bg-[#E2DFD7] cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>위젯 모드</span>
          </button>
        )}

        {isWidget && onToggleViewType && (
          <button
            type="button"
            onClick={onToggleViewType}
            title={widgetView === 'grid' ? '슬림 사이드 위젯 모드로 전환' : '바탕화면 대형 달력 모드로 전환'}
            className="p-1 text-white/75 hover:text-white hover:bg-white/10 rounded-md transition-colors flex items-center gap-1 text-[11px] font-medium px-2 bg-white/5 cursor-pointer"
          >
            {widgetView === 'grid' ? (
              <>
                <Square className="w-3.5 h-3.5 text-[#F27B63]" />
                <span className="hidden sm:inline">슬림 뷰</span>
              </>
            ) : (
              <>
                <LayoutGrid className="w-3.5 h-3.5 text-[#F27B63]" />
                <span className="hidden sm:inline">대형 달력</span>
              </>
            )}
          </button>
        )}

        {isWidget && onChangeOpacity && (
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setShowOpacityPopover(!showOpacityPopover)}
              title={`위젯 투명도 조절 (현재: ${widgetOpacity}%)`}
              className={`p-1 px-2 rounded-md transition-colors flex items-center gap-1 text-[11px] font-medium cursor-pointer ${showOpacityPopover
                ? 'text-white bg-[#D94E34]/60'
                : 'text-white/75 hover:text-white hover:bg-white/10 bg-white/5'
                }`}
            >
              <Droplets className="w-3.5 h-3.5 text-[#F27B63]" />
              <span className="tabular-nums">{widgetOpacity}%</span>
            </button>

            {showOpacityPopover && (
              <div
                className="absolute right-0 top-full mt-2 w-52 p-3 bg-white/95 dark:bg-[#1A1918]/95 backdrop-blur-xl border border-[#E6E4DD] dark:border-[#2A2926] rounded-xl shadow-2xl z-50"
                style={{ WebkitAppRegion: 'no-drag' }}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#181715] dark:text-[#F3F1EC] flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-[#D94E34]" />
                    <span>창 투명도</span>
                  </span>
                  <span className="text-xs font-bold text-[#D94E34] dark:text-[#E65C40] tabular-nums">
                    {widgetOpacity}%
                  </span>
                </div>

                <input
                  type="range"
                  min="30"
                  max="100"
                  step="5"
                  value={widgetOpacity}
                  onChange={(e) => onChangeOpacity(Number(e.target.value))}
                  className="w-full h-1.5 bg-[#E6E4DD] dark:bg-[#2E2D2A] rounded-lg appearance-none cursor-pointer accent-[#D94E34]"
                />

                <div className="grid grid-cols-4 gap-1 mt-3">
                  {[50, 70, 85, 100].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeOpacity(val)}
                      className={`py-1 text-[10px] font-semibold rounded-md transition-colors cursor-pointer tabular-nums ${widgetOpacity === val
                        ? 'bg-[#D94E34] text-white'
                        : 'bg-[#F2F0EB] dark:bg-[#242320] text-[#57544D] dark:text-[#B5B1A8] hover:bg-[#EAE7E0] dark:hover:bg-[#2E2D2A]'
                        }`}
                    >
                      {val}%
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onToggleLock}
          title={isLocked ? '위치 고정 해제 (드래그 가능)' : '위치 고정 (잠금)'}
          className={`p-1 rounded-md transition-colors cursor-pointer ${isLocked
            ? 'text-[#F27B63] bg-[#D94E34]/20'
            : isWidget
              ? 'text-white/70 hover:text-white hover:bg-white/10'
              : 'text-[#57544D] dark:text-[#B5B1A8] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#F2F0EB] dark:hover:bg-[#242320]'
            }`}
        >
          {isLocked ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
        </button>

        {/* 설정 버튼 */}
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            title="설정"
            className={`p-1 rounded-md transition-colors cursor-pointer ${isWidget
              ? 'text-white/70 hover:text-white hover:bg-white/10'
              : 'text-[#57544D] dark:text-[#B5B1A8] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#F2F0EB] dark:hover:bg-[#242320]'
              }`}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        )}

        {/* 트레이로 최소화 */}
        <button
          type="button"
          onClick={onMinimizeToTray}
          title="트레이로 최소화"
          className={`p-1 rounded-md transition-colors cursor-pointer ${isWidget
            ? 'text-white/70 hover:text-white hover:bg-white/10'
            : 'text-[#57544D] dark:text-[#B5B1A8] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#F2F0EB] dark:hover:bg-[#242320]'
            }`}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        {/* 트레이로 숨기기 (닫기) */}
        <button
          type="button"
          onClick={onClose}
          title="닫기 (트레이로 최소화)"
          className={`p-1 rounded-md transition-colors cursor-pointer ${isWidget
            ? 'text-white/70 hover:text-rose-400 hover:bg-white/10'
            : 'text-[#57544D] dark:text-[#B5B1A8] hover:text-rose-500 hover:bg-[#F2F0EB] dark:hover:bg-[#242320]'
            }`}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
