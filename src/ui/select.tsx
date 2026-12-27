import { createElement, useLayoutEffect, useRef, type ComponentProps } from 'react'

// A customizable native select normally puts the selected text in an anonymous
// box which cannot be ellipsized. Its inert first child lets us constrain just
// that text. Older Chrome keeps its own renderer and native picker.
type Props = ComponentProps<'select'> & { triggerText?: string }

export function Select({ children, triggerText, ...props }: Props) {
  const value = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    // Chromium clones an option on selection, but can keep an old clone
    // when its text changes in place (language switch or category rename).
    const current = value.current
    if (!current) return
    const text = triggerText ?? current.closest('select')?.selectedOptions[0]?.textContent ?? ''
    if (current.textContent !== text) current.textContent = text
  })
  return (
    <select {...props}>
      {typeof window !== 'undefined' && 'HTMLSelectedContentElement' in window && (
        <button className="ui-selected" type="button" aria-hidden tabIndex={-1} disabled={props.disabled}>
          {createElement('selectedcontent', { ref: value })}
        </button>
      )}
      {children}
    </select>
  )
}
