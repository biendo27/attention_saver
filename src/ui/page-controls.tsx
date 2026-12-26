import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Language } from '../core/contracts'

export function PageControls({
  language,
  start,
  total,
  size,
  turn,
}: {
  language: Language
  start: number
  total: number
  size: number
  turn: (offset: number) => void
}) {
  const vi = language === 'vi'
  const end = Math.min(start + size, total)
  return (
    <div className="page-controls">
      {total > size && (
        <button
          type="button"
          aria-label={vi ? 'Trang trước' : 'Previous page'}
          disabled={!start}
          onClick={() => turn(start - size)}
        >
          <ChevronLeft aria-hidden />
        </button>
      )}
      <span role="status">
        {total ? start + 1 + '–' + end + ' / ' + total : vi ? 'Không có kết quả' : 'No matches'}
      </span>
      {total > size && (
        <button
          type="button"
          aria-label={vi ? 'Trang tiếp' : 'Next page'}
          disabled={end >= total}
          onClick={() => turn(end)}
        >
          <ChevronRight aria-hidden />
        </button>
      )}
    </div>
  )
}
