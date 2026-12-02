import { useState } from 'react'
import { Plus, Trash2, CheckCircle2, Circle, RotateCcw, Repeat, ChevronDown, ChevronUp } from 'lucide-react'

export function isRoutineDoneOnDate(routine, targetDate) {
  if (!routine || !targetDate) return false
  if (Array.isArray(routine.completedDates)) {
    return routine.completedDates.includes(targetDate)
  }
  return routine.completedDate === targetDate
}

export default function DailyRoutinesPanel({
  routines = [],
  targetDate,
  todayStr,
  onAddRoutine,
  onToggleRoutine,
  onDeleteRoutine,
  onResetDate,
  variant = 'widget', // 'widget' | 'slim'
}) {
  const [inputValue, setInputValue] = useState('')
  const [collapsed, setCollapsed] = useState(false)

  const activeDate = targetDate || todayStr
  const isToday = activeDate === todayStr
  const shortDateLabel = activeDate ? `${Number(activeDate.slice(5, 7))}/${Number(activeDate.slice(8, 10))}` : ''
  const doneCount = routines.filter((r) => isRoutineDoneOnDate(r, activeDate)).length

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmed = inputValue.trim()
    if (!trimmed) return
    onAddRoutine?.(trimmed)
    setInputValue('')
  }

  if (variant === 'slim') {
    return (
      <div className="bg-white/80 dark:bg-[#1A1918]/80 rounded-xl border border-[#E6E4DD] dark:border-[#2A2926] p-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="flex items-center gap-1.5 text-xs font-bold text-[#181715] dark:text-[#F3F1EC] cursor-pointer"
          >
            <Repeat className="w-3.5 h-3.5 text-[#D94E34] dark:text-[#E65C40]" />
            <span>매일 할 일</span>
            {shortDateLabel && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F2F0EB] dark:bg-[#262523] text-[#6B6860] dark:text-[#9C988E] font-medium">
                {isToday ? '오늘' : shortDateLabel}
              </span>
            )}
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#FDF1EE] dark:bg-[#D94E34]/15 text-[#B93820] dark:text-[#F27B63] font-semibold tabular-nums">
              {doneCount}/{routines.length}
            </span>
            {collapsed ? <ChevronDown className="w-3.5 h-3.5 text-[#8C8880]" /> : <ChevronUp className="w-3.5 h-3.5 text-[#8C8880]" />}
          </button>
          {!collapsed && doneCount > 0 && (
            <button
              type="button"
              onClick={() => onResetDate?.(activeDate)}
              title="이 날짜 체크 초기화"
              className="text-[10px] text-[#6B6860] hover:text-[#D94E34] dark:text-[#9C988E] dark:hover:text-[#E65C40] flex items-center gap-0.5 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>초기화</span>
            </button>
          )}
        </div>

        {!collapsed && (
          <div className="mt-2.5 space-y-2">
            <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="매일 해야 할 일 추가..."
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-[#FAF9F6] dark:bg-[#141312] border border-[#E6E4DD] dark:border-[#2E2D2A] text-[#181715] dark:text-[#F3F1EC] placeholder-[#9A968E] focus:outline-none focus:border-[#D94E34]"
              />
              <button
                type="submit"
                className="p-1.5 rounded-lg bg-[#D94E34] hover:bg-[#C23E25] text-white transition-colors cursor-pointer"
                title="추가"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>

            {routines.length === 0 ? (
              <p className="text-[11px] text-[#8C8880] dark:text-[#7D7970] text-center py-1.5">
                매일 반복되는 루틴을 적어두세요
              </p>
            ) : (
              <div className="space-y-1 max-h-36 overflow-y-auto no-scrollbar">
                {routines.map((r) => {
                  const isDone = isRoutineDoneOnDate(r, activeDate)
                  return (
                    <div
                      key={r.id}
                      onClick={() => onToggleRoutine?.(r.id, activeDate)}
                      className={`group flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                        isDone
                          ? 'bg-[#F2F0EB]/60 dark:bg-[#141312]/50 text-[#9A968E] line-through'
                          : 'bg-[#FAF9F6] dark:bg-[#141312]/80 hover:bg-[#F2F0EB] dark:hover:bg-[#22211F] text-[#181715] dark:text-[#F3F1EC]'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1F7A54] dark:text-[#34A877] flex-shrink-0" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-[#A8A49B] group-hover:text-[#D94E34] flex-shrink-0" />
                      )}
                      <span className="flex-1 truncate font-medium">{r.title}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteRoutine?.(r.id)
                        }}
                        className="opacity-0 group-hover:opacity-100 p-0.5 text-[#9A968E] hover:text-[#C93B3B] transition-colors cursor-pointer"
                        title="삭제"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  // 'widget' variant (DesktopWallpaperCalendar 우측 고정 사이드 패널)
  return (
    <div className="w-60 sm:w-64 flex-shrink-0 border-l border-white/10 bg-black/20 flex flex-col h-full">
      <div className="px-3 py-2.5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-white">
          <Repeat className="w-3.5 h-3.5 text-[#F27B63]" />
          <span className="text-xs font-bold tracking-tight drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]">
            매일 할 일
          </span>
          {shortDateLabel && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-white/90 font-medium">
              {isToday ? '오늘' : shortDateLabel}
            </span>
          )}
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#D94E34]/30 text-[#F8A595] font-semibold tabular-nums">
            {doneCount}/{routines.length}
          </span>
        </div>
        {doneCount > 0 && (
          <button
            type="button"
            onClick={() => onResetDate?.(activeDate)}
            title="이 날짜 체크 초기화"
            className="p-1 rounded-md text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Add Input */}
      <form onSubmit={handleSubmit} className="p-2.5 border-b border-white/10 flex items-center gap-1.5">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="매일 할 일 추가..."
          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-white/10 border border-white/15 text-white placeholder-white/45 focus:outline-none focus:border-[#E65C40]/80 focus:bg-white/15 transition-colors"
        />
        <button
          type="submit"
          title="추가"
          className="p-1.5 rounded-lg bg-[#D94E34]/90 hover:bg-[#D94E34] text-white transition-colors cursor-pointer flex-shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* Routines List */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-2 space-y-1">
        {routines.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-3 py-6 text-white/45">
            <Repeat className="w-6 h-6 mb-1.5 opacity-50" />
            <p className="text-[11px] font-medium leading-relaxed">
              매일 해야 하는 루틴을
              <br />
              여기에 적어두세요
            </p>
            <p className="text-[10px] mt-1 text-white/35">자정이 지나면 자동으로 초기화됩니다</p>
          </div>
        ) : (
          routines.map((r) => {
            const isDone = isRoutineDoneOnDate(r, activeDate)
            return (
              <div
                key={r.id}
                onClick={() => onToggleRoutine?.(r.id, activeDate)}
                className={`group flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors border ${
                  isDone
                    ? 'bg-white/5 text-white/45 border-white/5 line-through'
                    : 'bg-white/10 hover:bg-white/18 text-white border-white/10'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-white/45 group-hover:text-[#F27B63] flex-shrink-0" />
                )}
                <span className="flex-1 truncate font-medium drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]">
                  {r.title}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDeleteRoutine?.(r.id)
                  }}
                  title="삭제"
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-white/50 hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
