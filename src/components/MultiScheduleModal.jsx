import { useState, useMemo, useEffect, useRef } from 'react'
import {
  X,
  Calendar,
  CalendarRange,
  Repeat,
  Check,
  Plus,
  Trash2,
  AlertCircle,
  Loader2,
  CalendarDays,
} from 'lucide-react'

// Helper to format Date to YYYY-MM-DD in local time
const formatDateStr = (d) => {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const parseDateStr = (str) => {
  const [y, m, d] = str.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const DAYS_OF_WEEK = [
  { label: '일', value: 0 },
  { label: '월', value: 1 },
  { label: '화', value: 2 },
  { label: '수', value: 3 },
  { label: '목', value: 4 },
  { label: '금', value: 5 },
  { label: '토', value: 6 },
]

export default function MultiScheduleModal({
  isOpen,
  onClose,
  initialDate,
  onSubmitBatch,
}) {
  const [tab, setTab] = useState('range') // 'range' | 'weekly' | 'custom'
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState('medium')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  // 1. Range Mode states
  const [startDate, setStartDate] = useState(initialDate || formatDateStr(new Date()))
  const [endDate, setEndDate] = useState(() => {
    const d = initialDate ? parseDateStr(initialDate) : new Date()
    d.setDate(d.getDate() + 3)
    return formatDateStr(d)
  })

  // 2. Weekly Repeat Mode states
  const [weeklyStart, setWeeklyStart] = useState(initialDate || formatDateStr(new Date()))
  const [weeklyEnd, setWeeklyEnd] = useState(() => {
    const d = initialDate ? parseDateStr(initialDate) : new Date()
    d.setMonth(d.getMonth() + 1)
    return formatDateStr(d)
  })
  const [selectedDays, setSelectedDays] = useState([])

  // 3. Custom Multiple Dates Mode states
  const [customDates, setCustomDates] = useState([])
  const [pickDateInput, setPickDateInput] = useState(initialDate || formatDateStr(new Date()))

  useEffect(() => {
    if (isOpen) {
      setErrorMsg('')
      setSelectedDays([])
      if (initialDate) {
        setStartDate(initialDate)
        setWeeklyStart(initialDate)
        setPickDateInput(initialDate)
        if (!customDates.includes(initialDate)) {
          setCustomDates([initialDate])
        }
      }
    }
  }, [isOpen, initialDate])

  // Calculate target dates according to active tab
  const computedDates = useMemo(() => {
    if (tab === 'range') {
      if (!startDate || !endDate) return []
      const start = parseDateStr(startDate)
      const end = parseDateStr(endDate)
      if (start > end) return []

      const dates = []
      const curr = new Date(start)
      // Safety limit max 90 days to prevent browser hanging
      let count = 0
      while (curr <= end && count < 90) {
        dates.push(formatDateStr(curr))
        curr.setDate(curr.getDate() + 1)
        count++
      }
      return dates
    }

    if (tab === 'weekly') {
      if (!weeklyStart || !weeklyEnd || selectedDays.length === 0) return []
      const start = parseDateStr(weeklyStart)
      const end = parseDateStr(weeklyEnd)
      if (start > end) return []

      const dates = []
      const curr = new Date(start)
      let count = 0
      while (curr <= end && count < 180) {
        if (selectedDays.includes(curr.getDay())) {
          dates.push(formatDateStr(curr))
        }
        curr.setDate(curr.getDate() + 1)
        count++
      }
      return dates
    }

    if (tab === 'custom') {
      return [...customDates].sort()
    }

    return []
  }, [tab, startDate, endDate, weeklyStart, weeklyEnd, selectedDays, customDates])

  // Handle Day toggle for weekly repeat
  const toggleDay = (dayVal) => {
    setSelectedDays((prev) =>
      prev.includes(dayVal) ? prev.filter((d) => d !== dayVal) : [...prev, dayVal]
    )
  }

  // Handle adding a custom date
  const handleAddCustomDate = () => {
    if (!pickDateInput) return
    if (!customDates.includes(pickDateInput)) {
      setCustomDates((prev) => [...prev, pickDateInput].sort())
    }
  }

  const handleRemoveCustomDate = (dateToRemove) => {
    setCustomDates((prev) => prev.filter((d) => d !== dateToRemove))
  }

  const titleItems = useMemo(() => {
    return title
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
  }, [title])

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')

    if (titleItems.length === 0) {
      setErrorMsg('일정 제목을 입력해주세요.')
      return
    }

    if (computedDates.length === 0) {
      if (tab === 'range') setErrorMsg('시작일과 종료일을 올바르게 설정해주세요.')
      else if (tab === 'weekly') setErrorMsg('반복할 요일을 하나 이상 선택해주세요.')
      else setErrorMsg('등록할 날짜를 하나 이상 추가해주세요.')
      return
    }

    try {
      setLoading(true)
      await onSubmitBatch({
        title: title.trim(),
        titles: titleItems,
        dates: computedDates,
        priority,
      })
      setTitle('')
      onClose()
    } catch (err) {
      setErrorMsg(err.message || '일괄 일정 등록에 실패했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const backdropMouseDownRef = useRef(false)
  const backdropMouseUpRef = useRef(false)

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (!isOpen) return
    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = originalOverflow
    }
  }, [isOpen])

  const handleBackdropMouseDown = (e) => {
    backdropMouseDownRef.current = e.target === e.currentTarget
  }

  const handleBackdropMouseUp = (e) => {
    backdropMouseUpRef.current = e.target === e.currentTarget
  }

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && backdropMouseDownRef.current && backdropMouseUpRef.current) {
      onClose()
    }
    backdropMouseDownRef.current = false
    backdropMouseUpRef.current = false
  }

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs"
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
      onClick={handleBackdropClick}
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-[#1A1918] rounded-xl shadow-2xl border border-[#E6E4DD] dark:border-[#2A2926] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 pt-4 pb-3.5 border-b border-[#E6E4DD] dark:border-[#2A2926]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#D94E34] dark:text-[#E65C40]" />
                <h2 className="text-sm sm:text-base font-bold text-[#181715] dark:text-[#F3F1EC] tracking-tight">
                  다중 · 반복 일정 등록
                </h2>
              </div>
              <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E] mt-1">
                기간, 요일 반복, 또는 여러 날짜를 선택해 한 번에 등록합니다.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#8C8880] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#F2F0EB] dark:hover:bg-[#242320] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mode Switch Tabs */}
          <div className="flex mt-3.5 p-0.5 bg-[#EAE7E0]/80 dark:bg-[#141312] rounded-lg gap-0.5">
            <button
              type="button"
              onClick={() => {
                setTab('range')
                setErrorMsg('')
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${tab === 'range'
                ? 'bg-white dark:bg-[#262523] text-[#181715] dark:text-[#F3F1EC] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'text-[#6B6860] dark:text-[#9C988E] hover:text-[#181715] dark:hover:text-[#F3F1EC]'
                }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>연속 기간</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('weekly')
                setErrorMsg('')
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${tab === 'weekly'
                ? 'bg-white dark:bg-[#262523] text-[#181715] dark:text-[#F3F1EC] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'text-[#6B6860] dark:text-[#9C988E] hover:text-[#181715] dark:hover:text-[#F3F1EC]'
                }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>요일 반복</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('custom')
                setErrorMsg('')
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${tab === 'custom'
                ? 'bg-white dark:bg-[#262523] text-[#181715] dark:text-[#F3F1EC] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'text-[#6B6860] dark:text-[#9C988E] hover:text-[#181715] dark:hover:text-[#F3F1EC]'
                }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>직접 선택</span>
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-[#FDF1EE] dark:bg-[#2F1D1B] border border-[#F5C6BE] dark:border-[#5C2B27] text-[#B93820] dark:text-[#F27B63] text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-[#181715] dark:text-[#F3F1EC] mb-1.5">
              일정 제목 <span className="text-[#D94E34]">*</span>
              <span className="text-[11px] font-normal text-[#8C8880] dark:text-[#7D7970] ml-1.5">
                (쉼표로 여러 개 입력)
              </span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 운동, 독서, 주간 회의"
              className="w-full px-3.5 py-2 bg-[#FAF9F6] dark:bg-[#141312] border border-[#E6E4DD] dark:border-[#2E2D2A] rounded-lg text-sm focus:outline-none focus:border-[#D94E34] dark:focus:border-[#E65C40] focus:bg-white dark:focus:bg-[#1A1918] text-[#181715] dark:text-[#F3F1EC]"
              required
            />
            {titleItems.length > 1 && (
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                <span className="font-semibold text-[#B93820] dark:text-[#F27B63]">{titleItems.length}개 항목:</span>
                <span className="truncate">{titleItems.join(' · ')}</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#181715] dark:text-[#F3F1EC] mb-1.5">우선순위</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'high', label: '높음', dot: 'bg-[#C93B3B]' },
                { value: 'medium', label: '보통', dot: 'bg-[#D9822B]' },
                { value: 'low', label: '낮음', dot: 'bg-[#2D8A5E]' },
              ].map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPriority(p.value)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                    priority === p.value
                      ? 'bg-[#181715] dark:bg-[#F3F1EC] border-transparent text-white dark:text-[#181715]'
                      : 'bg-[#FAF9F6] dark:bg-[#141312] border-[#E6E4DD] dark:border-[#2A2926] text-[#57544D] dark:text-[#B5B1A8] hover:bg-[#F2F0EB] dark:hover:bg-[#22211F]'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${p.dot}`} />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* TAB 1: Date Range */}
          {tab === 'range' && (
            <div className="p-3.5 bg-[#FAF9F6] dark:bg-[#141312] border border-[#E6E4DD] dark:border-[#2A2926] rounded-lg space-y-2.5">
              <div className="font-semibold text-xs text-[#181715] dark:text-[#F3F1EC] flex items-center gap-1.5">
                <CalendarRange className="w-3.5 h-3.5 text-[#D94E34] dark:text-[#E65C40]" />
                <span>연속 기간 설정</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-[#6B6860] dark:text-[#9C988E] mb-1">시작일</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white dark:bg-[#1A1918] border border-[#E6E4DD] dark:border-[#2E2D2A] rounded-lg text-xs focus:outline-none focus:border-[#D94E34] text-[#181715] dark:text-[#F3F1EC]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6B6860] dark:text-[#9C988E] mb-1">종료일</label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white dark:bg-[#1A1918] border border-[#E6E4DD] dark:border-[#2E2D2A] rounded-lg text-xs focus:outline-none focus:border-[#D94E34] text-[#181715] dark:text-[#F3F1EC]"
                    required
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Weekly Repeat */}
          {tab === 'weekly' && (
            <div className="p-3.5 bg-[#FAF9F6] dark:bg-[#141312] border border-[#E6E4DD] dark:border-[#2A2926] rounded-lg space-y-3">
              <div className="font-semibold text-xs text-[#181715] dark:text-[#F3F1EC] flex items-center gap-1.5">
                <Repeat className="w-3.5 h-3.5 text-[#D94E34] dark:text-[#E65C40]" />
                <span>반복 요일 및 기간</span>
              </div>

              <div>
                <label className="block text-[11px] text-[#6B6860] dark:text-[#9C988E] mb-1.5">
                  요일 선택
                </label>
                <div className="grid grid-cols-7 gap-1">
                  {DAYS_OF_WEEK.map((day) => {
                    const isSelected = selectedDays.includes(day.value)
                    const isWeekend = day.value === 0 || day.value === 6
                    return (
                      <button
                        type="button"
                        key={day.value}
                        onClick={() => toggleDay(day.value)}
                        className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${isSelected
                          ? 'bg-[#D94E34] text-white'
                          : isWeekend
                            ? 'bg-white dark:bg-[#1A1918] text-[#C93B3B] dark:text-[#E86363] hover:bg-[#F2F0EB] dark:hover:bg-[#242320] border border-[#E6E4DD] dark:border-[#2A2926]'
                            : 'bg-white dark:bg-[#1A1918] text-[#181715] dark:text-[#F3F1EC] hover:bg-[#F2F0EB] dark:hover:bg-[#242320] border border-[#E6E4DD] dark:border-[#2A2926]'
                          }`}
                      >
                        {day.label}
                      </button>
                    )
                  })}
                </div>
                {selectedDays.length === 0 && (
                  <p className="text-[11px] text-[#B93820] dark:text-[#F27B63] mt-1.5 font-medium">
                    반복할 요일을 최소 1개 선택해주세요.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-[#6B6860] dark:text-[#9C988E] mb-1">시작일</label>
                  <input
                    type="date"
                    value={weeklyStart}
                    onChange={(e) => setWeeklyStart(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white dark:bg-[#1A1918] border border-[#E6E4DD] dark:border-[#2E2D2A] rounded-lg text-xs focus:outline-none focus:border-[#D94E34] text-[#181715] dark:text-[#F3F1EC]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6B6860] dark:text-[#9C988E] mb-1">종료일</label>
                  <input
                    type="date"
                    value={weeklyEnd}
                    min={weeklyStart}
                    onChange={(e) => setWeeklyEnd(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white dark:bg-[#1A1918] border border-[#E6E4DD] dark:border-[#2E2D2A] rounded-lg text-xs focus:outline-none focus:border-[#D94E34] text-[#181715] dark:text-[#F3F1EC]"
                    required
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Custom Multiple Dates */}
          {tab === 'custom' && (
            <div className="p-3.5 bg-[#FAF9F6] dark:bg-[#141312] border border-[#E6E4DD] dark:border-[#2A2926] rounded-lg space-y-2.5">
              <div className="font-semibold text-xs text-[#181715] dark:text-[#F3F1EC] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#D94E34] dark:text-[#E65C40]" />
                <span>날짜 직접 선택</span>
              </div>

              <div className="flex gap-2">
                <input
                  type="date"
                  value={pickDateInput}
                  onChange={(e) => setPickDateInput(e.target.value)}
                  className="flex-1 px-3 py-1.5 bg-white dark:bg-[#1A1918] border border-[#E6E4DD] dark:border-[#2E2D2A] rounded-lg text-xs focus:outline-none focus:border-[#D94E34] text-[#181715] dark:text-[#F3F1EC]"
                />
                <button
                  type="button"
                  onClick={handleAddCustomDate}
                  className="px-3 py-1.5 bg-[#181715] dark:bg-[#F3F1EC] text-white dark:text-[#181715] rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer flex-shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>추가</span>
                </button>
              </div>

              {customDates.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pt-1">
                  {customDates.map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-white dark:bg-[#1A1918] border border-[#E6E4DD] dark:border-[#2E2D2A] text-[#181715] dark:text-[#F3F1EC] rounded-md text-[11px] font-medium tabular-nums"
                    >
                      <span>{d}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomDate(d)}
                        className="text-[#8C8880] hover:text-[#C93B3B] cursor-pointer p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-[#8C8880] dark:text-[#7D7970]">
                  위에서 날짜를 선택하고 추가를 눌러주세요.
                </p>
              )}
            </div>
          )}

          {/* Summary Preview Box */}
          <div className="px-3.5 py-2.5 bg-[#F2F0EB] dark:bg-[#22211F] rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <div className="flex items-center gap-1.5 text-[#181715] dark:text-[#F3F1EC] font-medium">
              <span>등록 예정:</span>
              <span className="font-bold">
                {computedDates.length}일
                {titleItems.length > 1 && ` × ${titleItems.length}개`}
              </span>
              {computedDates.length > 0 && (
                <span className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                  ({computedDates[0]} ~ {computedDates[computedDates.length - 1]})
                </span>
              )}
            </div>
            <span className="font-semibold px-2 py-0.5 bg-[#181715] dark:bg-[#F3F1EC] text-white dark:text-[#181715] rounded text-[11px]">
              총 {computedDates.length * (titleItems.length || 1)}건
            </span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading || computedDates.length === 0 || titleItems.length === 0}
            className="w-full py-2.5 bg-[#D94E34] hover:bg-[#C23E25] text-white font-semibold rounded-lg text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>등록 중...</span>
              </>
            ) : (
              <span>
                {titleItems.length > 1
                  ? `총 ${computedDates.length * titleItems.length}건 일괄 등록`
                  : `${computedDates.length}일 일정 등록`}
              </span>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
