import React from 'react'
import { X, Monitor, Download, CheckCircle, RefreshCw, Layers } from 'lucide-react'

export default function AppDownloadModal({ isOpen, onClose }) {
  if (!isOpen) return null

  const handleDownload = () => {
    const link = document.createElement('a')
    link.href = 'https://github.com/janguk-Hwang/DailyMate/releases/latest/download/DailyMate-Setup.exe'
    link.download = 'DailyMate-Setup.exe'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#1A1918] rounded-xl shadow-2xl border border-[#E6E4DD] dark:border-[#2A2926] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#E6E4DD] dark:border-[#2A2926] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#F2F0EB] dark:bg-[#262523] text-[#181715] dark:text-[#F3F1EC] flex items-center justify-center">
              <Monitor className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#181715] dark:text-[#F3F1EC]">
                DailyMate 바탕화면 위젯
              </h3>
              <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E]">
                Windows 전용 데스크톱 앱
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#8C8880] hover:text-[#181715] dark:hover:text-[#F3F1EC] hover:bg-[#F2F0EB] dark:hover:bg-[#242320] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 space-y-4">
          <p className="text-xs text-[#57544D] dark:text-[#B5B1A8] leading-relaxed bg-[#FAF9F6] dark:bg-[#141312] border border-[#E6E4DD] dark:border-[#2A2926] rounded-lg p-3.5">
            브라우저를 열지 않아도 <strong className="text-[#181715] dark:text-[#F3F1EC]">바탕화면에서 바로 일정을 확인하고 관리</strong>할 수 있습니다. 웹에서 등록한 일정과 실시간으로 동기화됩니다.
          </p>

          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-[#F2F0EB] dark:bg-[#242320] text-[#1F7A54] dark:text-[#4BB88A] flex items-center justify-center flex-shrink-0 mt-0.5">
                <RefreshCw className="w-3.5 h-3.5" />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-[#181715] dark:text-[#F3F1EC]">실시간 양방향 동기화</h4>
                <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E] mt-0.5">
                  웹 또는 위젯 어디서든 일정을 추가·수정하면 즉시 반영됩니다.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-[#F2F0EB] dark:bg-[#242320] text-[#D94E34] dark:text-[#E65C40] flex items-center justify-center flex-shrink-0 mt-0.5">
                <Layers className="w-3.5 h-3.5" />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-[#181715] dark:text-[#F3F1EC]">반투명 바탕화면 위젯</h4>
                <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E] mt-0.5">
                  테두리 없는 투명 창으로 바탕화면 원하는 위치에 고정할 수 있습니다.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-[#F2F0EB] dark:bg-[#242320] text-[#57544D] dark:text-[#B5B1A8] flex items-center justify-center flex-shrink-0 mt-0.5">
                <CheckCircle className="w-3.5 h-3.5" />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-[#181715] dark:text-[#F3F1EC]">시작 프로그램 &amp; 트레이 지원</h4>
                <p className="text-[11px] text-[#6B6860] dark:text-[#9C988E] mt-0.5">
                  PC 부팅 시 자동 실행되며 시스템 트레이에서 간편하게 제어합니다.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={handleDownload}
              className="w-full py-2.5 px-4 bg-[#181715] hover:bg-[#2E2C28] dark:bg-[#F3F1EC] dark:hover:bg-[#E2DFD7] text-white dark:text-[#181715] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Windows 설치 파일 다운로드 (.exe)</span>
            </button>
            <p className="text-[10px] text-center text-[#8C8880] dark:text-[#7D7970] mt-2">
              Windows 10 / 11 64-bit 지원 · 기존 설치 시 자동 덮어쓰기 및 자동 업데이트 지원
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
