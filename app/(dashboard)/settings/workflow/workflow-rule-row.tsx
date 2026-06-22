'use client'

import { useState, useTransition } from 'react'
import { upsertWorkflowRule } from '@/lib/workflow/rules'
import type { ContractCategory } from '@prisma/client'

export default function WorkflowRuleRow({
  category,
  label,
  initialRequired,
  workspaceId,
}: {
  category: ContractCategory
  label: string
  initialRequired: boolean
  workspaceId: string
}) {
  const [required, setRequired] = useState(initialRequired)
  const [isPending, startTransition] = useTransition()

  function toggle() {
    const newVal = !required
    setRequired(newVal)
    startTransition(async () => {
      await upsertWorkflowRule(workspaceId, category, newVal)
    })
  }

  return (
    <div className="flex items-center justify-between px-5 py-4">
      <span className="text-sm text-gray-700">{label}</span>
      <div className="flex items-center gap-3">
        {isPending && <span className="text-xs text-gray-400">Saving…</span>}
        <button
          onClick={toggle}
          disabled={isPending}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${required ? 'bg-blue-600' : 'bg-gray-200'}`}
        >
          <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${required ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>
    </div>
  )
}
