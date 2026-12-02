import { Calendar, LogIn, LogOut, User, Settings as SettingsIcon, Sun, Moon, Monitor } from 'lucide-react'

export default function Navbar({
  user,
  onOpenAuth,
  onLogout,
  onResetToday,
  isTodaySelected,
  onOpenSettings,
  isDark = false,
  onToggleDark,
  onOpenDownload,
}) {
  const getProviderLabel = (provider) => {
    switch (provider) {
      case 'kakao':
        return 'Kakao'
      case 'google':
        return 'Google'
      case 'naver':
        return 'Naver'
      default:
        return null
    }
  }

  const providerLabel = user ? getProviderLabel(user.provider) : null

  return (
    <nav className="flex items-center justify-between py-2.5 sm:py-3 mb-5 sm:mb-7 border-b border-[#E6E4DD] dark:border-[#262523]">
      {/* Left: Minimal Brand Mark */}
      <button
        type="button"
        onClick={onResetToday}
        title="오늘 일정으로 이동"
        className="flex items-center gap-2.5 group text-left cursor-pointer focus:outline-none"
      >
        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#181715] dark:bg-[#F3F1EC] text-[#F5F4F0] dark:text-[#181715] flex items-center justify-center flex-shrink-0 transition-transform duration-150 group-hover:scale-[1.03]">
          <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
            <path d="M3 8.5H17" stroke="currentColor" strokeWidth="1.5" />
            <path d="M7 2.5V5.5M13 2.5V5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="10" cy="12.5" r="1.6" fill="#D94E34" />
          </svg>
        </div>
        <span className="text-[15px] sm:text-base font-bold text-[#181715] dark:text-[#F3F1EC] tracking-tight">
          DailyMate
        </span>
      </button>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {!isTodaySelected && (
          <button
            type="button"
            onClick={onResetToday}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#B93820] dark:text-[#F27B63] bg-[#FDF1EE] dark:bg-[#D94E34]/15 hover:bg-[#FAE3DD] dark:hover:bg-[#D94E34]/25 rounded-lg transition-colors cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>오늘</span>
          </button>
        )}

        {onOpenDownload && typeof window !== 'undefined' && !window.electronAPI && (
          <button
            type="button"
            onClick={onOpenDownload}
            title="바탕화면 캘린더 위젯 다운로드"
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#57544D] dark:text-[#B5B1A8] hover:text-[#181715] dark:hover:text-[#F3F1EC] bg-white dark:bg-[#1A1918] hover:bg-[#EFECE6] dark:hover:bg-[#242320] border border-[#E6E4DD] dark:border-[#2A2926] rounded-lg transition-colors cursor-pointer"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>바탕화면 위젯</span>
          </button>
        )}

        {onToggleDark && (
          <button
            type="button"
            onClick={onToggleDark}
            title={isDark ? '라이트 모드로 전환' : '다크 모드로 전환'}
            className="p-2 text-[#6B6860] dark:text-[#9C988E] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#EAE7E0]/70 dark:hover:bg-[#22211F] rounded-lg transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenSettings('settings')}
          title="환경설정"
          className="p-2 text-[#6B6860] dark:text-[#9C988E] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#EAE7E0]/70 dark:hover:bg-[#22211F] rounded-lg transition-colors cursor-pointer"
        >
          <SettingsIcon className="w-4 h-4" />
        </button>

        {user ? (
          <div className="flex items-center gap-1 pl-1.5 pr-1 py-1 bg-white dark:bg-[#1A1918] border border-[#E6E4DD] dark:border-[#2A2926] rounded-lg ml-0.5">
            <button
              type="button"
              onClick={() => onOpenSettings('profile')}
              title="마이페이지 및 통계"
              className="flex items-center gap-2 px-1 text-left group cursor-pointer focus:outline-none"
            >
              <div className="w-5 h-5 rounded-md bg-[#F2F0EB] dark:bg-[#262523] text-[#57544D] dark:text-[#B5B1A8] flex items-center justify-center text-[11px] font-semibold flex-shrink-0">
                {user.avatar && user.avatar !== 'user' ? (
                  <span>{user.avatar}</span>
                ) : (
                  <User className="w-3 h-3" />
                )}
              </div>
              <div className="flex items-center gap-1.5 max-w-[90px] sm:max-w-[140px]">
                <span className="text-xs font-semibold text-[#181715] dark:text-[#F3F1EC] group-hover:text-[#D94E34] dark:group-hover:text-[#F27B63] transition-colors truncate">
                  {user.name || user.username}
                </span>
                {providerLabel && (
                  <span className="hidden sm:inline-block text-[10px] font-medium text-[#8C8880] dark:text-[#7D7970]">
                    {providerLabel}
                  </span>
                )}
              </div>
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="로그아웃"
              className="p-1 text-[#8C8880] hover:text-[#C93B3B] dark:hover:text-[#E86363] hover:bg-[#FDF1EE] dark:hover:bg-[#2A1D1D] rounded-md transition-colors cursor-pointer flex-shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 ml-0.5">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-3 py-1.5 text-xs font-medium text-[#57544D] dark:text-[#B5B1A8] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#EAE7E0]/70 dark:hover:bg-[#22211F] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>로그인</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#181715] hover:bg-[#2E2C28] dark:bg-[#F3F1EC] dark:text-[#181715] dark:hover:bg-[#E2DFD7] rounded-lg transition-colors cursor-pointer"
            >
              시작하기
            </button>
          </div>
        )}
      </div>
    </nav>
  )
}
