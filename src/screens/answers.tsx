import { ANSWERS, REASONS, SCORES, type Answer, type DayRecord, type Reason, type Score } from '../rules/record.ts'
import { lines } from '../rules/receipt.ts'
import { Pick } from '../ui/bits.tsx'

interface Props { draft: DayRecord; set: (part: Partial<DayRecord>) => void }

const FIVE = [1, 2, 3, 4, 5].map((n) => [n as Score, String(n)] as const)
const WHY = Object.entries(REASONS) as [Reason, string][]
const DONE = Object.entries(ANSWERS) as [Answer, string][]

export const Numbers = ({ draft, set }: Props) => (
  <>
    <p className="hint">1 is low, 5 is high. For stress, 5 is the hardest.</p>
    {SCORES.map(([k, label]) => <Pick key={k} look="row" label={label} options={FIVE} value={draft[k]} onPick={(v) => set({ [k]: v })} />)}
  </>
)

/** Asked only once something was missed. */
export const Reasons = ({ draft, set }: Props) => (draft.missed.trim() || draft.why
  ? <Pick look="chips" label={lines(draft.missed).length > 1 ? 'Why? One reason for the whole list.' : 'Why?'} options={WHY} value={draft.why} onPick={(why) => set({ why })} />
  : null)

export const Things = ({ names, draft, set }: Props & { names: string[] }) => names.map((label) => (
  <Pick
    key={label} look="chips" label={label} options={DONE} value={draft.things.find((t) => t.label === label)?.answer ?? null}
    onPick={(answer) => {
      const now = new Map(draft.things.map((t) => [t.label, t.answer]))
      if (answer) now.set(label, answer)
      else now.delete(label)
      set({ things: [...now].map(([l, a]) => ({ label: l, answer: a })) })
    }}
  />
))
