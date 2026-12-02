import { useState, useEffect, useRef } from 'react'
import {
  X,
  Calendar,
  CheckCircle2,
  Circle,
  Trash2,
  Check,
  FileText,
} from 'lucide-react'

const PRIORITIES = [
  { value: 'high', label: '높음', dot: 'bg-[#C93B3B]' },
  { value: 'medium', label: '보통', dot: 'bg-[#D9822B]' },
  { value: 'low', label: '낮음', dot: 'bg-[#2D8A5E]' },
]

export default function TodoDetailModal({
  isOpen,
  onClose,
  todo,
  onSave,
  onDelete,
  onToggle,
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState('medium')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (todo && isOpen) {
      setTitle(todo.title || todo.text || '')
      setDescription(todo.description || '')
      setPriority(todo.priority || 'medium')
    }
  }, [todo, isOpen])

  const backdropMouseDownRef = useRef(false)
  const backdropMouseUpRef = useRef(false)

  useEffect(() => {
    if (!isOpen) return
    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = originalOverflow
    }
  }, [isOpen])

  if (!isOpen || !todo) return null

  const handleSave = async (e) => {
    e?.preventDefault()
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      alert('일정 제목을 입력해주세요.')
      return
    }

    try {
      setIsSaving(true)
      await onSave(todo.id, {
        title: trimmedTitle,
        description: description.trim(),
        priority,
      })
      onClose()
    } catch (err) {
      alert(err.message || '일정 수정에 실패했습니다.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm(`'${todo.title || todo.text}' 일정을 삭제하시겠습니까?`)) return
    try {
      await onDelete(todo.id)
      onClose()
    } catch (err) {
      alert(err.message || '일정 삭제 실패')
    }
  }

  const formattedDate = (() => {
    try {
      const dStr = todo.date || todo.createdAt
      if (!dStr) return ''
      const [y, m, d] = dStr.split('-').map(Number)
      const dateObj = new Date(y, m - 1, d)
      return dateObj.toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'short',
      })
    } catch {
      return todo.date || todo.createdAt || ''
    }
  })()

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-black/50 backdrop-blur-xs"
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
      onClick={handleBackdropClick}
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-[#1A1918] rounded-xl shadow-2xl border border-[#E6E4DD] dark:border-[#2A2926] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E6E4DD] dark:border-[#2A2926] flex items-center justify-between flex-shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#D94E34] dark:text-[#E65C40]" />
              <h2 className="text-sm sm:text-base font-bold text-[#181715] dark:text-[#F3F1EC] tracking-tight">
                일정 상세
              </h2>
            </div>
            <div className="flex items-center gap-2 mt-1.5 text-xs">
              <span className="inline-flex items-center gap-1 text-[#6B6860] dark:text-[#9C988E]">
                <Calendar className="w-3.5 h-3.5" />
                <span>{formattedDate}</span>
              </span>
              <span className="text-[#D0CDC5] dark:text-[#3A3834]">·</span>
              <button
                type="button"
                onClick={() => onToggle && onToggle(todo.id)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  todo.completed
                    ? 'bg-[#EDF6F1] dark:bg-[#192820] text-[#1F7A54] dark:text-[#4BB88A]'
                    : 'bg-[#F2F0EB] dark:bg-[#242320] text-[#57544D] dark:text-[#B5B1A8] hover:text-[#181715] dark:hover:text-[#F3F1EC]'
                }`}
              >
                {todo.completed ? (
                  <>
                    <CheckCircle2 className="w-3 h-3" />
                    <span>완료됨</span>
                  </>
                ) : (
                  <>
                    <Circle className="w-3 h-3" />
                    <span>진행 중</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#8C8880] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#F2F0EB] dark:hover:bg-[#242320] transition-colors cursor-pointer"
            title="닫기 (ESC)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto flex-1">
          <div>
            <label className="block text-xs font-semibold text-[#181715] dark:text-[#F3F1EC] mb-1.5">
              제목 <span className="text-[#D94E34]">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="일정 제목을 입력하세요"
              className="w-full px-3.5 py-2 bg-[#FAF9F6] dark:bg-[#141312] border border-[#E6E4DD] dark:border-[#2E2D2A] rounded-lg text-sm focus:outline-none focus:border-[#D94E34] dark:focus:border-[#E65C40] focus:bg-white dark:focus:bg-[#1A1918] transition-colors font-medium text-[#181715] dark:text-[#F3F1EC]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#181715] dark:text-[#F3F1EC] mb-1.5">
              우선순위
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PRIORITIES.map((p) => {
                const active = priority === p.value
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setPriority(p.value)}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#181715] dark:bg-[#F3F1EC] border-transparent text-white dark:text-[#181715]'
                        : 'bg-[#FAF9F6] dark:bg-[#141312] border-[#E6E4DD] dark:border-[#2A2926] text-[#57544D] dark:text-[#B5B1A8] hover:bg-[#F2F0EB] dark:hover:bg-[#22211F]'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${p.dot}`} />
                    <span>{p.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[#181715] dark:text-[#F3F1EC]">
                메모
              </label>
              <span className="text-[11px] text-[#8C8880] dark:text-[#7D7970] tabular-nums">
                {description.length}자
              </span>
            </div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="준비물, 장소, 링크, 세부 내용을 메모해보세요"
              rows={6}
              className="w-full px-3.5 py-2.5 bg-[#FAF9F6] dark:bg-[#141312] border border-[#E6E4DD] dark:border-[#2E2D2A] rounded-lg text-xs sm:text-sm focus:outline-none focus:border-[#D94E34] dark:focus:border-[#E65C40] focus:bg-white dark:focus:bg-[#1A1918] transition-colors text-[#181715] dark:text-[#F3F1EC] resize-none leading-relaxed"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#FAF9F6] dark:bg-[#141312] border-t border-[#E6E4DD] dark:border-[#2A2926] flex items-center justify-between gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#C93B3B] dark:text-[#E86363] hover:bg-[#FDF1EE] dark:hover:bg-[#2F1D1B] rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>삭제</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium text-[#57544D] dark:text-[#B5B1A8] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#EAE7E0] dark:hover:bg-[#242320] rounded-lg transition-colors cursor-pointer"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || !title.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#D94E34] hover:bg-[#C23E25] disabled:opacity-40 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isSaving ? '저장 중...' : '저장'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
