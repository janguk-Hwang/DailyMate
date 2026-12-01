import { useState, useMemo, useRef, useEffect } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  CalendarRange,
  Lock,
  Trash2,
  Copy,
  ClipboardPaste,
  Edit3,
  CheckCircle2,
  Circle,
  Repeat
} from 'lucide-react'
import DailyRoutinesPanel, { isRoutineDoneOnDate } from './DailyRoutinesPanel'

export default function DesktopWallpaperCalendar({
  currentYearMonth,
  onChangeYearMonth,
  selectedDate,
  onSelectDate,
  allMonthTodos = [],
  onToggleTodo,
  onAddTodo,
  onDeleteTodo,
  onMoveTodo,
  onOpenDetail,
  onOpenMultiModal,
  user,
  onOpenAuth,
  startOfWeek = 'sunday',
  dailyRoutines = [],
  onAddRoutine,
  onToggleRoutine,
  onDeleteRoutine,
  onResetRoutinesToday,
}) {
  const [year, month] = currentYearMonth.split('-').map(Number)
  const [quickInputDate, setQuickInputDate] = useState(null)
  const [quickInputText, setQuickInputText] = useState('')

  // Req 3: Single-click vs Double-click debounce timer
  const clickTimerRef = useRef(null)
  useEffect(() => {
    return () => {
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current)
    }
  }, [])

  // Req 9: Month Picker Popover
  const [showMonthPicker, setShowMonthPicker] = useState(false)
  const [pickerYear, setPickerYear] = useState(year)
  const monthPickerRef = useRef(null)

  useEffect(() => {
    setPickerYear(year)
  }, [year])

  useEffect(() => {
    if (!showMonthPicker) return
    const handleOutside = (e) => {
      if (monthPickerRef.current && !monthPickerRef.current.contains(e.target)) {
        setShowMonthPicker(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [showMonthPicker])

  // Req 1: Drag and Drop states
  const [draggedTodoId, setDraggedTodoId] = useState(null)
  const [dragOverDate, setDragOverDate] = useState(null)

  // Req 2: Right-click Context Menu & Copied Todo
  const [contextMenu, setContextMenu] = useState(null) // { x, y, type: 'todo'|'cell', todo?, date }
  const [copiedTodo, setCopiedTodo] = useState(null)
  const [toastMsg, setToastMsg] = useState('')
  const toastTimerRef = useRef(null)
  const contextMenuRef = useRef(null)

  const showToast = (msg) => {
    setToastMsg(msg)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2200)
  }

  useEffect(() => {
    if (!contextMenu) return
    const handleClose = (e) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target)) {
        setContextMenu(null)
      }
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') setContextMenu(null)
    }
    document.addEventListener('mousedown', handleClose)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleClose)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [contextMenu])

  // Req 4: Daily Routines drawer toggle (persisted)
  const [showRoutines, setShowRoutines] = useState(() => {
    try {
      const saved = localStorage.getItem('dailymate_widget_show_routines')
      return saved === null ? true : saved === 'true'
    } catch {
      return true
    }
  })

  const toggleShowRoutines = () => {
    setShowRoutines((prev) => {
      const next = !prev
      try {
        localStorage.setItem('dailymate_widget_show_routines', String(next))
      } catch {}
      return next
    })
  }

  // 이전 달 / 다음 달 / 오늘 이동
  const handlePrevMonth = () => {
    let y = year, m = month - 1
    if (m < 1) { m = 12; y -= 1 }
    onChangeYearMonth(`${y}-${String(m).padStart(2, '0')}`)
  }

  const handleNextMonth = () => {
    let y = year, m = month + 1
    if (m > 12) { m = 1; y += 1 }
    onChangeYearMonth(`${y}-${String(m).padStart(2, '0')}`)
  }

  const handleGoToday = () => {
    const now = new Date()
    const dStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    onChangeYearMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
    onSelectDate(dStr)
  }

  // 달력 그리드 계산
  const { weekdays, days } = useMemo(() => {
    const isMondayStart = startOfWeek === 'monday'
    const weekdaysBase = ['일', '월', '화', '수', '목', '금', '토']
    const weekdaysList = isMondayStart
      ? ['월', '화', '수', '목', '금', '토', '일']
      : weekdaysBase

    const firstDayDate = new Date(year, month - 1, 1)
    const firstDayIndex = firstDayDate.getDay()
    const lastDayOfMonth = new Date(year, month, 0).getDate()
    const prevMonthLastDay = new Date(year, month - 1, 0).getDate()

    let emptyPrefix = isMondayStart ? (firstDayIndex === 0 ? 6 : firstDayIndex - 1) : firstDayIndex

    const dayCells = []

    for (let i = emptyPrefix - 1; i >= 0; i--) {
      const dNum = prevMonthLastDay - i
      let pm = month - 1, py = year
      if (pm < 1) { pm = 12; py -= 1 }
      const fullDate = `${py}-${String(pm).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`
      dayCells.push({ dayNumber: dNum, fullDate, isCurrentMonth: false })
    }

    for (let d = 1; d <= lastDayOfMonth; d++) {
      const fullDate = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      dayCells.push({ dayNumber: d, fullDate, isCurrentMonth: true })
    }

    const totalSlots = Math.ceil(dayCells.length / 7) * 7
    const remaining = totalSlots - dayCells.length
    for (let d = 1; d <= remaining; d++) {
      let nm = month + 1, ny = year
      if (nm > 12) { nm = 1; ny += 1 }
      const fullDate = `${ny}-${String(nm).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      dayCells.push({ dayNumber: d, fullDate, isCurrentMonth: false })
    }

    return { weekdays: weekdaysList, days: dayCells }
  }, [year, month, startOfWeek])

  // 날짜별 일정 매핑
  const todosByDate = useMemo(() => {
    const map = {}
    allMonthTodos.forEach((item) => {
      const d = item.date
      if (!map[d]) map[d] = []
      map[d].push(item)
    })
    return map
  }, [allMonthTodos])

  const getLocalTodayStr = () => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  }

  const [todayStr, setTodayStr] = useState(getLocalTodayStr)

  useEffect(() => {
    const syncToday = () => {
      const next = getLocalTodayStr()
      setTodayStr((prev) => (prev === next ? prev : next))
    }
    const timer = setInterval(syncToday, 60000)
    window.addEventListener('focus', syncToday)
    document.addEventListener('visibilitychange', syncToday)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', syncToday)
      document.removeEventListener('visibilitychange', syncToday)
    }
  }, [])

  const currentYearNum = Number(todayStr.slice(0, 4))
  const currentMonthNum = Number(todayStr.slice(5, 7))
  const activeRoutineDate = selectedDate || todayStr

  const routinesDoneCount = useMemo(
    () => dailyRoutines.filter((r) => isRoutineDoneOnDate(r, activeRoutineDate)).length,
    [dailyRoutines, activeRoutineDate]
  )

  // 인라인 빠른 일정 추가
  const handleQuickAdd = (dateStr) => {
    if (!quickInputText.trim()) {
      setQuickInputDate(null)
      return
    }
    onAddTodo?.({
      title: quickInputText.trim(),
      date: dateStr,
      priority: 'medium'
    })
    setQuickInputText('')
    setQuickInputDate(null)
  }

  // Context menu open helper (clamped to viewport)
  const openContextMenu = (e, payload) => {
    e.preventDefault()
    e.stopPropagation()
    const menuWidth = 190
    const menuHeight = payload.type === 'todo' ? 140 : 140
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 12)
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 12)
    setContextMenu({ x: Math.max(8, x), y: Math.max(8, y), ...payload })
  }

  const handleCopyTodo = (todo) => {
    setCopiedTodo({
      title: todo.title || todo.text,
      priority: todo.priority || 'medium',
      description: todo.description || '',
    })
    setContextMenu(null)
    showToast(`'${todo.title || todo.text}' 복사됨 — 날짜를 우클릭해 붙여넣으세요`)
  }

  const handlePasteTodo = (dateStr) => {
    if (!copiedTodo) return
    if (!user) {
      setContextMenu(null)
      onOpenAuth?.()
      return
    }
    onAddTodo?.({
      title: copiedTodo.title,
      date: dateStr,
      priority: copiedTodo.priority || 'medium',
    })
    setContextMenu(null)
    showToast(`${dateStr}에 일정을 붙여넣었습니다`)
  }

  return (
    <div className="w-full h-full flex flex-col select-none no-scrollbar bg-transparent relative">
      {/* 1. Header Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 text-white relative z-30">
        <div className="flex items-center gap-2">
          {/* Req 8 & 9: Fixed-width clickable Year/Month button + Month Picker Popover */}
          <div className="relative" ref={monthPickerRef}>
            <button
              type="button"
              onClick={() => setShowMonthPicker((prev) => !prev)}
              title="클릭하여 연도/월 선택"
              className="w-[164px] flex-shrink-0 whitespace-nowrap px-2 py-1 rounded-lg hover:bg-white/10 transition flex items-center justify-center gap-1 cursor-pointer"
            >
              <span className="text-base sm:text-lg font-black text-white tracking-tight tabular-nums whitespace-nowrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]">
                {year}년 {String(month).padStart(2, '0')}월
              </span>
              <ChevronDown className={`w-3.5 h-3.5 flex-shrink-0 text-white/70 transition-transform ${showMonthPicker ? 'rotate-180' : ''}`} />
            </button>

            {showMonthPicker && (
              <div className="absolute left-0 top-full mt-1.5 w-60 p-3 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-white/15 shadow-2xl z-50">
                <div className="flex items-center justify-between mb-2.5">
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y - 1)}
                    className="p-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-sm font-bold text-white tabular-nums">{pickerYear}년</span>
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y + 1)}
                    className="p-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                    const isSelectedMonth = pickerYear === year && m === month
                    const isRealCurrentMonth = pickerYear === currentYearNum && m === currentMonthNum
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          onChangeYearMonth(`${pickerYear}-${String(m).padStart(2, '0')}`)
                          setShowMonthPicker(false)
                        }}
                        className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          isSelectedMonth
                            ? 'bg-indigo-500 text-white shadow-sm'
                            : isRealCurrentMonth
                            ? 'bg-white/15 text-indigo-300 border border-indigo-400/40'
                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {m}월
                      </button>
                    )
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    handleGoToday()
                    setShowMonthPicker(false)
                  }}
                  className="mt-2.5 w-full py-1.5 rounded-lg text-[11px] font-bold bg-white/10 hover:bg-white/20 text-white/90 transition cursor-pointer"
                >
                  이번 달로 이동
                </button>
              </div>
            )}
          </div>

          {/* Req 8: Fixed-position Prev / Next Month Buttons */}
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={handlePrevMonth}
              title="이전 달"
              className="p-1.5 rounded-lg text-white/80 hover:text-white bg-white/10 hover:bg-white/20 border border-white/10 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              title="다음 달"
              className="p-1.5 rounded-lg text-white/80 hover:text-white bg-white/10 hover:bg-white/20 border border-white/10 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleGoToday}
            className="px-2.5 py-1 text-xs font-bold rounded-lg text-white bg-indigo-500/80 hover:bg-indigo-500 border border-indigo-400/30 transition cursor-pointer shadow-xs"
          >
            오늘
          </button>

          {/* Req 6: 기간/반복 일정 추가 버튼 */}
          <button
            type="button"
            onClick={() => (user ? onOpenMultiModal?.(selectedDate) : onOpenAuth?.())}
            title="연속 기간 / 요일 반복 / 여러 날짜 일정 등록"
            className="px-2.5 py-1 text-xs font-semibold rounded-lg text-white/90 bg-white/10 hover:bg-white/20 border border-white/15 transition cursor-pointer flex items-center gap-1"
          >
            <CalendarRange className="w-3.5 h-3.5 text-indigo-300" />
            <span>기간/반복</span>
          </button>
        </div>

        {/* Right Info & Actions */}
        <div className="flex items-center gap-2">
          {/* Req 4: 매일 할 일 패널 토글 */}
          <button
            type="button"
            onClick={toggleShowRoutines}
            title="매일 할 일 패널 열기/닫기"
            className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition cursor-pointer flex items-center gap-1.5 ${
              showRoutines
                ? 'bg-indigo-500/30 text-white border-indigo-400/40'
                : 'bg-white/10 text-white/80 hover:text-white hover:bg-white/15 border-white/15'
            }`}
          >
            <Repeat className="w-3.5 h-3.5 text-indigo-300" />
            <span>매일 할 일</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/15 text-white font-bold">
              {routinesDoneCount}/{dailyRoutines.length}
            </span>
          </button>

          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-1 px-3 py-1 text-xs font-semibold bg-indigo-600/90 text-white rounded-lg hover:bg-indigo-600 transition cursor-pointer shadow-xs border border-indigo-400/30"
            >
              <Lock className="w-3 h-3" />
              <span>로그인하여 동기화</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area: Calendar Grid + Optional Daily Routines Sidebar */}
      <div className="flex-1 flex overflow-hidden no-scrollbar">
        {/* Left: Calendar */}
        <div className="flex-1 flex flex-col overflow-hidden no-scrollbar">
          {/* 2. Weekday Header Grid */}
          <div className="grid grid-cols-7 border-b border-white/10 text-center text-xs font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
            {weekdays.map((wd, idx) => {
              const isSun = startOfWeek === 'monday' ? idx === 6 : idx === 0
              const isSat = startOfWeek === 'monday' ? idx === 5 : idx === 6
              return (
                <div
                  key={wd}
                  className={`py-1.5 border-r border-white/10 last:border-r-0 ${
                    isSun
                      ? 'text-rose-400 font-extrabold'
                      : isSat
                      ? 'text-sky-400 font-extrabold'
                      : 'text-white/90'
                  }`}
                >
                  {wd}
                </div>
              )
            })}
          </div>

          {/* 3. Wallpaper Calendar Day Grid */}
          <div className="flex-1 grid grid-cols-7 auto-rows-fr overflow-hidden no-scrollbar">
            {days.map((cell, idx) => {
              const cellTodos = todosByDate[cell.fullDate] || []
              const isToday = cell.fullDate === todayStr
              const isSelected = cell.fullDate === selectedDate
              const isDragTarget = dragOverDate === cell.fullDate
              const isSunCol = startOfWeek === 'monday' ? idx % 7 === 6 : idx % 7 === 0
              const isSatCol = startOfWeek === 'monday' ? idx % 7 === 5 : idx % 7 === 6

              return (
                <div
                  key={cell.fullDate}
                  onClick={() => onSelectDate(cell.fullDate)}
                  onDoubleClick={() => {
                    if (user) {
                      setQuickInputDate(cell.fullDate)
                    } else {
                      onOpenAuth?.()
                    }
                  }}
                  onContextMenu={(e) => openContextMenu(e, { type: 'cell', date: cell.fullDate })}
                  onDragOver={(e) => {
                    if (!draggedTodoId) return
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    if (dragOverDate !== cell.fullDate) setDragOverDate(cell.fullDate)
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setDragOverDate((prev) => (prev === cell.fullDate ? null : prev))
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    const droppedId = Number(e.dataTransfer.getData('text/plain')) || draggedTodoId
                    setDragOverDate(null)
                    setDraggedTodoId(null)
                    if (droppedId) {
                      onMoveTodo?.(droppedId, cell.fullDate)
                    }
                  }}
                  className={`min-h-[82px] p-1.5 border-b border-r border-white/10 last:border-r-0 flex flex-col justify-start transition-colors relative group ${
                    cell.isCurrentMonth
                      ? 'hover:bg-white/10'
                      : 'bg-black/15 opacity-45'
                  } ${isSelected ? 'ring-1 ring-inset ring-indigo-400/80 bg-white/10' : ''} ${
                    isDragTarget ? 'ring-2 ring-inset ring-emerald-400 bg-emerald-500/20' : ''
                  }`}
                >
                  {/* Day Header */}
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] ${
                        isToday
                          ? 'bg-indigo-500 text-white shadow-sm font-black'
                          : isSunCol
                          ? 'text-rose-400 font-extrabold'
                          : isSatCol
                          ? 'text-sky-400 font-extrabold'
                          : cell.isCurrentMonth
                          ? 'text-white'
                          : 'text-white/40'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {user && cell.isCurrentMonth && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setQuickInputDate(cell.fullDate)
                        }}
                        title="이 날짜에 새 일정 추가"
                        className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-white/80 hover:text-white bg-white/15 hover:bg-white/30 border border-white/20 transition-opacity cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* Quick Input Bar */}
                  {quickInputDate === cell.fullDate && (
                    <div
                      className="mb-1.5 z-20"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        autoFocus
                        placeholder="새 일정 입력 후 엔터"
                        value={quickInputText}
                        onChange={(e) => setQuickInputText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            e.currentTarget.blur()
                          }
                          if (e.key === 'Escape') {
                            setQuickInputText('')
                            setQuickInputDate(null)
                          }
                        }}
                        onBlur={() => handleQuickAdd(cell.fullDate)}
                        className="w-full px-1.5 py-1 text-[11px] bg-slate-900/95 text-white border border-indigo-400 rounded-md shadow-lg focus:outline-none font-medium placeholder-white/50"
                      />
                    </div>
                  )}

                  {/* Day Todos List */}
                  <div className="flex-1 space-y-1 overflow-y-auto no-scrollbar max-h-[120px]">
                    {cellTodos.map((todo) => {
                      const isCompleted = todo.completed
                      const isDragging = draggedTodoId === todo.id

                      return (
                        <div
                          key={todo.id}
                          draggable={Boolean(user)}
                          onDragStart={(e) => {
                            e.stopPropagation()
                            setDraggedTodoId(todo.id)
                            e.dataTransfer.setData('text/plain', String(todo.id))
                            e.dataTransfer.effectAllowed = 'move'
                          }}
                          onDragEnd={() => {
                            setDraggedTodoId(null)
                            setDragOverDate(null)
                          }}
                          onClick={(e) => {
                            e.stopPropagation()
                            if (clickTimerRef.current) clearTimeout(clickTimerRef.current)
                            clickTimerRef.current = setTimeout(() => {
                              clickTimerRef.current = null
                              onToggleTodo?.(todo.id)
                            }, 220)
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation()
                            if (clickTimerRef.current) {
                              clearTimeout(clickTimerRef.current)
                              clickTimerRef.current = null
                            }
                            onOpenDetail?.(todo)
                          }}
                          onContextMenu={(e) => openContextMenu(e, { type: 'todo', todo, date: cell.fullDate })}
                          title={`${todo.title || todo.text} (드래그: 이동 · 더블클릭: 상세 · 우클릭: 복사/삭제)`}
                          className={`group/todo flex items-center gap-1.5 px-1.5 py-0.5 rounded-md text-[11px] leading-tight cursor-pointer transition-all select-none border ${
                            isDragging ? 'opacity-40 scale-95' : ''
                          } ${
                            isCompleted
                              ? 'bg-white/5 text-white/45 border-white/5 line-through'
                              : 'bg-white/12 hover:bg-white/22 text-white border-white/15 shadow-2xs'
                          }`}
                        >
                          {!isCompleted && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                                todo.priority === 'high'
                                  ? 'bg-rose-400'
                                  : todo.priority === 'low'
                                  ? 'bg-emerald-400'
                                  : 'bg-amber-400'
                              }`}
                            />
                          )}

                          {isCompleted ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-400/70 flex-shrink-0" />
                          ) : (
                            <Circle className="w-2.5 h-2.5 text-white/45 group-hover/todo:text-indigo-300 flex-shrink-0" />
                          )}

                          <span className="truncate flex-1 font-medium drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
                            {todo.title || todo.text}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right: Daily Routines Panel */}
        {showRoutines && (
          <DailyRoutinesPanel
            routines={dailyRoutines}
            targetDate={activeRoutineDate}
            todayStr={todayStr}
            onAddRoutine={onAddRoutine}
            onToggleRoutine={onToggleRoutine}
            onDeleteRoutine={onDeleteRoutine}
            onResetDate={onResetRoutinesToday}
            variant="widget"
          />
        )}
      </div>

      {/* Right-click Context Menu */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
          className="fixed z-50 w-48 py-1.5 rounded-xl bg-slate-900/95 backdrop-blur-xl border border-white/15 shadow-2xl text-xs text-white animate-in fade-in zoom-in-95 duration-100"
        >
          {contextMenu.type === 'todo' && contextMenu.todo ? (
            <>
              <button
                type="button"
                onClick={() => {
                  const t = contextMenu.todo
                  setContextMenu(null)
                  onOpenDetail?.(t)
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-indigo-300" />
                <span>상세 보기 / 수정</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyTodo(contextMenu.todo)}
                className="w-full px-3 py-1.5 text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-sky-300" />
                <span>일정 복사</span>
              </button>
              <div className="my-1 border-t border-white/10" />
              <button
                type="button"
                onClick={() => {
                  const id = contextMenu.todo.id
                  setContextMenu(null)
                  onDeleteTodo?.(id)
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-rose-500/20 text-rose-300 flex items-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>일정 삭제</span>
              </button>
            </>
          ) : (
            <>
              {copiedTodo && (
                <button
                  type="button"
                  onClick={() => handlePasteTodo(contextMenu.date)}
                  className="w-full px-3 py-1.5 text-left hover:bg-indigo-500/25 text-indigo-200 flex items-center gap-2 cursor-pointer font-semibold"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-indigo-300 flex-shrink-0" />
                  <span className="truncate">붙여넣기 ({copiedTodo.title})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const d = contextMenu.date
                  setContextMenu(null)
                  if (user) {
                    setQuickInputDate(d)
                  } else {
                    onOpenAuth?.()
                  }
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-300" />
                <span>새 일정 추가</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = contextMenu.date
                  setContextMenu(null)
                  if (user) {
                    onOpenMultiModal?.(d)
                  } else {
                    onOpenAuth?.()
                  }
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <CalendarRange className="w-3.5 h-3.5 text-indigo-300" />
                <span>기간/반복 일정 추가</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Copy / Paste Toast */}
      {toastMsg && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-slate-900/90 border border-white/20 text-white text-xs font-medium shadow-xl backdrop-blur-md pointer-events-none">
          {toastMsg}
        </div>
      )}
    </div>
  )
}
