import { useState, useEffect, useCallback, useMemo } from 'react'
import { AlertCircle, CheckCheck, Lock, LogIn, Check, Trash2, Square, CheckSquare } from 'lucide-react'
import Navbar from './components/Navbar'
import Header from './components/Header'
import CalendarView from './components/CalendarView'
import TodoInput from './components/TodoInput'
import TodoFilter from './components/TodoFilter'
import TodoItem from './components/TodoItem'
import AuthModal from './components/AuthModal'
import MultiScheduleModal from './components/MultiScheduleModal'
import TodoDetailModal from './components/TodoDetailModal'
import SettingsAndMyPageModal from './components/SettingsAndMyPageModal'
import DesktopWidgetBar from './components/DesktopWidgetBar'
import AppDownloadModal from './components/AppDownloadModal'
import DesktopWallpaperCalendar from './components/DesktopWallpaperCalendar'
import DailyRoutinesPanel from './components/DailyRoutinesPanel'
import {
  getMonthSchedules,
  createSchedule,
  createBatchSchedules,
  updateSchedule,
  deleteSchedule,
  clearCompletedForDate,
  getCurrentUser,
  getToken,
  setToken,
  removeToken,
  reorderSchedules,
  toggleAllSchedulesForDate,
  updateUserSettings,
  updateBatchSchedulesCompleted,
  deleteBatchSchedules,
} from './services/api'

const getToday = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const DEFAULT_SETTINGS = {
  startOfWeek: 'sunday', // 'sunday' | 'monday'
  defaultPriority: 'medium', // 'high' | 'medium' | 'low'
  completedDisplay: 'show', // 'show' | 'hide' | 'bottom'
  darkMode: 'system', // 'light' | 'dark' | 'system'
}

function loadInitialSettings() {
  try {
    const saved = localStorage.getItem('todo_calendar_settings')
    if (saved) return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) }
  } catch (e) {
    console.warn('Failed to parse saved settings:', e)
  }
  return DEFAULT_SETTINGS
}

