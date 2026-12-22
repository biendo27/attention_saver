import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import type { Translate } from './labels'
import type { Panel } from './shortcuts'
import { usePanelPlacement } from './panel-placement'

type Props = {
  panel: Panel
  parent: Panel | null
  show: (next: Panel | null) => void
  onBack?: () => void
  t: Translate
  children: ReactNode
}

export function PanelWindow({ panel, parent, show, onBack, t, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const wide = panel === 'feeds' || panel === 'quotes'
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  useLayoutEffect(() => {
    const node = dialog.current!
    node.scrollTop = 0
    const initial = panel === 'weather' ? '[name="query"]' : '[data-initial]'
    const target = node.querySelector<HTMLElement>(initial) ?? node.querySelector<HTMLElement>('h2')
    target?.focus()
  }, [panel])
  usePanelPlacement(dialog, panel)
  return (
    <dialog
      ref={dialog}
      className={'ad-dialog ' + (wide ? 'ad-wide' : '')}
      data-panel={panel}
      data-edge={
        parent === 'tools' || panel === 'links' || panel === 'tools'
          ? 'top-left'
          : panel === 'weather' || panel === 'stats'
            ? 'top-right'
            : panel === 'settings'
              ? 'left'
              : 'right'
      }
      aria-label={t(panel)}
      onCancel={(event) => {
        event.preventDefault()
        show(null)
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) show(null)
      }}
    >
      <section>
        {panel !== 'tools' && (
          <div className="ad-bar">
            {parent && (
              <button
                title={t('back')}
                aria-label={t('back')}
                onClick={() => (onBack ? onBack() : show(parent))}
              >
                <ArrowLeft />
              </button>
            )}
            {wide ? (
              <div className="ad-pages">
                {(['feeds', 'quotes'] as const).map((page) => (
                  <button
                    key={page}
                    aria-pressed={panel === page}
                    data-initial={panel === page || undefined}
                    onClick={() => show(page)}
                  >
                    {t(page === 'feeds' ? 'filters' : 'quotes')}
                  </button>
                ))}
              </div>
            ) : (
              <h2 tabIndex={-1}>{t(panel)}</h2>
            )}
            <button title={t('close')} aria-label={t('close')} onClick={() => show(null)}>
              <X />
            </button>
          </div>
        )}
        {children}
      </section>
    </dialog>
  )
}
