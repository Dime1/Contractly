'use client'

import { use, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { generateAiSections } from '@/lib/contracts/drafting-actions'
import type { AiQuestionnaire } from '@/lib/ai/generate-contract'

const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'
const labelCls = 'block text-sm font-medium text-gray-700 mb-1'

export default function QuestionnairePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: contractId } = use(params)
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const fd = new FormData(e.currentTarget)

    const q: AiQuestionnaire = {
      party1Name: fd.get('party1Name') as string,
      party1Role: fd.get('party1Role') as string,
      party1Address: fd.get('party1Address') as string,
      party2Name: fd.get('party2Name') as string,
      party2Role: fd.get('party2Role') as string,
      party2Address: fd.get('party2Address') as string,
      effectiveDate: fd.get('effectiveDate') as string,
      termOrEndDate: fd.get('termOrEndDate') as string,
      contractValueNaira: (fd.get('contractValueNaira') as string) || undefined,
      governingLaw: (fd.get('governingLaw') as string) || 'Nigerian law',
      noticePeriodDays: fd.get('noticePeriodDays') as string,
      keyObligations: fd.get('keyObligations') as string,
      specialTerms: (fd.get('specialTerms') as string) || '',
    }

    startTransition(async () => {
      const result = await generateAiSections(contractId, q)
      if ('error' in result) {
        setError(result.error)
      } else {
        router.push(`/contracts/${contractId}/edit`)
      }
    })
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-2">AI Contract Questionnaire</h1>
      <p className="text-sm text-gray-500 mb-6">
        Fill in the details below. Claude will generate your contract sections based on your answers.
      </p>

      {isPending && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-6 text-center">
          <div className="animate-pulse text-blue-600 font-medium">Generating contract sections…</div>
          <p className="text-sm text-blue-500 mt-1">This usually takes 15–20 seconds.</p>
        </div>
      )}

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-4">{error}</p>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Your Organisation</h2>
          <div><label className={labelCls}>Name *</label><input name="party1Name" required className={inputCls} /></div>
          <div><label className={labelCls}>Role *</label><input name="party1Role" required className={inputCls} placeholder="e.g. Vendor, Employer, Lender" /></div>
          <div><label className={labelCls}>Address *</label><input name="party1Address" required className={inputCls} /></div>
        </section>

        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Counterparty</h2>
          <div><label className={labelCls}>Name *</label><input name="party2Name" required className={inputCls} /></div>
          <div><label className={labelCls}>Role *</label><input name="party2Role" required className={inputCls} /></div>
          <div><label className={labelCls}>Address *</label><input name="party2Address" required className={inputCls} /></div>
        </section>

        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Terms</h2>
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>Effective Date *</label><input name="effectiveDate" type="date" required className={inputCls} /></div>
            <div><label className={labelCls}>End Date / Duration *</label><input name="termOrEndDate" required className={inputCls} placeholder="e.g. 2027-06-30 or 12 months" /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>Contract Value (&#8358;)</label><input name="contractValueNaira" type="number" min="0" className={inputCls} /></div>
            <div><label className={labelCls}>Notice Period (days)</label><input name="noticePeriodDays" type="number" defaultValue="30" className={inputCls} /></div>
          </div>
          <div><label className={labelCls}>Governing Law</label><input name="governingLaw" defaultValue="Nigerian law" className={inputCls} /></div>
        </section>

        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Obligations & Terms</h2>
          <div>
            <label className={labelCls}>Key Obligations *</label>
            <textarea name="keyObligations" required rows={4} className={inputCls} placeholder="Describe the main obligations of each party…" />
          </div>
          <div>
            <label className={labelCls}>Special Terms</label>
            <textarea name="specialTerms" rows={3} className={inputCls} placeholder="Any special clauses or additional terms…" />
          </div>
        </section>

        <div className="flex gap-3">
          <button type="submit" disabled={isPending}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium rounded-lg px-6 py-2 text-sm">
            {isPending ? 'Generating…' : 'Generate Contract Sections'}
          </button>
        </div>
      </form>
    </div>
  )
}
