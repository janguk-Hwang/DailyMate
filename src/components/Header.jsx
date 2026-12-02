export default function Header({
  selectedDate,
  totalCount,
  completedCount,
  progressPercent,
}) {
  const { monthDay, weekday } = (() => {
    try {
      const [y, m, d] = selectedDate.split('-').map(Number)
      const dateObj = new Date(y, m - 1, d)
      return {
        monthDay: dateObj.toLocaleDateString('ko-KR', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        }),
        weekday: dateObj.toLocaleDateString('ko-KR', { weekday: 'long' }),
      }
    } catch {
      return { monthDay: selectedDate, weekday: '' }
    }
  })()

  return (
    <header className="bg-white dark:bg-[#1A1918] rounded-xl p-4 sm:p-5 border border-[#E6E4DD] dark:border-[#2A2926] shadow-[0_1px_2px_rgba(24,23,21,0.04)] mb-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[#8C8880] dark:text-[#7D7970] uppercase tracking-wider">
            {weekday}
          </p>
          <h1 className="text-lg sm:text-xl font-bold text-[#181715] dark:text-[#F3F1EC] tracking-tight mt-0.5">
            {monthDay}
          </h1>
        </div>

        <div className="text-right tabular-nums">
          <span className="text-xl sm:text-2xl font-bold text-[#181715] dark:text-[#F3F1EC] tracking-tight">
            {progressPercent}
          </span>
          <span className="text-xs font-semibold text-[#8C8880] dark:text-[#7D7970] ml-0.5">%</span>
          <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E] font-medium">
            {completedCount} / {totalCount} 완료
          </p>
        </div>
      </div>

      <div className="mt-3.5 w-full bg-[#EFECE6] dark:bg-[#262523] h-1.5 rounded-full overflow-hidden">
        <div
          className="bg-[#D94E34] dark:bg-[#E65C40] h-full rounded-full transition-all duration-500 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </header>
  )
}
