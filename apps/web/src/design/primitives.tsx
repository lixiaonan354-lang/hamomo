import { useCalm } from './motion'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useCopy } from '../i18n'

type SurfaceProps = { children: ReactNode; className?: string }
export function GlassSurface({ children, className = '' }: SurfaceProps) {
  return <section className={'glass ' + className}>{children}</section>
}
export function SpringCard({
  children,
  className = '',
  onClick,
  disabled = false,
}: { onClick: () => void; disabled?: boolean } & SurfaceProps) {
  const calm = useCalm()
  return (
    <motion.button
      className={'spring-card ' + className}
      onClick={onClick}
      disabled={disabled}
      whileHover={calm || disabled ? undefined : { y: -3 }}
      whileTap={calm || disabled ? undefined : { scale: 0.98 }}
      transition={{ type: 'spring', damping: 24, stiffness: 380 }}
    >
      {children}
    </motion.button>
  )
}
export function FluidTabs<T extends string>({
  items,
  value,
  onChange,
  label,
  className = '',
}: {
  items: ReadonlyArray<{ value: T; label: ReactNode }>
  value: T
  onChange: (value: T) => void
  label: string
  className?: string
}) {
  const layout = useId()
  const calm = useCalm()
  return (
    <div className={'tabs ' + className} role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          aria-pressed={item.value === value}
          onClick={() => onChange(item.value)}
        >
          {item.value === value && (
            <motion.span
              aria-hidden
              className="tab-highlight"
              layoutId={layout}
              layoutDependency={value}
              transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 440, damping: 37 }}
            />
          )}
          <span className="tab-label">{item.label}</span>
        </button>
      ))}
    </div>
  )
}
export function DynamicStatusPill({
  children,
  active = false,
}: {
  children?: ReactNode
  active?: boolean
}) {
  const { t } = useCopy()
  const calm = useCalm()
  return (
    <motion.div
      layout={calm ? false : 'size'}
      initial={active && !calm ? { opacity: 0, scale: 0.9, y: -4 } : false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
      className={'status-pill ' + (active ? 'active' : '')}
      role="status"
    >
      <span className="status-dot" />
      {children ?? t('ready')}
    </motion.div>
  )
}
export function Dialog({
  title,
  children,
  onClose,
  drawer = false,
  className = '',
}: {
  title: ReactNode
  children: ReactNode
  onClose: () => void
  drawer?: boolean
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const { t } = useCopy()
  useEffect(() => {
    const element = ref.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={'dialog ' + (drawer ? 'drawer ' : '') + className}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.currentTarget === e.target) onClose()
      }}
    >
      <div className="dialog-inner">
        <div className="row spread dialog-head">
          <h2 id={id}>{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label={t('close')}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
