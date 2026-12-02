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
      <div className="bg-white dark:bg-[#14171F] rounded-2xl border border-neutral-200/85 dark:border-white/[0.08] p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="flex items-center gap-1.5 text-xs font-bold text-neutral-900 dark:text-white cursor-pointer"
          >
            <Repeat className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>매일 할 일</span>
            {shortDateLabel && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 font-semibold">
                {isToday ? '오늘' : shortDateLabel}
              </span>
            )}
            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold tabular-nums">
              {doneCount}/{routines.length}
            </span>
            {collapsed ? <ChevronDown className="w-3.5 h-3.5 text-neutral-400" /> : <ChevronUp className="w-3.5 h-3.5 text-neutral-400" />}
          </button>
          {!collapsed && doneCount > 0 && (
            <button
              type="button"
              onClick={() => onResetDate?.(activeDate)}
              title="이 날짜 체크 초기화"
              className="text-[10px] text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white flex items-center gap-0.5 cursor-pointer"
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
                name="daily-routine-input"
                aria-label="매일 해야 할 일 추가"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="매일 해야 할 일 추가..."
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50/70 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/[0.1] text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="submit"
                aria-label="매일 할 일 추가"
                className="p-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 transition cursor-pointer"
                title="추가"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>

            {routines.length === 0 ? (
              <p className="text-[11px] text-neutral-400 dark:text-neutral-500 text-center py-1.5">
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
                      className={`group flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition ${
                        isDone
                          ? 'bg-neutral-100/70 dark:bg-white/[0.03] text-neutral-400 line-through'
                          : 'bg-neutral-50/70 dark:bg-white/[0.04] hover:bg-neutral-100 dark:hover:bg-white/[0.08] text-neutral-800 dark:text-neutral-200'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-neutral-400 group-hover:text-blue-500 flex-shrink-0" />
                      )}
                      <span className="flex-1 truncate font-medium">{r.title}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteRoutine?.(r.id)
                        }}
                        aria-label="루틴 삭제"
                        className="opacity-0 group-hover:opacity-100 p-0.5 text-neutral-400 hover:text-rose-500 transition cursor-pointer"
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
    <div className="w-60 sm:w-64 flex-shrink-0 border-l border-white/10 bg-slate-950/20 flex flex-col h-full">
      <div className="px-3 py-2.5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-white">
          <Repeat className="w-3.5 h-3.5 text-indigo-300" />
          <span className="text-xs font-bold tracking-tight drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]">
            매일 할 일
          </span>
          {shortDateLabel && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/15 text-white/90 font-semibold">
              {isToday ? '오늘' : shortDateLabel}
            </span>
          )}
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 font-semibold">
            {doneCount}/{routines.length}
          </span>
        </div>
        {doneCount > 0 && (
          <button
            type="button"
            onClick={() => onResetDate?.(activeDate)}
            title="이 날짜 체크 초기화"
            className="p-1 rounded-md text-white/60 hover:text-white hover:bg-white/10 transition cursor-pointer"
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
          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-white/10 border border-white/15 text-white placeholder-white/45 focus:outline-none focus:border-indigo-400/70 focus:bg-white/15 transition"
        />
        <button
          type="submit"
          title="추가"
          className="p-1.5 rounded-lg bg-indigo-500/80 hover:bg-indigo-500 text-white border border-indigo-400/30 transition cursor-pointer flex-shrink-0"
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
                className={`group flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition border ${
                  isDone
                    ? 'bg-white/5 text-white/45 border-white/5 line-through'
                    : 'bg-white/10 hover:bg-white/18 text-white border-white/10'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-white/45 group-hover:text-indigo-300 flex-shrink-0" />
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
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-white/50 hover:text-rose-400 transition cursor-pointer"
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
