// Бірыңғай Ayala AI дизайн жүйесі:
// Нақты Ayala көмекші бейнелері (Білгір, Сезім, Сергек, Ayala), дашборд карточкалары,
// таза мазмұн блоктары (SectionBlock), статус бейдждері (StatusPill), статистика (StatCard) және артқа жолағы (PageBackBar).
import { isValidElement } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { uiSound } from '../lib/fx'

const MASCOT_SRC = {
  study: { src: '/robots/study.webp', alt: 'Білгір — оқу көмекшісі', bg: 'linear-gradient(135deg, #1673D6 0%, #48C6FF 100%)' },
  psy: { src: '/robots/psy.webp', alt: 'Сезім — қолдау көмекшісі', bg: 'linear-gradient(135deg, #2B9BF4 0%, #7CCFFF 100%)' },
  sport: { src: '/robots/sport.webp', alt: 'Сергек — сергіту көмекшісі', bg: 'linear-gradient(135deg, #0EA5A4 0%, #38D4B8 100%)' },
  brand: { src: '/logo-mark.png', alt: 'Ayala AI көмекшісі', bg: 'linear-gradient(135deg, #1673D6 0%, #2B9BF4 55%, #56CEFF 100%)' },
}

export function AyalaMascot({ kind = 'brand', size = 'md', className = '' }) {
  const m = MASCOT_SRC[kind] || MASCOT_SRC.brand
  const dims = {
    sm: 'w-12 h-12 rounded-[15px] p-1',
    md: 'w-16 h-16 sm:w-[76px] sm:h-[76px] rounded-[22px] p-1.5',
    lg: 'w-20 h-20 sm:w-24 sm:h-24 rounded-[26px] p-2',
  }[size] || 'w-16 h-16 rounded-[22px] p-1.5'

  return (
    <div
      className={`${dims} shrink-0 grid place-items-center shadow-[0_14px_28px_-14px_rgba(22,115,214,0.65)] ring-2 ring-white/85 overflow-hidden ${className}`}
      style={{ background: m.bg }}
    >
      <img
        src={m.src}
        alt={m.alt}
        className="w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(15,37,55,0.22)]"
        loading="eager"
      />
    </div>
  )
}

function renderIcon(icon, props) {
  if (!icon) return null
  if (isValidElement(icon)) return icon
  const Comp = icon
  return <Comp {...props} />
}

