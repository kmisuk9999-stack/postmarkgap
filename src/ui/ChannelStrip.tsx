import { channelComparison } from '../engine/deadline'
import { formatDate } from '../engine/format'
import type { Contract, NoticeMethod } from '../engine/types'

interface Props {
  contract: Contract
  today: string
  onPick: (method: NoticeMethod) => void
}

/**
 * Same contract, five dates. One renewal date produces five different plan-by dates depending
 * on how the notice is sent: online, email, phone, in person, post. Picking a radio updates the
 * contract's method (and therefore the big count, timeline and letter) without a reload.
 */
export default function ChannelStrip({ contract, today, onPick }: Props) {
  const rows = channelComparison(contract, today)
  const post = rows.find((r) => r.method === 'mail')
  const diff = post ? post.daysEarlier : 0
  return (
    <fieldset className="channels">
      <legend>Same contract, five dates — how will you send it?</legend>
      <div className="channels__grid">
        {rows.map((row) => {
          const active = row.method === contract.noticeMethod
          return (
            <label
              key={row.method}
              className={`channel ${active ? 'is-active' : ''} channel--${row.status}`}
              title={row.hint}
            >
              <input
                type="radio"
                name={`method-${contract.id}`}
                value={row.method}
                checked={active}
                onChange={() => onPick(row.method)}
              />
              <span className="channel__label">{row.label}</span>
              <strong className="channel__date">
                <time dateTime={row.submitByDate}>{formatDate(row.submitByDate)}</time>
              </strong>
              <span className="channel__delta">
                {row.method === 'online'
                  ? 'baseline'
                  : row.daysEarlier > 0
                    ? `${row.daysEarlier} ${row.daysEarlier === 1 ? 'day' : 'days'} earlier than online`
                    : row.daysEarlier < 0
                      ? `${Math.abs(row.daysEarlier)} ${Math.abs(row.daysEarlier) === 1 ? 'day' : 'days'} later than online`
                      : 'same day as online'}
              </span>
            </label>
          )
        })}
      </div>
      <p className="channels__note">
        {diff > 0
          ? `First-class mail needs ${diff} more ${diff === 1 ? 'day' : 'days'} than an online form. If your contract says “in writing”, check whether email counts.`
          : 'Here an online form and first-class mail land on the same date. If your contract says “in writing”, check whether email counts.'}
      </p>
    </fieldset>
  )
}
