import { Search, ArrowDown, ArrowUp, X } from 'lucide-react'

export default function TodoFilter({
  filter,
  onFilterChange,
  search,
  onSearchChange,
  sortBy,
  onSortChange,
  counts,
}) {
  const handleToggleCreatedSort = () => {
    if (sortBy === 'created_desc') {
      onSortChange('created_asc')
    } else {
      onSortChange('created_desc')
    }
  }

  return (
    <section className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 mb-3">
      {/* Status Tabs */}
      <div className="flex bg-[#EAE7E0]/80 dark:bg-[#1E1D1B] p-0.5 rounded-lg flex-shrink-0">
        {[
          { key: 'all', label: '전체', count: counts.total },
          { key: 'active', label: '진행', count: counts.active },
          { key: 'completed', label: '완료', count: counts.completed },
        ].map((tab) => {
          const active = filter === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onFilterChange(tab.key)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                active
                  ? 'bg-white dark:bg-[#2C2B28] text-[#181715] dark:text-[#F3F1EC] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#6B6860] dark:text-[#9C988E] hover:text-[#181715] dark:hover:text-[#F3F1EC]'
              }`}
            >
              {tab.label} {tab.count}
            </button>
          )
        })}
      </div>

      {/* Sort & Search */}
      <div className="flex items-center gap-1.5 flex-1 sm:flex-initial justify-end">
        <button
          type="button"
          onClick={() => onSortChange('priority')}
          className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap border ${
            sortBy === 'priority'
              ? 'bg-[#181715] dark:bg-[#F3F1EC] text-white dark:text-[#181715] border-transparent'
              : 'bg-white dark:bg-[#1A1918] text-[#57544D] dark:text-[#B5B1A8] border-[#E6E4DD] dark:border-[#2A2926] hover:bg-[#F2F0EB] dark:hover:bg-[#22211F]'
          }`}
        >
          우선순위
        </button>

        <button
          type="button"
          onClick={handleToggleCreatedSort}
          className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap border ${
            sortBy === 'created_desc' || sortBy === 'created_asc'
              ? 'bg-[#181715] dark:bg-[#F3F1EC] text-white dark:text-[#181715] border-transparent'
              : 'bg-white dark:bg-[#1A1918] text-[#57544D] dark:text-[#B5B1A8] border-[#E6E4DD] dark:border-[#2A2926] hover:bg-[#F2F0EB] dark:hover:bg-[#22211F]'
          }`}
          title={
            sortBy === 'created_desc'
              ? '최신 등록순 (클릭 시 오래된 순)'
              : sortBy === 'created_asc'
              ? '오래된 등록순 (클릭 시 최신 순)'
              : '등록 순 정렬'
          }
        >
          <span>등록순</span>
          {sortBy === 'created_asc' ? (
            <ArrowUp className="w-3 h-3" />
          ) : (
            <ArrowDown className="w-3 h-3" />
          )}
        </button>

        <div className="relative flex-1 min-w-[100px] sm:w-36 sm:flex-initial">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9A968E]" />
          <input
            type="text"
            placeholder="검색"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-8 pr-7 py-1 text-xs rounded-lg border border-[#E6E4DD] dark:border-[#2A2926] bg-white dark:bg-[#1A1918] text-[#181715] dark:text-[#F3F1EC] placeholder:text-[#9A968E] focus:outline-none focus:border-[#D94E34] dark:focus:border-[#E65C40] transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9A968E] hover:text-[#181715] dark:hover:text-[#F3F1EC] cursor-pointer"
              title="검색어 지우기"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
