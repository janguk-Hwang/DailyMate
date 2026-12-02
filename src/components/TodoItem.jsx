import { useState, useEffect } from 'react'
import { CheckCircle2, Circle, Trash2, Pencil, Check, X, GripVertical, FileText, Square, CheckSquare } from 'lucide-react'

export default function TodoItem({
  todo,
  index,
  onToggle,
  onDelete,
  onEdit,
  onOpenDetail,
  isDraggable = true,
  onDragStart,
  onDragOverItem,
  onDragLeaveItem,
  onDragEnd,
  onDrop,
  isDragging = false,
  isDragOver = false,
  dragOverPosition = null,
  isSelected = false,
  onSelect,
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [editText, setEditText] = useState(todo.text)
  const [editPriority, setEditPriority] = useState(todo.priority || 'medium')

  useEffect(() => {
    if (!isEditing) {
      setEditText(todo.text)
      setEditPriority(todo.priority || 'medium')
    }
  }, [todo.text, todo.priority, isEditing])

  const handleStartEdit = () => {
    setEditText(todo.text)
    setEditPriority(todo.priority || 'medium')
    setIsEditing(true)
  }

  const handleSave = () => {
    const trimmed = editText.trim()
    if (!trimmed) return
    onEdit(todo.id, trimmed, editPriority)
    setIsEditing(false)
  }

  const handleCancel = () => {
    setEditText(todo.text)
    setEditPriority(todo.priority || 'medium')
    setIsEditing(false)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    if (!isDraggable || isDragging) return
    const rect = e.currentTarget.getBoundingClientRect()
    const offset = e.clientY - rect.top
    const position = offset < rect.height / 2 ? 'top' : 'bottom'
    onDragOverItem && onDragOverItem(index, position)
  }

  const handleDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      onDragLeaveItem && onDragLeaveItem(index)
    }
  }

  const handleDropInternal = (e) => {
    e.preventDefault()
    if (!isDraggable || isDragging) return
    const rect = e.currentTarget.getBoundingClientRect()
    const offset = e.clientY - rect.top
    const position = offset < rect.height / 2 ? 'top' : 'bottom'
    onDrop && onDrop(index, position)
  }

  const getPriorityBadge = (p) => {
    switch (p) {
      case 'high':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#FDF1EE] dark:bg-[#2F1D1B] text-[#B93820] dark:text-[#F27B63]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C93B3B]" />
            높음
          </span>
        )
      case 'medium':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#FAF3E8] dark:bg-[#2B2418] text-[#9A6314] dark:text-[#E09B36]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D9822B]" />
            보통
          </span>
        )
      case 'low':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#EDF6F1] dark:bg-[#192820] text-[#1F7A54] dark:text-[#4BB88A]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2D8A5E]" />
            낮음
          </span>
        )
      default:
        return null
    }
  }

  return (
    <div
      draggable={!isEditing && isDraggable}
      onDragStart={(e) => onDragStart && onDragStart(index, e)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDragEnd={onDragEnd}
      onDrop={handleDropInternal}
      className={`relative transition-all duration-150 ${
        isDragging ? 'opacity-30 scale-[0.99]' : ''
      }`}
    >
      {/* Top Insertion Line */}
      {isDragOver && dragOverPosition === 'top' && (
        <div className="py-1 -my-0.5">
          <div className="h-0.5 bg-[#D94E34] rounded-full flex items-center">
            <div className="w-2 h-2 rounded-full bg-[#D94E34] -ml-0.5" />
          </div>
        </div>
      )}

      {/* Todo Row */}
      <div
        className={`group flex items-center gap-2 sm:gap-2.5 px-3 py-2.5 sm:px-3.5 sm:py-3 rounded-xl border transition-colors select-none ${
          isDragging
            ? 'border-dashed border-[#D94E34]/50 bg-[#FAF9F6] dark:bg-[#1E1D1B]'
            : isSelected
            ? 'border-[#D94E34]/60 bg-[#FDF1EE]/50 dark:bg-[#D94E34]/10'
            : todo.completed
            ? 'bg-[#FAF9F6] dark:bg-[#161514] border-[#ECEAE3] dark:border-[#242320] opacity-75'
            : 'bg-white dark:bg-[#1A1918] border-[#E6E4DD] dark:border-[#2A2926] shadow-[0_1px_2px_rgba(24,23,21,0.03)] hover:border-[#D4D0C7] dark:hover:border-[#3A3834]'
        }`}
      >
        {/* Selection Checkbox */}
        {onSelect && !isEditing ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelect(todo.id)
            }}
            title={isSelected ? '선택 해제' : '선택'}
            className="w-5 h-6 flex items-center justify-center text-[#C5C1B8] hover:text-[#D94E34] dark:text-[#4A4842] dark:hover:text-[#E65C40] cursor-pointer transition-colors focus:outline-none flex-shrink-0"
          >
            {isSelected ? (
              <CheckSquare className="w-4 h-4 text-[#D94E34] dark:text-[#E65C40]" />
            ) : (
              <Square className="w-4 h-4" />
            )}
          </button>
        ) : null}

        {/* Drag Handle */}
        {isDraggable && !isEditing ? (
          <div
            title="끌어서 순서 변경"
            className="text-[#D0CDC5] dark:text-[#3A3834] group-hover:text-[#9A968E] dark:group-hover:text-[#6E6B63] w-4 h-6 flex items-center justify-center -ml-1 cursor-grab active:cursor-grabbing transition-colors flex-shrink-0"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </div>
        ) : null}

        {/* Completion Toggle */}
        <button
          type="button"
          onClick={() => onToggle(todo.id)}
          className="w-6 h-6 flex items-center justify-center text-[#A8A49B] hover:text-[#D94E34] dark:text-[#6E6B63] dark:hover:text-[#E65C40] transition-colors focus:outline-none flex-shrink-0 cursor-pointer"
          aria-label={todo.completed ? '미완료로 변경' : '완료로 변경'}
        >
          {todo.completed ? (
            <CheckCircle2 className="w-4.5 h-4.5 text-[#1F7A54] dark:text-[#34A877]" />
          ) : (
            <Circle className="w-4.5 h-4.5" />
          )}
        </button>

        {/* Content / Edit Form */}
        <div className="flex-1 min-w-0 pr-1">
          {isEditing ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
              <input
                type="text"
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave()
                  if (e.key === 'Escape') handleCancel()
                }}
                autoFocus
                className="flex-1 min-w-0 px-2.5 py-1.5 text-sm border border-[#D94E34] rounded-lg focus:outline-none bg-white dark:bg-[#141312] text-[#181715] dark:text-[#F3F1EC]"
              />
              <div className="flex items-center gap-1 flex-shrink-0">
                <select
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value)}
                  className="px-2 py-1.5 text-xs font-medium border border-[#E6E4DD] dark:border-[#2E2D2A] rounded-lg bg-white dark:bg-[#1A1918] text-[#181715] dark:text-[#F3F1EC] focus:outline-none cursor-pointer"
                >
                  <option value="high">높음</option>
                  <option value="medium">보통</option>
                  <option value="low">낮음</option>
                </select>
                <button
                  type="button"
                  onClick={handleSave}
                  className="w-7 h-7 flex items-center justify-center text-[#1F7A54] hover:bg-[#EDF6F1] dark:hover:bg-[#192820] rounded-lg transition-colors cursor-pointer"
                  title="저장"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="w-7 h-7 flex items-center justify-center text-[#8C8880] hover:bg-[#F2F0EB] dark:hover:bg-[#242320] rounded-lg transition-colors cursor-pointer"
                  title="취소"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div
              className="overflow-hidden cursor-pointer group/text"
              onClick={() => onOpenDetail && onOpenDetail(todo)}
            >
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`text-sm font-medium transition-colors break-words leading-snug group-hover/text:text-[#B93820] dark:group-hover/text:text-[#F27B63] ${
                    todo.completed
                      ? 'line-through text-[#9A968E] dark:text-[#6E6B63]'
                      : 'text-[#181715] dark:text-[#F3F1EC]'
                  }`}
                >
                  {todo.text}
                </span>
                {getPriorityBadge(todo.priority)}
                {todo.description && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#F2F0EB] dark:bg-[#242320] text-[#6B6860] dark:text-[#9C988E]"
                    title="메모 있음"
                  >
                    <FileText className="w-2.5 h-2.5" />
                    <span>메모</span>
                  </span>
                )}
              </div>
              {todo.description && (
                <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E] mt-0.5 line-clamp-1">
                  {todo.description}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        {!isEditing && (
          <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex-shrink-0">
            <button
              type="button"
              onClick={() => (onOpenDetail ? onOpenDetail(todo) : handleStartEdit())}
              className="w-7 h-7 flex items-center justify-center text-[#8C8880] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#F2F0EB] dark:hover:bg-[#242320] rounded-lg transition-colors cursor-pointer"
              title="상세 보기 및 수정"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(todo.id)}
              className="w-7 h-7 flex items-center justify-center text-[#8C8880] hover:text-[#C93B3B] dark:hover:text-[#E86363] hover:bg-[#FDF1EE] dark:hover:bg-[#2F1D1B] rounded-lg transition-colors cursor-pointer"
              title="삭제"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Bottom Insertion Line */}
      {isDragOver && dragOverPosition === 'bottom' && (
        <div className="py-1 -my-0.5">
          <div className="h-0.5 bg-[#D94E34] rounded-full flex items-center">
            <div className="w-2 h-2 rounded-full bg-[#D94E34] -ml-0.5" />
          </div>
        </div>
      )}
    </div>
  )
}
