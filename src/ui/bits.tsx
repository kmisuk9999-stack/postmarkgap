import { useEffect, useState } from 'react'
import { diffDays } from '../engine/dates'
import { formatShortDate, STATUS_META, METHOD_LABEL, CYCLE_LABEL, formatMoney } from '../engine/format'
import { METHOD_RULES } from '../engine/deadline'
import { REGIONS } from '../engine/rules'
import type { Contract, DeadlineResult, Region } from '../engine/types'
import { IconCheck, IconCopy } from './icons'
import { copyText } from '../lib/download'

export function regionLabel(region: Region): string {
  return REGIONS.find((r) => r.id === region)?.label ?? region
}

export function StatusBadge({ result }: { result: DeadlineResult }) {
  return (
    <span className={`badge badge--${result.status}`}>
      <span className="badge__dot" aria-hidden="true" />
      {STATUS_META[result.status].label}
    </span>
  )
}

export function countLabel(result: DeadlineResult): { value: string; unit: string } {
  if (result.status === 'missed') {
    if (result.nextWindow) {
      const d = result.nextWindow.daysLeft
      return { value: String(d), unit: d === 1 ? 'day to next window' : 'days to next window' }
    }
    return { value: '—', unit: 'window closed' }
  }
  if (result.daysLeft === 0) return { value: '0', unit: 'days, today' }
  return { value: String(result.daysLeft), unit: result.daysLeft === 1 ? 'day left' : 'days left' }
}

/** A small track from today to the next renewal, with a flag on the plan-by date. */
export function Timeline({ result, today }: { result: DeadlineResult; today: string }) {
  const span = Math.max(1, diffDays(today, result.renewalDate))
  const raw = (result.daysLeft / span) * 100
  const pos = result.status === 'missed' ? 0 : Math.max(0, Math.min(100, raw))
  return (
    <div className={`timeline timeline--${result.status}`} aria-hidden="true">
      <div className="timeline__track">
        <div className="timeline__fill" style={{ width: `${pos}%` }} />
        <span className="timeline__flag" style={{ left: `${pos}%` }} />
        <span className="timeline__tick" />
      </div>
    </div>
  )
}

export function deadlineLine(contract: Contract): string {
  const method = METHOD_RULES[contract.noticeMethod]
  const bits = [METHOD_LABEL[contract.noticeMethod]]
  if (method.buffer > 0) bits.push(`+${method.buffer} business days in transit`)
  return bits.join(' · ')
}

export function costLine(contract: Contract): string {
  return `${formatMoney(contract.amount, contract.currency)} / ${CYCLE_LABEL[contract.cycle]}`
}

export function CopyButton({
  text,
  label = 'Copy',
  className = 'btn btn--ghost btn--small',
}: {
  text: string
  label?: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(t)
  }, [copied])
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        const ok = await copyText(text)
        setCopied(ok)
      }}
    >
      {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
      {copied ? 'Copied' : label}
    </button>
  )
}

export function shortDeadline(result: DeadlineResult): string {
  const target = result.status === 'missed' && result.nextWindow ? result.nextWindow : result
  return formatShortDate(target.submitByDate)
}