export default function App() {
  const [selectedDate, setSelectedDate] = useState(getToday)
  const [currentYearMonth, setCurrentYearMonth] = useState(() => getToday().slice(0, 7))
  const [allMonthTodos, setAllMonthTodos] = useState([])
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('custom') // 'custom' | 'priority' | 'created_desc' | 'created_asc'
  const [draggedIndex, setDraggedIndex] = useState(null)
  const [dragOverInfo, setDragOverInfo] = useState(null) // { index, position: 'top' | 'bottom' }
  const [dbError, setDbError] = useState(null)
  const [selectedIds, setSelectedIds] = useState([])

  // Reset selected items when selected date changes
  useEffect(() => {
    setSelectedIds([])
  }, [selectedDate])

  // Settings & Theme
  const [settings, setSettings] = useState(loadInitialSettings)
  const [settingsModalOpen, setSettingsModalOpen] = useState(false)
  const [settingsModalTab, setSettingsModalTab] = useState('profile')
  const [isDark, setIsDark] = useState(false)

  // Daily Routines (매일 할 일)
  const [dailyRoutines, setDailyRoutines] = useState(() => {
    try {
      const saved = localStorage.getItem('dailymate_daily_routines')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) return parsed
      }
    } catch {}
    return []
  })

  // Sync dailyRoutines from user settings on login
  useEffect(() => {
    if (Array.isArray(settings.dailyRoutines)) {
      setDailyRoutines(settings.dailyRoutines)
      try {
        localStorage.setItem('dailymate_daily_routines', JSON.stringify(settings.dailyRoutines))
      } catch {}
    }
  }, [settings.dailyRoutines])

  const persistDailyRoutines = (nextRoutines) => {
    setDailyRoutines(nextRoutines)
    try {
      localStorage.setItem('dailymate_daily_routines', JSON.stringify(nextRoutines))
    } catch {}
    handleUpdateSettings({ ...settings, dailyRoutines: nextRoutines })
  }

  const handleAddRoutine = (title) => {
    const newRoutine = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      completedDates: [],
    }
    persistDailyRoutines([newRoutine, ...dailyRoutines])
  }

  const handleToggleRoutine = (id, dateStr) => {
    const targetDate = dateStr || selectedDate || getToday()
    persistDailyRoutines(
      dailyRoutines.map((r) => {
        if (r.id !== id) return r
        const existingDates = Array.isArray(r.completedDates)
          ? r.completedDates
          : r.completedDate
          ? [r.completedDate]
          : []
        const isDone = existingDates.includes(targetDate)
        const nextDates = isDone
          ? existingDates.filter((d) => d !== targetDate)
          : [...existingDates, targetDate]
        // 최근 365개 날짜만 유지하여 저장 용량 최적화
        return { ...r, completedDate: undefined, completedDates: nextDates.slice(-365) }
      })
    )
  }

  const handleDeleteRoutine = (id) => {
    persistDailyRoutines(dailyRoutines.filter((r) => r.id !== id))
  }

  const handleResetRoutinesToday = (dateStr) => {
    const targetDate = dateStr || selectedDate || getToday()
    persistDailyRoutines(
      dailyRoutines.map((r) => {
        const existingDates = Array.isArray(r.completedDates)
          ? r.completedDates
          : r.completedDate
          ? [r.completedDate]
          : []
        return {
          ...r,
          completedDate: undefined,
          completedDates: existingDates.filter((d) => d !== targetDate),
        }
      })
    )
  }

  // Electron Desktop Widget States
  const [isElectron, setIsElectron] = useState(() => Boolean(window.electronAPI?.isElectron))
  const [isWidget, setIsWidget] = useState(true)
  const [widgetView, setWidgetView] = useState('grid') // 'grid' (DesktopCal 대형 달력) | 'compact' (슬림 위젯)
  const [widgetOpacity, setWidgetOpacity] = useState(() => {
    try {
      const saved = localStorage.getItem('dailymate_widget_opacity')
      return saved ? Number(saved) : 90
    } catch {
      return 90
    }
  })
  const [isLocked, setIsLocked] = useState(false)
  const [autoStart, setAutoStart] = useState(false)

  const handleChangeOpacity = (newOpacity) => {
    setWidgetOpacity(newOpacity)
    try {
      localStorage.setItem('dailymate_widget_opacity', String(newOpacity))
    } catch {}
    if (window.electronAPI?.setWidgetOpacity) {
      window.electronAPI.setWidgetOpacity(newOpacity)
    }
  }

  // Electron IPC Listeners
  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.getAppState().then((state) => {
        if (state) {
          setIsWidget(state.isWidget)
          if (state.widgetView) setWidgetView(state.widgetView)
          if (state.widgetOpacity) setWidgetOpacity(state.widgetOpacity)
          setIsLocked(state.isLocked)
          setAutoStart(state.autoStart)
        }
      }).catch(console.error)

      const unbindWidget = window.electronAPI.onWidgetModeChanged?.(setIsWidget)
      const unbindView = window.electronAPI.onWidgetViewChanged?.(setWidgetView)
      const unbindLocked = window.electronAPI.onLockedChanged?.(setIsLocked)
      const unbindAuto = window.electronAPI.onAutoStartChanged?.(setAutoStart)

      return () => {
        unbindWidget?.()
        unbindView?.()
        unbindLocked?.()
        unbindAuto?.()
      }
    }
  }, [])

  // Widget Mode Body Class Toggle for Transparency
  useEffect(() => {
    if (isElectron && isWidget) {
      document.body.classList.add('is-electron-widget')
      document.documentElement.classList.add('is-electron-widget')
    } else {
      document.body.classList.remove('is-electron-widget')
      document.documentElement.classList.remove('is-electron-widget')
    }
  }, [isElectron, isWidget])

  // Dark Mode Sync Effect with Silky Smooth Transition
  useEffect(() => {
    const applyTheme = (dark) => {
      // 1. 최신 브라우저 View Transitions API (크로스페이드, AbortError 안전 처리)
      if (document.startViewTransition) {
        try {
          const transition = document.startViewTransition(() => {
            setIsDark(dark)
            if (dark) {
              document.documentElement.classList.add('dark')
            } else {
              document.documentElement.classList.remove('dark')
            }
          })
          transition?.ready?.catch(() => {})
          transition?.finished?.catch(() => {})
          return
        } catch {
          // fallback below
        }
      }

      // 2. Fallback: 부드러운 CSS 트랜지션 클래스 부여
      document.documentElement.classList.add('theme-transitioning')
      setIsDark(dark)
      if (dark) {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
      setTimeout(() => {
        document.documentElement.classList.remove('theme-transitioning')
      }, 350)
    }

    const updateTheme = () => {
      const mode = settings.darkMode || 'system'
      let dark = false
      if (mode === 'dark') {
        dark = true
      } else if (mode === 'light') {
        dark = false
      } else {
        dark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
      }
      applyTheme(dark)
    }

    updateTheme()

    if (window.matchMedia) {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      const handleChange = () => {
        if ((settings.darkMode || 'system') === 'system') {
          updateTheme()
        }
      }
      mediaQuery.addEventListener('change', handleChange)
      return () => mediaQuery.removeEventListener('change', handleChange)
    }
  }, [settings.darkMode])

  // Auth States (부팅 직후 오프라인/네트워크 대기 중에도 이전 로그인 계정 즉시 표시)
  const [user, setUser] = useState(() => {
    try {
      const token = getToken()
      const cached = localStorage.getItem('dailymate_cached_user')
      if (token && cached) return JSON.parse(cached)
    } catch {}
    return null
  })
  const [authLoading, setAuthLoading] = useState(true)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalMode, setAuthModalMode] = useState('login')
  const [multiModalOpen, setMultiModalOpen] = useState(false)
  const [selectedDetailTodo, setSelectedDetailTodo] = useState(null)
  const [oauthError, setOauthError] = useState(null)
  const [downloadModalOpen, setDownloadModalOpen] = useState(false)

  // 1. Initial OAuth URL check and Auto Login Check (with network-ready retry on PC boot)
  useEffect(() => {
    let retryTimer = null
    let cancelled = false

    async function checkAuth(attempt = 0) {
      try {
        const urlParams = new URLSearchParams(window.location.search)
        const tokenFromUrl = urlParams.get('token')
        const errorFromUrl = urlParams.get('auth_error')

        if (tokenFromUrl) {
          setToken(tokenFromUrl)
          window.history.replaceState({}, document.title, window.location.pathname)
        } else if (!getToken() && window.electronAPI?.getAppState) {
          const state = await window.electronAPI.getAppState().catch(() => null)
          if (state?.authToken) {
            setToken(state.authToken)
          }
        }

        if (errorFromUrl) {
          setOauthError(decodeURIComponent(errorFromUrl))
          window.history.replaceState({}, document.title, window.location.pathname)
        }

        if (!getToken()) {
          if (!cancelled) {
            setUser(null)
            try { localStorage.removeItem('dailymate_cached_user') } catch {}
          }
          return
        }

        const currentUser = await getCurrentUser()
        if (cancelled) return

        if (currentUser) {
          setUser(currentUser)
          try {
            localStorage.setItem('dailymate_cached_user', JSON.stringify(currentUser))
          } catch {}
          if (currentUser.settings) {
            setSettings((prev) => {
              const merged = { ...prev, ...currentUser.settings }
              localStorage.setItem('todo_calendar_settings', JSON.stringify(merged))
              return merged
            })
          }
        } else {
          // 401 인증 만료 시에만 로그아웃 처리
          setUser(null)
          try { localStorage.removeItem('dailymate_cached_user') } catch {}
        }
      } catch (err) {
        console.error('[Check Auth Failed]:', err)
        // PC 부팅 직후 와이파이 연결 대기 등으로 인한 네트워크 오류 시 로그아웃하지 않고 자동 재시도
        if (!cancelled && getToken() && attempt < 6) {
          retryTimer = setTimeout(() => checkAuth(attempt + 1), 2500)
        }
      } finally {
        if (!cancelled) setAuthLoading(false)
      }
    }

    checkAuth(0)

    const handleOnline = () => {
      if (getToken()) checkAuth(0)
    }
    window.addEventListener('online', handleOnline)

    const unsubOAuth = window.electronAPI?.onOAuthCallback?.((payload) => {
      if (cancelled) return
      if (payload?.token) {
        setToken(payload.token)
        setAuthModalOpen(false)
        setOauthError(null)
        checkAuth(0)
      } else if (payload?.authError) {
        setOauthError(payload.authError)
      }
    })

    return () => {
      cancelled = true
      if (retryTimer) clearTimeout(retryTimer)
      window.removeEventListener('online', handleOnline)
      unsubOAuth?.()
    }
  }, [])

  // Handle settings update
  const handleUpdateSettings = async (newSettings) => {
    setSettings(newSettings)
    localStorage.setItem('todo_calendar_settings', JSON.stringify(newSettings))
    if (user) {
      try {
        await updateUserSettings(newSettings)
      } catch (e) {
        console.warn('Failed to sync settings with server:', e)
      }
    }
  }

  const handleToggleDarkMode = () => {
    const nextMode = isDark ? 'light' : 'dark'
    handleUpdateSettings({ ...settings, darkMode: nextMode })
  }

  const handleOpenSettings = (tab = 'settings') => {
    setSettingsModalTab(tab)
    setSettingsModalOpen(true)
  }

  const handleUserUpdated = (updatedUser) => {
    setUser(updatedUser)
    try {
      if (updatedUser) localStorage.setItem('dailymate_cached_user', JSON.stringify(updatedUser))
    } catch {}
    if (updatedUser?.settings) {
      handleUpdateSettings({ ...settings, ...updatedUser.settings })
    }
  }

  // 2. Load Schedules (only if user is logged in; restore cached schedules first for instant boot)
  const loadSchedules = useCallback(async (ym) => {
    if (!user) {
      setAllMonthTodos([])
      return
    }

    try {
      const cached = localStorage.getItem(`dailymate_cached_todos_${ym}`)
      if (cached) {
        const parsed = JSON.parse(cached)
        if (Array.isArray(parsed)) setAllMonthTodos(parsed)
      }
    } catch {}

    try {
      const data = await getMonthSchedules(ym)
      setAllMonthTodos(data)
      try {
        localStorage.setItem(`dailymate_cached_todos_${ym}`, JSON.stringify(data))
      } catch {}
      setDbError(null)
    } catch (e) {
      console.error(e)
      if (e.message === 'AUTH_REQUIRED') {
        setUser(null)
        setAllMonthTodos([])
      } else {
        setDbError(e.message)
      }
    }
  }, [user])

  useEffect(() => {
    if (user) {
      loadSchedules(currentYearMonth)
    } else {
      setAllMonthTodos([])
    }
  }, [user, currentYearMonth, loadSchedules])

  // 3. Real-Time Sync (창 포커스 시 즉시 동기화 & 20초 백그라운드 자동 동기화 & 온라인 복귀 시 동기화)
  useEffect(() => {
    if (!user) return

    const handleFocus = () => {
      loadSchedules(currentYearMonth)
    }
    const handleOnline = () => {
      loadSchedules(currentYearMonth)
    }

    window.addEventListener('focus', handleFocus)
    window.addEventListener('online', handleOnline)

    const interval = setInterval(() => {
      loadSchedules(currentYearMonth)
    }, 20000)

    return () => {
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener('online', handleOnline)
      clearInterval(interval)
    }
  }, [user, currentYearMonth, loadSchedules])

  const handleOpenAuth = (mode = 'login') => {
    setAuthModalMode(mode)
    setAuthModalOpen(true)
  }

  const handleAuthSuccess = (authenticatedUser) => {
    setUser(authenticatedUser)
    try {
      if (authenticatedUser) localStorage.setItem('dailymate_cached_user', JSON.stringify(authenticatedUser))
    } catch {}
    setAuthModalOpen(false)
  }

  const handleLogout = () => {
    removeToken()
    setUser(null)
    setAllMonthTodos([])
  }

  const handleResetToday = () => {
    const todayStr = getToday()
    setSelectedDate(todayStr)
    setCurrentYearMonth(todayStr.slice(0, 7))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const monthlyCounts = useMemo(() => {
    const map = {}
    allMonthTodos.forEach((item) => {
      if (!map[item.date]) map[item.date] = { total: 0, completed: 0 }
      map[item.date].total += 1
      if (item.completed) map[item.date].completed += 1
    })
    return map
  }, [allMonthTodos])

  const currentDayTodos = useMemo(
    () => allMonthTodos.filter((t) => t.date === selectedDate),
    [allMonthTodos, selectedDate]
  )

  const handleAddTodo = async (titleOrTitlesOrObj, priority) => {
    if (!user) {
      handleOpenAuth('login')
      return
    }

    const isObj =
      typeof titleOrTitlesOrObj === 'object' &&
      titleOrTitlesOrObj !== null &&
      !Array.isArray(titleOrTitlesOrObj)

    const rawTitle = isObj ? titleOrTitlesOrObj.title : titleOrTitlesOrObj
    const targetDate = isObj && titleOrTitlesOrObj.date ? titleOrTitlesOrObj.date : selectedDate
    const targetPriority =
      (isObj && titleOrTitlesOrObj.priority) || priority || settings.defaultPriority || 'medium'

    const titles = Array.isArray(rawTitle)
      ? rawTitle
      : String(rawTitle || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)

    if (titles.length === 0) return

    try {
      if (titles.length === 1) {
        const created = await createSchedule({
          title: titles[0],
          date: targetDate,
          priority: targetPriority,
        })
        setAllMonthTodos((prev) => [created, ...prev])
      } else {
        const res = await createBatchSchedules({
          titles,
          dates: [targetDate],
          priority: targetPriority,
        })
        if (res.schedules && res.schedules.length > 0) {
          setAllMonthTodos((prev) => [...res.schedules, ...prev])
        }
      }
    } catch (e) {
      if (e.message === 'AUTH_REQUIRED') {
        handleOpenAuth('login')
      } else {
        alert(e.message || '일정 등록 실패')
      }
    }
  }

  const handleBatchAddTodo = async ({ title, titles, dates, priority }) => {
    if (!user) {
      handleOpenAuth('login')
      return
    }

    try {
      const titleList =
        Array.isArray(titles) && titles.length > 0
          ? titles
          : title
          ? String(title).split(',').map((t) => t.trim()).filter(Boolean)
          : []

      if (titleList.length === 0 || !dates || dates.length === 0) return

      const res = await createBatchSchedules({ titles: titleList, dates, priority })
      if (res.schedules && res.schedules.length > 0) {
        setAllMonthTodos((prev) => [...res.schedules, ...prev])
        await loadSchedules(currentYearMonth)
      }
    } catch (e) {
      if (e.message === 'AUTH_REQUIRED') {
        handleOpenAuth('login')
      } else {
        alert(e.message || '일괄 일정 등록 실패')
      }
    }
  }

  const handleToggle = async (id) => {
    if (!user) {
      handleOpenAuth('login')
      return
    }

    const target = allMonthTodos.find((t) => t.id === id)
    if (!target) return
    const nextCompleted = !target.completed
    setAllMonthTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: nextCompleted } : t))
    )
    try {
      await updateSchedule(id, { completed: nextCompleted })
    } catch {
      setAllMonthTodos((prev) =>
        prev.map((t) => (t.id === id ? { ...t, completed: !nextCompleted } : t))
      )
    }
  }

  const handleDelete = async (id) => {
    if (!user) {
      handleOpenAuth('login')
      return
    }

    const target = allMonthTodos.find((t) => t.id === id)
    const titleText = target?.title || target?.text || '해당 일정'
    if (!window.confirm(`'${titleText}' 일정을 정말 삭제하시겠습니까?`)) {
      return
    }

    try {
      await deleteSchedule(id)
      setAllMonthTodos((prev) => prev.filter((t) => t.id !== id))
    } catch (e) {
      alert(e.message || '일정 삭제 실패')
    }
  }

  const handleEdit = async (id, title, priority, description) => {
    if (!user) {
      handleOpenAuth('login')
      return
    }

    try {
      const payload = { title }
      if (priority !== undefined) {
        payload.priority = priority
      }
      if (description !== undefined) {
        payload.description = description
      }
      const updated = await updateSchedule(id, payload)
      const updatedTitle = updated.title || title
      const updatedPriority = updated.priority || priority
      const updatedDesc = updated.description !== undefined ? updated.description : description
      setAllMonthTodos((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                title: updatedTitle,
                text: updatedTitle,
                priority: updatedPriority,
                description: updatedDesc,
              }
            : t
        )
      )
      if (selectedDetailTodo && selectedDetailTodo.id === id) {
        setSelectedDetailTodo((prev) => ({
          ...prev,
          title: updatedTitle,
          text: updatedTitle,
          priority: updatedPriority,
          description: updatedDesc,
        }))
      }
    } catch (e) {
      alert(e.message || '일정 수정 실패')
    }
  }

  const handleMoveTodo = async (id, newDate) => {
    if (!user) {
      handleOpenAuth('login')
      return
    }
    const target = allMonthTodos.find((t) => t.id === id)
    if (!target || target.date === newDate) return

    const prevDate = target.date
    setAllMonthTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, date: newDate } : t))
    )
    try {
      await updateSchedule(id, { date: newDate })
    } catch (e) {
      setAllMonthTodos((prev) =>
        prev.map((t) => (t.id === id ? { ...t, date: prevDate } : t))
      )
      alert(e.message || '일정 이동 실패')
    }
  }

  const handleOpenDetail = (todo) => {
    setSelectedDetailTodo(todo)
  }

  const handleDetailToggle = async (id) => {
    await handleToggle(id)
    setSelectedDetailTodo((prev) =>
      prev && prev.id === id ? { ...prev, completed: !prev.completed } : prev
    )
  }

  const handleSaveDetail = async (id, { title, description, priority }) => {
    await handleEdit(id, title, priority, description)
  }

  const handleClearCompleted = async () => {
    if (!user) {
      handleOpenAuth('login')
      return
    }

    if (!window.confirm(`${selectedDate}의 완료된 일정을 모두 삭제하시겠습니까?`)) return
    try {
      await clearCompletedForDate(selectedDate)
      setAllMonthTodos((prev) =>
        prev.filter((t) => !(t.date === selectedDate && t.completed))
      )
    } catch (e) {
      alert(e.message || '완료 항목 삭제 실패')
    }
  }

  const totalCount = currentDayTodos.length
  const completedCount = currentDayTodos.filter((t) => t.completed).length
  const activeCount = totalCount - completedCount
  const progressPercent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100)
  const isAllCompleted = totalCount > 0 && currentDayTodos.every((t) => t.completed)
  const isAllSelected = totalCount > 0 && currentDayTodos.every((t) => selectedIds.includes(t.id))

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([])
    } else {
      setSelectedIds(currentDayTodos.map((t) => t.id))
    }
  }

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleBatchCompleteSelected = async (targetCompleted) => {
    if (!user) {
      handleOpenAuth('login')
      return
    }
    if (selectedIds.length === 0) return

    const targetIds = [...selectedIds]
    setAllMonthTodos((prev) =>
      prev.map((t) => (targetIds.includes(t.id) ? { ...t, completed: targetCompleted } : t))
    )
    try {
      await updateBatchSchedulesCompleted(targetIds, targetCompleted)
    } catch (err) {
      await loadSchedules(currentYearMonth)
      alert(err.message || '선택한 일정 상태 변경 실패')
    }
  }

  const handleBatchDeleteSelected = async () => {
    if (!user) {
      handleOpenAuth('login')
      return
    }
    if (selectedIds.length === 0) return

    if (!window.confirm(`선택한 ${selectedIds.length}개의 일정을 삭제하시겠습니까?`)) {
      return
    }

    const targetIds = [...selectedIds]
    setAllMonthTodos((prev) => prev.filter((t) => !targetIds.includes(t.id)))
    setSelectedIds([])

    try {
      await deleteBatchSchedules(targetIds)
    } catch (err) {
      await loadSchedules(currentYearMonth)
      alert(err.message || '선택한 일정 삭제 실패')
    }
  }

  const priorityWeights = { high: 3, medium: 2, low: 1 }

  const sortedTodos = useMemo(() => {
    let list = [...currentDayTodos]

    const matchFilter = (todo) => {
      // If completedDisplay === 'hide', hide completed items unless filter is explicitly 'completed'
      if (settings.completedDisplay === 'hide' && filter !== 'completed' && todo.completed) {
        return false
      }
      const match = filter === 'all' ? true : filter === 'active' ? !todo.completed : todo.completed
      const matchSearch = (todo.title || todo.text || '').toLowerCase().includes(search.toLowerCase())
      return match && matchSearch
    }

    list = list.filter(matchFilter)

    if (sortBy === 'priority') {
      list.sort((a, b) => {
        const pA = priorityWeights[a.priority] || 2
        const pB = priorityWeights[b.priority] || 2
        if (pB !== pA) return pB - pA
        return (b.id || 0) - (a.id || 0)
      })
    } else if (sortBy === 'created_desc') {
      list.sort((a, b) => (b.id || 0) - (a.id || 0))
    } else if (sortBy === 'created_asc') {
      list.sort((a, b) => (a.id || 0) - (b.id || 0))
    }

    // If completedDisplay === 'bottom', place completed items at the end of the list
    if (settings.completedDisplay === 'bottom' && filter === 'all') {
      list.sort((a, b) => (a.completed === b.completed ? 0 : a.completed ? 1 : -1))
    }

    return list
  }, [currentDayTodos, filter, search, sortBy, settings.completedDisplay])

  // Drag and drop handlers with insertion slot positioning
  const handleDragStart = (index, e) => {
    setDraggedIndex(index)
    setDragOverInfo(null)
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', String(index))
    }
  }

  const handleDragOverItem = (index, position) => {
    if (draggedIndex === null || draggedIndex === index) {
      if (dragOverInfo !== null) setDragOverInfo(null)
      return
    }
    if (dragOverInfo?.index !== index || dragOverInfo?.position !== position) {
      setDragOverInfo({ index, position })
    }
  }

  const handleDragLeaveItem = (index) => {
    if (dragOverInfo?.index === index) {
      setDragOverInfo(null)
    }
  }

  const handleDragEnd = () => {
    setDraggedIndex(null)
    setDragOverInfo(null)
  }

  const handleDrop = async (targetIndex, position = 'top') => {
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null)
      setDragOverInfo(null)
      return
    }

    const fromIndex = draggedIndex
    const toIndex = targetIndex

    const reordered = [...sortedTodos]
    const [movedItem] = reordered.splice(fromIndex, 1)

    // Calculate insertion index
    let insertIndex = toIndex > fromIndex ? toIndex - 1 : toIndex
    if (position === 'bottom') {
      insertIndex += 1
    }

    insertIndex = Math.max(0, Math.min(insertIndex, reordered.length))
    reordered.splice(insertIndex, 0, movedItem)

    // Switch to custom sort if user drags in a sorted mode
    if (sortBy !== 'custom') {
      setSortBy('custom')
    }

    const otherDateTodos = allMonthTodos.filter((t) => t.date !== selectedDate)
    const reorderedIds = new Set(reordered.map((t) => t.id))
    const unshownThisDay = allMonthTodos.filter(
      (t) => t.date === selectedDate && !reorderedIds.has(t.id)
    )

    const updatedThisDay = [...reordered, ...unshownThisDay]
    setAllMonthTodos([...updatedThisDay, ...otherDateTodos])

    setDraggedIndex(null)
    setDragOverInfo(null)

    try {
      const orderIds = updatedThisDay.map((t) => t.id)
      await reorderSchedules(orderIds)
    } catch (err) {
      console.error('[Reorder Schedules Error]:', err)
    }
  }

  // Electron Action Handlers
  const handleToggleLock = () => {
    const next = !isLocked
    setIsLocked(next)
    window.electronAPI?.setLocked(next)
  }

  const handleToggleWidgetMode = () => {
    const next = !isWidget
    setIsWidget(next)
    window.electronAPI?.setWidgetMode(next)
  }

  const handleMinimizeToTray = () => {
    window.electronAPI?.minimizeToTray()
  }

  const handleCloseApp = () => {
    window.electronAPI?.minimizeToTray()
  }

  const handleToggleViewType = () => {
    const nextView = widgetView === 'grid' ? 'compact' : 'grid'
    setWidgetView(nextView)
    window.electronAPI?.setWidgetView(nextView)
  }

  // 1. Electron 바탕화면 위젯 모드 (DesktopCal 대형 그리드 또는 슬림 위젯)
  if (isElectron && isWidget) {
    if (widgetView === 'grid') {
      const glassAlpha = Math.max(0.08, (widgetOpacity / 100) * 0.65).toFixed(2)
      // 1-A. 바탕화면 대형 달력 뷰 (DesktopCal 스타일: 달력 안에 일정이 보이고 취소선 표시)
      return (
        <div className="w-full h-screen p-2 select-none flex flex-col justify-start bg-transparent overflow-hidden no-scrollbar">
          <div
            className="w-full h-full backdrop-blur-md border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col transition-all duration-300"
            style={{ backgroundColor: `rgba(15, 23, 42, ${glassAlpha})` }}
          >
            {/* Top Window Drag & Controller Bar */}
            <DesktopWidgetBar
              isWidget={isWidget}
              widgetView={widgetView}
              isLocked={isLocked}
              onToggleLock={handleToggleLock}
              onToggleWidgetMode={handleToggleWidgetMode}
              onToggleViewType={handleToggleViewType}
              widgetOpacity={widgetOpacity}
              onChangeOpacity={handleChangeOpacity}
              onMinimizeToTray={handleMinimizeToTray}
              onClose={handleCloseApp}
              onOpenSettings={() => {
                setSettingsModalTab('settings')
                setSettingsModalOpen(true)
              }}
            />

            {/* DesktopCal Wallpaper Calendar Grid */}
            <div className="flex-1 overflow-hidden no-scrollbar">
              <DesktopWallpaperCalendar
                currentYearMonth={currentYearMonth}
                onChangeYearMonth={setCurrentYearMonth}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                allMonthTodos={allMonthTodos}
                onToggleTodo={handleToggle}
                onAddTodo={handleAddTodo}
                onDeleteTodo={handleDelete}
                onMoveTodo={handleMoveTodo}
                onOpenDetail={handleOpenDetail}
                onOpenMultiModal={(dateStr) => {
                  if (dateStr) setSelectedDate(dateStr)
                  setMultiModalOpen(true)
                }}
                user={user}
                onOpenAuth={() => handleOpenAuth('login')}
                startOfWeek={settings.startOfWeek}
                dailyRoutines={dailyRoutines}
                onAddRoutine={handleAddRoutine}
                onToggleRoutine={handleToggleRoutine}
                onDeleteRoutine={handleDeleteRoutine}
                onResetRoutinesToday={handleResetRoutinesToday}
              />
            </div>
          </div>

          {/* Modals */}
          <AuthModal
            isOpen={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            onAuthSuccess={handleAuthSuccess}
            initialMode={authModalMode}
          />
          <MultiScheduleModal
            isOpen={multiModalOpen}
            onClose={() => setMultiModalOpen(false)}
            initialDate={selectedDate}
            onSubmitBatch={handleBatchAddTodo}
          />
          <TodoDetailModal
            isOpen={Boolean(selectedDetailTodo)}
            onClose={() => setSelectedDetailTodo(null)}
            todo={selectedDetailTodo}
            onSave={handleSaveDetail}
            onDelete={handleDelete}
            onToggle={handleDetailToggle}
          />
          <SettingsAndMyPageModal
            isOpen={settingsModalOpen}
            initialTab={settingsModalTab}
            onClose={() => setSettingsModalOpen(false)}
            user={user}
            onUserUpdated={handleUserUpdated}
            onLogout={handleLogout}
            onOpenAuth={handleOpenAuth}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onRefreshSchedules={() => loadSchedules(currentYearMonth)}
          />
        </div>
      )
    }

    // 1-B. 슬림 사이드 위젯 모드 (배경 알파값만 조절해 텍스트 선명도 유지)
    const slimBgAlpha = Math.max(0.15, (widgetOpacity / 100) * 0.78).toFixed(2)
    return (
      <div className="w-full h-screen p-2 select-none flex flex-col justify-start bg-transparent overflow-hidden no-scrollbar">
        <div
          className="widget-slim-container w-full max-w-md mx-auto h-full backdrop-blur-2xl border border-white/25 dark:border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col transition-all duration-300"
          style={{
            backgroundColor: isDark
              ? `rgba(15, 23, 42, ${slimBgAlpha})`
              : `rgba(255, 255, 255, ${slimBgAlpha})`,
          }}
        >
          {/* Top Window Drag & Controller Bar */}
          <DesktopWidgetBar
            isWidget={isWidget}
            widgetView={widgetView}
            isLocked={isLocked}
            onToggleLock={handleToggleLock}
            onToggleWidgetMode={handleToggleWidgetMode}
            onToggleViewType={handleToggleViewType}
            widgetOpacity={widgetOpacity}
            onChangeOpacity={handleChangeOpacity}
            onMinimizeToTray={handleMinimizeToTray}
            onClose={handleCloseApp}
            onOpenSettings={() => {
              setSettingsModalTab('settings')
              setSettingsModalOpen(true)
            }}
          />

          <div className="flex-1 p-3 sm:p-4 space-y-3 overflow-y-auto overflow-x-hidden no-scrollbar">
            {/* Header & Date status */}
            <Header
              selectedDate={selectedDate}
              totalCount={totalCount}
              completedCount={completedCount}
              progressPercent={progressPercent}
            />

            {/* Daily Routines (매일 할 일) */}
            <DailyRoutinesPanel
              routines={dailyRoutines}
              targetDate={selectedDate}
              todayStr={getToday()}
              onAddRoutine={handleAddRoutine}
              onToggleRoutine={handleToggleRoutine}
              onDeleteRoutine={handleDeleteRoutine}
              onResetDate={handleResetRoutinesToday}
              variant="slim"
            />

            {/* Schedule Input */}
            <TodoInput
              onAdd={handleAddTodo}
              onOpenMulti={() => (user ? setMultiModalOpen(true) : handleOpenAuth('login'))}
              selectedDate={selectedDate}
              defaultPriority={settings.defaultPriority}
            />

            {/* Calendar View */}
            <CalendarView
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              currentYearMonth={currentYearMonth}
              onChangeYearMonth={setCurrentYearMonth}
              monthlyScheduleCounts={monthlyCounts}
              startOfWeek={settings.startOfWeek}
            />

            {/* Filters */}
            <TodoFilter
              filter={filter}
              onFilterChange={setFilter}
              search={search}
              onSearchChange={setSearch}
              sortBy={sortBy}
              onSortChange={setSortBy}
              counts={{ total: totalCount, active: activeCount, completed: completedCount }}
            />

            {/* Selected Date Actions Header */}
            {user && totalCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1 text-xs">
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isAllSelected
                      ? 'bg-[#181715] dark:bg-[#F3F1EC] text-white dark:text-[#181715]'
                      : 'bg-white/80 dark:bg-[#1A1918] text-[#181715] dark:text-[#F3F1EC] border border-[#E6E4DD] dark:border-[#2A2926]'
                  }`}
                >
                  {isAllSelected ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                  <span>{isAllSelected ? '전체 해제' : '모두 선택'}</span>
                </button>

                {selectedIds.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleBatchToggleCompleted(true)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-[#1F7A54] text-white hover:bg-[#196344] cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>완료</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleBatchDelete}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-[#C93B3B] text-white hover:bg-[#AD2E2E] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>삭제</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Schedules List */}
            <main className="space-y-2">
              {!user ? (
                <div className="bg-white/50 dark:bg-[#1A1918]/50 border border-dashed border-[#D8D5CD] dark:border-[#2E2D2A] rounded-xl p-4 text-center">
                  <div className="mx-auto w-8 h-8 rounded-lg bg-[#F2F0EB] dark:bg-[#242320] flex items-center justify-center text-[#6B6860] dark:text-[#9C988E] mb-2">
                    <Lock className="w-4 h-4" />
                  </div>
                  <p className="text-[#181715] dark:text-[#F3F1EC] font-semibold text-xs mb-1">
                    로그인 후 일정을 관리해보세요
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenAuth('login')}
                    className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 bg-[#D94E34] hover:bg-[#C23E25] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>로그인</span>
                  </button>
                </div>
              ) : sortedTodos.length === 0 ? (
                <div className="bg-white/50 dark:bg-[#1A1918]/50 border border-dashed border-[#D8D5CD] dark:border-[#2E2D2A] rounded-xl p-6 text-center">
                  <p className="text-[#6B6860] dark:text-[#9C988E] text-xs font-medium">
                    {search ? `'${search}' 검색 결과 없음` : `${selectedDate} 일정 없음`}
                  </p>
                </div>
              ) : (
                sortedTodos.map((todo, index) => (
                  <TodoItem
                    key={todo.id}
                    index={index}
                    todo={{
                      id: todo.id,
                      title: todo.title,
                      text: todo.title || todo.text,
                      description: todo.description,
                      completed: todo.completed,
                      priority: todo.priority,
                      date: todo.date,
                      createdAt: todo.date,
                    }}
                    onToggle={handleToggle}
                    onDelete={handleDelete}
                    onEdit={handleEdit}
                    onOpenDetail={handleOpenDetail}
                    isDraggable={Boolean(user)}
                    onDragStart={handleDragStart}
                    onDragOverItem={handleDragOverItem}
                    onDragLeaveItem={handleDragLeaveItem}
                    onDragEnd={handleDragEnd}
                    onDrop={handleDrop}
                    isDragging={draggedIndex === index}
                    isDragOver={dragOverInfo?.index === index && draggedIndex !== index}
                    dragOverPosition={dragOverInfo?.index === index ? dragOverInfo?.position : null}
                    isSelected={selectedIds.includes(todo.id)}
                    onSelect={handleToggleSelect}
                  />
                ))
              )}
            </main>
          </div>
        </div>

        {/* Modals */}
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthSuccess={handleAuthSuccess}
          initialMode={authModalMode}
        />
        <MultiScheduleModal
          isOpen={multiModalOpen}
          onClose={() => setMultiModalOpen(false)}
          initialDate={selectedDate}
          onSubmitBatch={handleBatchAddTodo}
        />
        <TodoDetailModal
          isOpen={Boolean(selectedDetailTodo)}
          onClose={() => setSelectedDetailTodo(null)}
          todo={selectedDetailTodo}
          onSave={handleSaveDetail}
          onDelete={handleDelete}
          onToggle={handleDetailToggle}
        />
        <SettingsAndMyPageModal
          isOpen={settingsModalOpen}
          initialTab={settingsModalTab}
          onClose={() => setSettingsModalOpen(false)}
          user={user}
          onUserUpdated={handleUserUpdated}
          onLogout={handleLogout}
          onOpenAuth={handleOpenAuth}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onRefreshSchedules={() => loadSchedules(currentYearMonth)}
        />
      </div>
    )
  }

  // 2. 일반 웹 브라우저 & Electron 일반 창 모드
  return (
    <div className="min-h-screen bg-[#F5F4F0] dark:bg-[#111110] py-3 sm:py-6 px-4 sm:px-6 transition-colors duration-300">
      <div className="max-w-5xl mx-auto">
        {/* Electron일 경우 상단 위젯 바 표시 */}
        {isElectron && (
          <div className="mb-3 rounded-xl overflow-hidden border border-[#E6E4DD] dark:border-[#2A2926]">
            <DesktopWidgetBar
              isWidget={isWidget}
              widgetView={widgetView}
              isLocked={isLocked}
              onToggleLock={handleToggleLock}
              onToggleWidgetMode={handleToggleWidgetMode}
              onToggleViewType={handleToggleViewType}
              widgetOpacity={widgetOpacity}
              onChangeOpacity={handleChangeOpacity}
              onMinimizeToTray={handleMinimizeToTray}
              onClose={handleCloseApp}
              onOpenSettings={() => {
                setSettingsModalTab('settings')
                setSettingsModalOpen(true)
              }}
            />
          </div>
        )}

        {/* Top Navbar */}
        <Navbar
          user={user}
          onOpenAuth={handleOpenAuth}
          onLogout={handleLogout}
          onResetToday={handleResetToday}
          isTodaySelected={selectedDate === getToday()}
          onOpenSettings={handleOpenSettings}
          isDark={isDark}
          onToggleDark={handleToggleDarkMode}
          onOpenDownload={() => setDownloadModalOpen(true)}
        />

        {/* OAuth Error Alert */}
        {oauthError && (
          <div className="bg-[#FDF1EE] dark:bg-[#2F1D1B] border border-[#F5C6BE] dark:border-[#5C2B27] text-[#B93820] dark:text-[#F27B63] text-xs px-3.5 py-2.5 rounded-xl mb-4 flex items-center justify-between">
            <span className="font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{oauthError}</span>
            </span>
            <button
              type="button"
              onClick={() => setOauthError(null)}
              className="font-semibold ml-3 cursor-pointer hover:underline"
            >
              닫기
            </button>
          </div>
        )}

        {/* Database Connection Error */}
        {dbError && (
          <div className="bg-[#FAF3E8] dark:bg-[#2B2418] border border-[#EBD5B0] dark:border-[#4D3D22] text-[#9A6314] dark:text-[#E09B36] text-xs px-3.5 py-2.5 rounded-xl mb-4 flex items-center justify-between">
            <span className="font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{dbError}</span>
            </span>
            <button
              type="button"
              onClick={() => loadSchedules(currentYearMonth)}
              className="text-[#B93820] dark:text-[#F27B63] underline font-semibold ml-3 flex-shrink-0 cursor-pointer"
            >
              다시 시도
            </button>
          </div>
        )}

        {/* Two-Column Workspace on Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-[350px_1fr] lg:items-start gap-6">
          {/* Left Column: Selected Date Progress + Calendar + Daily Routines */}
          <aside className="lg:sticky lg:top-6 space-y-4">
            <Header
              selectedDate={selectedDate}
              totalCount={totalCount}
              completedCount={completedCount}
              progressPercent={progressPercent}
            />

            <CalendarView
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              currentYearMonth={currentYearMonth}
              onChangeYearMonth={setCurrentYearMonth}
              monthlyScheduleCounts={monthlyCounts}
              startOfWeek={settings.startOfWeek}
            />

            <DailyRoutinesPanel
              routines={dailyRoutines}
              targetDate={selectedDate}
              todayStr={getToday()}
              onAddRoutine={handleAddRoutine}
              onToggleRoutine={handleToggleRoutine}
              onDeleteRoutine={handleDeleteRoutine}
              onResetDate={handleResetRoutinesToday}
              variant="slim"
            />
          </aside>

          {/* Right Column: Quick Add + Filters + Todo List */}
          <div className="min-w-0">
            {/* Not Logged In Callout */}
            {!user && !authLoading && (
              <div className="bg-white dark:bg-[#1A1918] border border-[#E6E4DD] dark:border-[#2A2926] rounded-xl p-4 mb-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 text-left">
                  <div className="w-9 h-9 rounded-lg bg-[#FDF1EE] dark:bg-[#D94E34]/15 flex items-center justify-center flex-shrink-0 text-[#D94E34] dark:text-[#E65C40]">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm text-[#181715] dark:text-[#F3F1EC] tracking-tight">
                      개인 캘린더 동기화
                    </h3>
                    <p className="text-xs text-[#6B6860] dark:text-[#9C988E] mt-0.5">
                      로그인하면 모든 기기에서 일정을 안전하게 동기화할 수 있습니다.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenAuth('login')}
                  className="w-full sm:w-auto px-4 py-2 bg-[#181715] hover:bg-[#2E2C28] dark:bg-[#F3F1EC] dark:hover:bg-[#E2DFD7] text-white dark:text-[#181715] font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 flex-shrink-0 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>로그인</span>
                </button>
              </div>
            )}

            {/* Schedule Input */}
            <TodoInput
              onAdd={handleAddTodo}
              onOpenMulti={() => (user ? setMultiModalOpen(true) : handleOpenAuth('login'))}
              selectedDate={selectedDate}
              defaultPriority={settings.defaultPriority}
            />

            {/* Filters & Sorting */}
            <TodoFilter
              filter={filter}
              onFilterChange={setFilter}
              search={search}
              onSearchChange={setSearch}
              sortBy={sortBy}
              onSortChange={setSortBy}
              counts={{ total: totalCount, active: activeCount, completed: completedCount }}
            />

            {/* Selected Date Actions Header */}
            {user && totalCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleSelectAll}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      isAllSelected
                        ? 'bg-[#181715] dark:bg-[#F3F1EC] text-white dark:text-[#181715]'
                        : 'bg-white dark:bg-[#1A1918] text-[#57544D] dark:text-[#B5B1A8] border border-[#E6E4DD] dark:border-[#2A2926] hover:text-[#181715] dark:hover:text-[#F3F1EC]'
                    }`}
                    title={isAllSelected ? '모든 일정 선택 해제' : '모든 일정 선택'}
                  >
                    {isAllSelected ? (
                      <CheckSquare className="w-3.5 h-3.5" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                    <span>{isAllSelected ? '선택 해제' : '모두 선택'}</span>
                  </button>

                  {selectedIds.length > 0 ? (
                    <span className="text-[#B93820] dark:text-[#F27B63] font-semibold text-xs tabular-nums">
                      {selectedIds.length}개 선택됨
                    </span>
                  ) : (
                    <span className="text-[#8C8880] dark:text-[#7D7970] text-[11px] tabular-nums">
                      {completedCount} / {totalCount} 완료
                    </span>
                  )}
                </div>

                {selectedIds.length > 0 ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleBatchCompleteSelected(true)}
                      className="inline-flex items-center gap-1 text-xs text-[#1F7A54] dark:text-[#4BB88A] hover:bg-[#EDF6F1] dark:hover:bg-[#192820] px-2.5 py-1 rounded-lg border border-[#E6E4DD] dark:border-[#2A2926] bg-white dark:bg-[#1A1918] transition-colors cursor-pointer font-medium"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>완료</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBatchCompleteSelected(false)}
                      className="inline-flex items-center gap-1 text-xs text-[#57544D] dark:text-[#B5B1A8] hover:bg-[#F2F0EB] dark:hover:bg-[#242320] px-2.5 py-1 rounded-lg border border-[#E6E4DD] dark:border-[#2A2926] bg-white dark:bg-[#1A1918] transition-colors cursor-pointer font-medium"
                    >
                      <span>미완료</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleBatchDeleteSelected}
                      className="inline-flex items-center gap-1 text-xs text-[#C93B3B] dark:text-[#E86363] hover:bg-[#FDF1EE] dark:hover:bg-[#2F1D1B] px-2.5 py-1 rounded-lg border border-[#E6E4DD] dark:border-[#2A2926] bg-white dark:bg-[#1A1918] transition-colors cursor-pointer font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>삭제</span>
                    </button>
                  </div>
                ) : (
                  completedCount > 0 && (
                    <button
                      type="button"
                      onClick={handleClearCompleted}
                      className="inline-flex items-center gap-1 text-xs text-[#8C8880] hover:text-[#C93B3B] dark:hover:text-[#E86363] px-2 py-1 rounded-lg hover:bg-[#FDF1EE] dark:hover:bg-[#2F1D1B] transition-colors cursor-pointer"
                      title="완료된 항목 일괄 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>완료 삭제 ({completedCount})</span>
                    </button>
                  )
                )}
              </div>
            )}

            {/* Schedules List */}
            <main className="space-y-2">
              {!user ? (
                <div className="bg-white/60 dark:bg-[#1A1918]/60 border border-dashed border-[#D8D5CD] dark:border-[#2E2D2A] rounded-xl p-10 text-center">
                  <div className="mx-auto w-10 h-10 rounded-lg bg-[#F2F0EB] dark:bg-[#242320] flex items-center justify-center text-[#6B6860] dark:text-[#9C988E] mb-3">
                    <Lock className="w-5 h-5" />
                  </div>
                  <p className="text-[#181715] dark:text-[#F3F1EC] font-semibold text-sm mb-1">
                    로그인이 필요합니다
                  </p>
                  <p className="text-[#6B6860] dark:text-[#9C988E] text-xs mb-4">
                    로그인 후 나만의 일정을 등록하고 관리해보세요.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenAuth('login')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D94E34] hover:bg-[#C23E25] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>로그인하기</span>
                  </button>
                </div>
              ) : sortedTodos.length === 0 ? (
                <div className="bg-white/60 dark:bg-[#1A1918]/60 border border-dashed border-[#D8D5CD] dark:border-[#2E2D2A] rounded-xl p-10 text-center">
                  <p className="text-[#6B6860] dark:text-[#9C988E] font-medium text-sm">
                    {search
                      ? `'${search}' 검색 결과가 없습니다.`
                      : `${selectedDate}에 등록된 일정이 없습니다.`}
                  </p>
                </div>
              ) : (
                sortedTodos.map((todo, index) => (
                  <TodoItem
                    key={todo.id}
                    index={index}
                    todo={{
                      id: todo.id,
                      title: todo.title,
                      text: todo.title || todo.text,
                      description: todo.description,
                      completed: todo.completed,
                      priority: todo.priority,
                      date: todo.date,
                      createdAt: todo.date,
                    }}
                    onToggle={handleToggle}
                    onDelete={handleDelete}
                    onEdit={handleEdit}
                    onOpenDetail={handleOpenDetail}
                    isDraggable={Boolean(user)}
                    onDragStart={handleDragStart}
                    onDragOverItem={handleDragOverItem}
                    onDragLeaveItem={handleDragLeaveItem}
                    onDragEnd={handleDragEnd}
                    onDrop={handleDrop}
                    isDragging={draggedIndex === index}
                    isDragOver={dragOverInfo?.index === index && draggedIndex !== index}
                    dragOverPosition={dragOverInfo?.index === index ? dragOverInfo?.position : null}
                    isSelected={selectedIds.includes(todo.id)}
                    onSelect={handleToggleSelect}
                  />
                ))
              )}
            </main>

            {user && completedCount > 0 && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={handleClearCompleted}
                  className="inline-flex items-center gap-1.5 text-xs text-[#6B6860] dark:text-[#9C988E] hover:text-[#C93B3B] dark:hover:text-[#E86363] hover:bg-[#FDF1EE] dark:hover:bg-[#2F1D1B] px-3 py-1.5 rounded-lg border border-[#E6E4DD] dark:border-[#2A2926] transition-colors cursor-pointer bg-white dark:bg-[#1A1918]"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>완료 항목 삭제 ({completedCount})</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-10 pt-5 border-t border-[#E6E4DD] dark:border-[#262523] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#8C8880] dark:text-[#7D7970] pb-6">
          <span className="font-semibold text-[#57544D] dark:text-[#B5B1A8]">DailyMate</span>
          <span>© {new Date().getFullYear()} DailyMate</span>
        </footer>

        {/* Auth Modal (Login / Sign Up / Social) */}
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthSuccess={handleAuthSuccess}
          initialMode={authModalMode}
        />

        {/* Multi / Recurring Schedule Modal */}
        <MultiScheduleModal
          isOpen={multiModalOpen}
          onClose={() => setMultiModalOpen(false)}
          initialDate={selectedDate}
          onSubmitBatch={handleBatchAddTodo}
        />

        {/* Schedule Detail & Memo Modal */}
        <TodoDetailModal
          isOpen={Boolean(selectedDetailTodo)}
          onClose={() => setSelectedDetailTodo(null)}
          todo={selectedDetailTodo}
          onSave={handleSaveDetail}
          onDelete={handleDelete}
          onToggle={handleDetailToggle}
        />

        {/* Settings & MyPage Modal */}
        <SettingsAndMyPageModal
          isOpen={settingsModalOpen}
          initialTab={settingsModalTab}
          onClose={() => setSettingsModalOpen(false)}
          user={user}
          onUserUpdated={handleUserUpdated}
          onLogout={handleLogout}
          onOpenAuth={handleOpenAuth}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onRefreshSchedules={() => loadSchedules(currentYearMonth)}
        />

        {/* Windows Desktop Widget Download Modal */}
        <AppDownloadModal
          isOpen={downloadModalOpen}
          onClose={() => setDownloadModalOpen(false)}
        />
      </div>
    </div>
  )
}
