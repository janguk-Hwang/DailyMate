import { useState, useEffect } from 'react'
import { Plus, CalendarDays } from 'lucide-react'

const PRIORITIES = [
  { value: 'high', label: '높음', dot: 'bg-[#C93B3B]' },
  { value: 'medium', label: '보통', dot: 'bg-[#D9822B]' },
  { value: 'low', label: '낮음', dot: 'bg-[#2D8A5E]' },
]

export default function TodoInput({ onAdd, onOpenMulti, selectedDate, defaultPriority = 'medium' }) {
  const [text, setText] = useState('')
  const [priority, setPriority] = useState(defaultPriority)

  useEffect(() => {
    setPriority(defaultPriority)
  }, [defaultPriority])

  const titleList = text
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (titleList.length === 0) return
    onAdd(titleList, priority)
    setText('')
  }

  return (
    <section className="bg-white dark:bg-[#1A1918] rounded-xl p-3 sm:p-4 border border-[#E6E4DD] dark:border-[#2A2926] shadow-[0_1px_2px_rgba(24,23,21,0.04)] mb-4">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder={`${selectedDate || '오늘'} 할 일 추가 (쉼표로 여러 개 입력)`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="flex-1 min-w-0 px-3.5 py-2 rounded-lg border border-[#E6E4DD] dark:border-[#2E2D2A] bg-[#FAF9F6] dark:bg-[#141312] text-sm text-[#181715] dark:text-[#F3F1EC] placeholder:text-[#9A968E] dark:placeholder:text-[#6E6B63] focus:outline-none focus:bg-white dark:focus:bg-[#1A1918] focus:border-[#D94E34] dark:focus:border-[#E65C40] transition-colors"
          />
          <button
            type="submit"
            disabled={titleList.length === 0}
            className="flex items-center justify-center gap-1 px-3.5 py-2 bg-[#D94E34] hover:bg-[#C23E25] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer flex-shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{titleList.length > 1 ? `${titleList.length}개 추가` : '추가'}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          {/* Priority Segmented Control */}
          <div className="flex items-center gap-1 bg-[#F2F0EB] dark:bg-[#22211F] p-0.5 rounded-lg">
            {PRIORITIES.map((p) => {
              const active = priority === p.value
              return (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPriority(p.value)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#2E2D2A] text-[#181715] dark:text-[#F3F1EC] shadow-[0_1px_2px_rgba(0,0,0,0.06)] font-semibold'
                      : 'text-[#6B6860] dark:text-[#9C988E] hover:text-[#181715] dark:hover:text-[#F3F1EC]'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${p.dot}`} />
                  <span>{p.label}</span>
                </button>
              )
            })}
          </div>

          {onOpenMulti && (
            <button
              type="button"
              onClick={onOpenMulti}
              title="기간 일정, 매주 요일 반복, 여러 날짜 동시 등록"
              className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#57544D] dark:text-[#B5B1A8] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#F2F0EB] dark:hover:bg-[#22211F] rounded-lg transition-colors cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5 text-[#D94E34] dark:text-[#E65C40]" />
              <span>기간 · 반복 등록</span>
            </button>
          )}
        </div>

        {titleList.length > 1 && (
          <div className="flex items-center gap-1.5 text-[11px] text-[#6B6860] dark:text-[#9C988E] px-0.5">
            <span className="font-semibold text-[#B93820] dark:text-[#F27B63]">
              {titleList.length}개 항목:
            </span>
            <span className="truncate">{titleList.join(' · ')}</span>
          </div>
        )}
      </form>
    </section>
  )
}
