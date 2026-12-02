import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function CalendarView({
  selectedDate,
  onSelectDate,
  currentYearMonth,
  onChangeYearMonth,
  monthlyScheduleCounts = {},
  startOfWeek = 'sunday',
}) {
  const [year, month] = currentYearMonth.split('-').map(Number)

  const [dragStartX, setDragStartX] = useState(null)
  const [dragStartY, setDragStartY] = useState(null)
  const [dragOffset, setDragOffset] = useState(0)
  const [isSwiping, setIsSwiping] = useState(false)
  const minSwipeThreshold = 80

  const prevMonthNum = month === 1 ? 12 : month - 1
  const nextMonthNum = month === 12 ? 1 : month + 1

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

  const handleTouchStart = (e) => {
    setDragStartX(e.targetTouches[0].clientX)
    setDragStartY(e.targetTouches[0].clientY)
    setDragOffset(0)
    setIsSwiping(true)
  }

  const handleTouchMove = (e) => {
    if (dragStartX === null) return
    const currentX = e.targetTouches[0].clientX
    const currentY = e.targetTouches[0].clientY
    const diffX = currentX - dragStartX
    const diffY = currentY - (dragStartY || currentY)
    if (Math.abs(diffX) > Math.abs(diffY)) {
      setDragOffset(diffX)
    }
  }

  const handleTouchEnd = () => {
    if (Math.abs(dragOffset) >= minSwipeThreshold) {
      if (dragOffset > 0) handlePrevMonth()
      else handleNextMonth()
    }
    setDragStartX(null)
    setDragStartY(null)
    setDragOffset(0)
    setIsSwiping(false)
  }

  const handleMouseDown = (e) => {
    if (e.button !== 0) return
    setDragStartX(e.clientX)
    setDragStartY(e.clientY)
    setDragOffset(0)
    setIsSwiping(true)
  }

  const handleMouseMove = (e) => {
    if (!isSwiping || dragStartX === null) return
    setDragOffset(e.clientX - dragStartX)
  }

  const handleMouseUp = () => {
    if (!isSwiping) return
    if (Math.abs(dragOffset) >= minSwipeThreshold) {
      if (dragOffset > 0) handlePrevMonth()
      else handleNextMonth()
    }
    setDragStartX(null)
    setDragStartY(null)
    setDragOffset(0)
    setIsSwiping(false)
  }

  const handleDateClick = (dateStr) => {
    if (Math.abs(dragOffset) > 8) return
    onSelectDate(dateStr)
  }

  const isMondayStart = startOfWeek === 'monday'
  const rawFirstDay = new Date(year, month - 1, 1).getDay()
  const firstDay = isMondayStart ? (rawFirstDay + 6) % 7 : rawFirstDay
  const totalDays = new Date(year, month, 0).getDate()
  const prevTotal = new Date(year, month - 1, 0).getDate()

  const todayStr = (() => {
    const t = new Date()
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
  })()

  const days = []
  for (let i = firstDay - 1; i >= 0; i--) {
    days.push({ day: prevTotal - i, dateStr: null, current: false })
  }
  for (let d = 1; d <= totalDays; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    days.push({ day: d, dateStr, current: true })
  }
  const remaining = (7 - (days.length % 7)) % 7
  for (let i = 1; i <= remaining; i++) {
    days.push({ day: i, dateStr: null, current: false })
  }

  const weekdays = isMondayStart
    ? ['월', '화', '수', '목', '금', '토', '일']
    : ['일', '월', '화', '수', '목', '금', '토']

  return (
    <div className="bg-white dark:bg-[#1A1918] rounded-xl p-4 border border-[#E6E4DD] dark:border-[#2A2926] shadow-[0_1px_2px_rgba(24,23,21,0.04)] mb-4 lg:mb-0">
      {/* Month Header */}
      <div className="flex items-center justify-between mb-3.5">
        <h2 className="text-[15px] font-bold text-[#181715] dark:text-[#F3F1EC] tracking-tight tabular-nums">
          {year}년 {month}월
        </h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleGoToday}
            className="px-2.5 py-1 text-[11px] font-semibold text-[#57544D] dark:text-[#B5B1A8] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#F2F0EB] dark:hover:bg-[#242320] border border-[#E6E4DD] dark:border-[#2A2926] rounded-md transition-colors cursor-pointer"
          >
            오늘
          </button>
          <div className="flex border border-[#E6E4DD] dark:border-[#2A2926] rounded-md overflow-hidden">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1 hover:bg-[#F2F0EB] dark:hover:bg-[#242320] text-[#57544D] dark:text-[#B5B1A8] transition-colors cursor-pointer"
              title="이전 달"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1 hover:bg-[#F2F0EB] dark:hover:bg-[#242320] text-[#57544D] dark:text-[#B5B1A8] border-l border-[#E6E4DD] dark:border-[#2A2926] transition-colors cursor-pointer"
              title="다음 달"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Swipeable Calendar Body */}
      <div
        className="relative overflow-hidden select-none cursor-grab active:cursor-grabbing touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {isSwiping && Math.abs(dragOffset) >= 35 && (
          <div
            className={`absolute inset-x-0 top-0 bottom-0 z-20 pointer-events-none flex items-center ${
              dragOffset > 0 ? 'justify-start pl-2' : 'justify-end pr-2'
            }`}
          >
            <div
              className={`font-semibold text-xs px-2.5 py-1 rounded-full shadow-md flex items-center gap-1 transition-all duration-150 ${
                Math.abs(dragOffset) >= minSwipeThreshold
                  ? 'bg-[#D94E34] text-white'
                  : 'bg-[#181715]/80 text-white'
              }`}
            >
              {dragOffset > 0 ? (
                <>
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{prevMonthNum}월</span>
                </>
              ) : (
                <>
                  <span>{nextMonthNum}월</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </>
              )}
            </div>
          </div>
        )}

        <div
          style={{
            transform: `translateX(${dragOffset * 0.35}px)`,
            transition: isSwiping ? 'none' : 'transform 200ms ease-out',
          }}
        >
          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {weekdays.map((wd, i) => {
              const isSunday = isMondayStart ? i === 6 : i === 0
              const isSaturday = isMondayStart ? i === 5 : i === 6
              return (
                <div
                  key={wd}
                  className={`text-[11px] font-medium py-1 ${
                    isSunday
                      ? 'text-[#C93B3B] dark:text-[#E86363]'
                      : isSaturday
                      ? 'text-[#3B6EC9] dark:text-[#6B9BF2]'
                      : 'text-[#8C8880] dark:text-[#7D7970]'
                  }`}
                >
                  {wd}
                </div>
              )
            })}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {days.map((item, idx) => {
              if (!item.current) {
                return (
                  <div
                    key={idx}
                    className="h-10 sm:h-11 flex items-center justify-center text-[11px] text-[#D0CDC5] dark:text-[#3A3834] select-none tabular-nums"
                  >
                    {item.day}
                  </div>
                )
              }

              const isSelected = item.dateStr === selectedDate
              const isToday = item.dateStr === todayStr
              const dayOfWeek = item.dateStr ? new Date(`${item.dateStr}T00:00:00`).getDay() : null
              const isSunday = dayOfWeek === 0
              const isSaturday = dayOfWeek === 6
              const stats = monthlyScheduleCounts[item.dateStr]
              const count = stats?.total || 0
              const comp = stats?.completed || 0

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleDateClick(item.dateStr)}
                  className={`h-10 sm:h-11 flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors cursor-pointer tabular-nums relative ${
                    isSelected
                      ? 'bg-[#181715] dark:bg-[#F3F1EC] text-white dark:text-[#181715] font-semibold'
                      : isToday
                      ? 'bg-[#FDF1EE] dark:bg-[#D94E34]/15 text-[#B93820] dark:text-[#F27B63] font-semibold ring-1 ring-[#D94E34]/40'
                      : 'hover:bg-[#F2F0EB] dark:hover:bg-[#242320] text-[#181715] dark:text-[#E5E2DC]'
                  }`}
                >
                  <span
                    className={`text-xs leading-none ${
                      isSelected
                        ? ''
                        : isToday
                        ? 'text-[#B93820] dark:text-[#F27B63]'
                        : isSunday
                        ? 'text-[#C93B3B] dark:text-[#E86363]'
                        : isSaturday
                        ? 'text-[#3B6EC9] dark:text-[#6B9BF2]'
                        : ''
                    }`}
                  >
                    {item.day}
                  </span>

                  <div className="h-3 flex items-center justify-center">
                    {count > 0 && (
                      <span
                        className={`text-[9px] leading-none font-medium px-1 py-0.2 rounded ${
                          isSelected
                            ? 'text-white/80 dark:text-[#181715]/80'
                            : comp === count
                            ? 'text-[#1F7A54] dark:text-[#4BB88A]'
                            : 'text-[#8C8880] dark:text-[#9C988E]'
                        }`}
                      >
                        {comp}/{count}
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
