'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { saveDraftSections, improveSectionAction } from '@/lib/contracts/drafting-actions'
import type { ContractSection } from '@prisma/client'

type SectionState = { id?: string; order: number; name: string; content: string }

export default function SectionEditorClient({
  contractId,
  contractTitle,
  initialSections,
}: {
  contractId: string
  contractTitle: string
  initialSections: ContractSection[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [sections, setSections] = useState<SectionState[]>(
    initialSections.length > 0
      ? initialSections.map(s => ({ id: s.id, order: s.order, name: s.name, content: s.content }))
      : [{ order: 1, name: 'Parties', content: '' }]
  )
  const [improvingIdx, setImprovingIdx] = useState<number | null>(null)
  const [saved, setSaved] = useState(false)

  function updateSection(idx: number, field: 'name' | 'content', value: string) {
    setSections(prev => prev.map((s, i) => i === idx ? { ...s, [field]: value } : s))
    setSaved(false)
  }

  function addSection() {
    setSections(prev => [...prev, { order: prev.length + 1, name: 'New Section', content: '' }])
  }

  function removeSection(idx: number) {
    setSections(prev => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i + 1 })))
  }

  async function handleSave() {
    const formData = new FormData()
    formData.set('sections', JSON.stringify(sections.map(s => ({ order: s.order, name: s.name, content: s.content }))))
    await saveDraftSections(contractId, formData)
    setSaved(true)
  }

  async function handleImprove(idx: number) {
    setImprovingIdx(idx)
    const s = sections[idx]
    const context = `Contract: ${contractTitle}. Other sections: ${sections.filter((_, i) => i !== idx).map(s => s.name).join(', ')}`
    const result = await improveSectionAction(contractId, s.name, s.content, context)
    setImprovingIdx(null)
    if ('content' in result) {
      setSections(prev => prev.map((sec, i) => i === idx ? { ...sec, content: result.content } : sec))
      setSaved(false)
    }
  }

  const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{contractTitle}</h1>
          <p className="text-sm text-gray-500 mt-1">Edit contract sections</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => startTransition(handleSave)}
            disabled={isPending || saved}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium rounded-lg px-4 py-2 text-sm"
          >
            {saved ? 'Saved ✓' : 'Save Draft'}
          </button>
          <button
            onClick={() => router.push(`/contracts/${contractId}`)}
            className="text-sm text-gray-600 border border-gray-300 rounded-lg px-4 py-2"
          >
            Done
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {sections.map((section, idx) => (
          <div key={idx} className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-xs text-gray-400 font-mono w-6 text-center">{section.order}</span>
              <input
                value={section.name}
                onChange={e => updateSection(idx, 'name', e.target.value)}
                className="font-medium text-gray-900 text-sm border-none outline-none flex-1 bg-transparent"
                placeholder="Section name"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => handleImprove(idx)}
                  disabled={improvingIdx === idx || !section.content.trim()}
                  className="text-xs text-blue-600 hover:text-blue-800 border border-blue-200 rounded px-2 py-1 disabled:opacity-40"
                >
                  {improvingIdx === idx ? 'Improving…' : 'AI Improve'}
                </button>
                <button
                  onClick={() => removeSection(idx)}
                  className="text-xs text-red-500 hover:text-red-700 border border-red-200 rounded px-2 py-1"
                >
                  Remove
                </button>
              </div>
            </div>
            <textarea
              value={section.content}
              onChange={e => updateSection(idx, 'content', e.target.value)}
              rows={6}
              className={inputCls}
              placeholder="Section content…"
            />
          </div>
        ))}
      </div>

      <div className="mt-4">
        <button
          onClick={addSection}
          className="text-sm text-blue-600 hover:text-blue-800 border border-blue-200 rounded-lg px-4 py-2"
        >
          + Add Section
        </button>
      </div>

      <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-6">
        Review recommended for high-value contracts. System templates are not formally lawyer-validated.
      </p>
    </div>
  )
}