export function StatusPill({ tone = 'blue', icon = null, children, className = '' }) {
  const styles = {
    blue: 'bg-[#E3F3FF] text-[#0E4F96] border-[#B4DCFF]',
    emerald: 'bg-[#E6FAF0] text-[#0E6A43] border-[#A7E6C7]',
    amber: 'bg-[#FFF5DF] text-[#8A4F00] border-[#FAD58A]',
    rose: 'bg-[#FDECEF] text-[#B6223C] border-[#F5B8C2]',
    violet: 'bg-[#F1ECFC] text-[#5B3FA6] border-[#D4C5F5]',
    slate: 'bg-[#EFF5FA] text-[#355166] border-[#D4E3F0]',
    solid: 'text-white border-transparent',
  }[tone] || 'bg-[#E3F3FF] text-[#0E4F96] border-[#B4DCFF]'

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border whitespace-nowrap ${styles} ${className}`}
      style={tone === 'solid' ? { background: 'var(--ayala-grad)' } : undefined}
    >
      {renderIcon(icon, { size: 13, strokeWidth: 2.3 })}
      <span>{children}</span>
    </span>
  )
}

export function StatCard({ label, value, sub = '', tone = 'blue' }) {
  const toneCls = {
    blue: 'bg-[#F0F8FF] border-[#C5E2FA] text-[#0E4F96]',
    emerald: 'bg-[#EAFBF2] border-[#ADE7CA] text-[#0E6A43]',
    amber: 'bg-[#FFF7E6] border-[#FCD992] text-[#8A4F00]',
    violet: 'bg-[#F4F0FD] border-[#D9CCF8] text-[#5B3FA6]',
    white: 'bg-white border-[var(--border)] text-[var(--ink)]',
  }[tone] || 'bg-white border-[var(--border)] text-[var(--ink)]'

  return (
    <div className={`rounded-[20px] border-[1.5px] p-4 shadow-xs space-y-1 ${toneCls}`}>
      <div className="text-xs font-extrabold opacity-80">{label}</div>
      <div className="text-xl sm:text-2xl font-extrabold tabular-nums leading-tight">{value}</div>
      {sub && <div className="text-xs font-semibold opacity-80 leading-snug">{sub}</div>}
    </div>
  )
}

export function SectionBlock({
  title,
  subtitle = '',
  icon = null,
  badge = null,
  right = null,
  children,
  className = '',
  tone = 'white', // white | soft | accent | tint
}) {
  const bg = {
    white: 'bg-white border-[var(--border)]',
    soft: 'bg-[var(--surface-raised)] border-[var(--border)]',
    accent: 'bg-gradient-to-br from-[#F0F8FF] to-white border-[var(--border-strong)]',
    tint: 'bg-[#EFF8FF] border-[#BFDBFE]',
  }[tone] || 'bg-white border-[var(--border)]'

  return (
    <section className={`rounded-[24px] border-[1.5px] p-5 sm:p-6 shadow-[var(--shadow-1)] space-y-4 ${bg} ${className}`}>
      {(title || right || badge) && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {icon && (
              <div className="w-10 h-10 rounded-[14px] bg-[var(--primary-soft)] text-[var(--primary)] grid place-items-center shrink-0 mt-0.5">
                {renderIcon(icon, { size: 20, strokeWidth: 2.2 })}
              </div>
            )}
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                {title && <h2 className="text-lg sm:text-[19px] font-extrabold text-[var(--ink)] tracking-tight leading-snug">{title}</h2>}
                {badge}
              </div>
              {subtitle && <p className="text-[14.5px] text-[var(--muted)] leading-snug">{subtitle}</p>}
            </div>
          </div>
          {right && <div className="flex items-center gap-2 flex-wrap shrink-0">{right}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function RoleDashboardHero({ badge, title, subtitle, mascot = 'brand', stats = [], action = null }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="relative overflow-hidden rounded-[28px] bg-white border-[1.5px] border-[var(--border)] p-5 sm:p-7 shadow-[var(--shadow-2)]"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-12 -top-20 w-72 h-72 rounded-full opacity-50"
        style={{ background: 'radial-gradient(circle, #5CC8FF 0%, rgba(92,200,255,0) 72%)' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-16 -bottom-24 w-60 h-60 rounded-full opacity-30"
        style={{ background: 'radial-gradient(circle, #2B9BF4 0%, rgba(43,155,244,0) 70%)' }}
      />
      <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
          <AyalaMascot kind={mascot} size="md" />
          <div className="min-w-0 flex-1 space-y-1.5">
            {badge && <StatusPill tone="blue">{badge}</StatusPill>}
            <h1 className="text-[22px] sm:text-[30px] font-extrabold text-[var(--ink)] tracking-tight leading-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="text-[15px] sm:text-[16px] text-[var(--ink-2)] leading-snug max-w-2xl">
                {subtitle}
              </p>
            )}
            {stats.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1.5">
                {stats.map((st, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[var(--surface-raised)] border border-[var(--border)] text-xs font-extrabold text-[var(--ink)] tabular-nums"
                  >
                    {st.label}: <b className="text-[var(--primary)]">{st.value}</b>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        {action && <div className="shrink-0 w-full sm:w-auto [&>*]:w-full sm:[&>*]:w-auto">{action}</div>}
      </div>
    </motion.section>
  )
}

export function FeatureEntryCard({
  href,
  onClick,
  icon = null,
  mascot = null,
  title,
  subtitle = '',
  count = null,
  status = '',
  actionLabel = 'Ашу',
  featured = false,
  tone = 'blue', // blue | emerald | amber | violet
}) {
  const toneIconBg = {
    blue: 'bg-gradient-to-br from-[#E2F2FF] to-[#CBE8FF] text-[#1266C4]',
    emerald: 'bg-gradient-to-br from-[#E3F9EE] to-[#C8F3DD] text-[#0E6E46]',
    amber: 'bg-gradient-to-br from-[#FFF4D9] to-[#FFE6B0] text-[#9A5800]',
    violet: 'bg-gradient-to-br from-[#F1EBFF] to-[#E1D4FF] text-[#5B3FA6]',
  }[tone] || 'bg-gradient-to-br from-[#E2F2FF] to-[#CBE8FF] text-[#1266C4]'

  const baseCls = featured
    ? 'group relative overflow-hidden flex flex-col justify-between gap-4 rounded-[26px] p-5 sm:p-6 text-white border border-transparent shadow-[0_20px_38px_-18px_rgba(22,115,214,0.82)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_24px_44px_-16px_rgba(22,115,214,0.92)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[var(--focus-ring)]'
    : 'group relative overflow-hidden flex flex-col justify-between gap-4 rounded-[26px] p-5 sm:p-6 bg-white text-[var(--ink)] border-[1.5px] border-[var(--border)] shadow-[var(--shadow-1)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)] hover:shadow-[var(--shadow-2)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[var(--focus-ring)]'

  const inner = (
    <>
      {featured && (
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -bottom-12 w-40 h-40 rounded-full bg-white/15 blur-xl"
        />
      )}
      <div className="relative flex items-start justify-between gap-3">
        {mascot ? (
          <AyalaMascot kind={mascot} size="sm" />
        ) : (
          <div
            className={`w-12 h-12 rounded-[16px] grid place-items-center shrink-0 shadow-xs ${featured ? 'bg-white/22 text-white ring-1 ring-white/30' : toneIconBg}`}
            aria-hidden
          >
            {renderIcon(icon, { size: 24, strokeWidth: 2.1 })}
          </div>
        )}
        {(count !== null && count !== undefined) ? (
          <span className={`px-3 py-1 rounded-full text-xs font-extrabold tabular-nums ${featured ? 'bg-white/22 text-white ring-1 ring-white/25' : 'bg-[var(--surface-subtle)] text-[var(--ink)] border border-[var(--border)]'}`}>
            {count}
          </span>
        ) : status ? (
          <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${featured ? 'bg-white/22 text-white ring-1 ring-white/25' : 'bg-[var(--primary-soft)] text-[var(--primary-soft-ink)] border border-[var(--border-strong)]/50'}`}>
            {status}
          </span>
        ) : null}
      </div>

      <div className="relative space-y-1.5 min-w-0">
        <h2 className={`text-[18.5px] font-extrabold leading-snug tracking-tight ${featured ? 'text-white' : 'text-[var(--ink)]'}`}>
          {title}
        </h2>
        {subtitle && (
          <p className={`text-[14.5px] leading-relaxed line-clamp-2 ${featured ? 'text-white/92' : 'text-[var(--muted)]'}`}>
            {subtitle}
          </p>
        )}
      </div>

      <div className={`relative inline-flex items-center gap-1.5 text-[15px] font-extrabold pt-1 ${featured ? 'text-white' : 'text-[var(--primary)]'}`}>
        <span>{actionLabel}</span>
        <ChevronRight size={18} className="transition-transform group-hover:translate-x-1" />
      </div>
    </>
  )

  const handleClick = (e) => {
    uiSound('tap')
    if (onClick) onClick(e)
  }

  if (href) {
    return (
      <a href={href} onClick={handleClick} className={baseCls} style={featured ? { background: 'var(--ayala-grad)' } : undefined}>
        {inner}
      </a>
    )
  }
  return (
    <button type="button" onClick={handleClick} className={`${baseCls} text-left w-full`} style={featured ? { background: 'var(--ayala-grad)' } : undefined}>
      {inner}
    </button>
  )
}

export function PageBackBar({ backHref, onBack, backLabel = 'Артқа', title, subtitle = '', badge = '', right = null }) {
  const goBack = () => {
    uiSound('tap')
    if (onBack) { onBack(); return }
    if (backHref) { location.hash = backHref.replace(/^#/, ''); return }
    if (window.history.length > 1) window.history.back()
  }

  return (
    <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1">
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-white border-[1.5px] border-[var(--border)] hover:border-[var(--primary)] text-[var(--ink)] text-[14.5px] font-extrabold shadow-xs transition shrink-0"
        >
          <ArrowLeft size={18} />
          <span>{backLabel}</span>
        </button>
        <div className="min-w-0 w-full sm:w-auto sm:flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-[26px] font-extrabold text-[var(--ink)] tracking-tight leading-tight">
              {title}
            </h1>
            {badge && <StatusPill tone="blue">{badge}</StatusPill>}
          </div>
          {subtitle && <p className="text-[14.5px] text-[var(--muted)] leading-snug mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {right && <div className="flex items-center gap-2 flex-wrap">{right}</div>}
    </header>
  )
}
