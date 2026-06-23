'use client'

import { useActionState } from 'react'
import { addParticipantAction, removeParticipantAction } from '@/lib/team/actions'
import type { ContractAccessLevel } from '@prisma/client'

type Participant = {
  id: string
  memberId: string
  accessLevel: ContractAccessLevel
  memberEmail: string
}

type AvailableMember = { id: string; email: string }

type Props = {
  contractId: string
  canManage: boolean
  participants: Participant[]
  availableMembers: AvailableMember[]
}

async function addAction(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const contractId = formData.get('contractId') as string
  const memberId = formData.get('memberId') as string
  const accessLevel = formData.get('accessLevel') as ContractAccessLevel
  return addParticipantAction(contractId, memberId, accessLevel)
}

async function removeAction(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const participantId = formData.get('participantId') as string
  return removeParticipantAction(participantId)
}

function AddParticipantForm({
  contractId,
  availableMembers,
}: {
  contractId: string
  availableMembers: AvailableMember[]
}) {
  const [state, action, pending] = useActionState(addAction, null)
  if (availableMembers.length === 0) return null
  return (
    <form action={action} className="mt-3 space-y-2">
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      <input type="hidden" name="contractId" value={contractId} />
      <select name="memberId" className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs">
        {availableMembers.map(m => (
          <option key={m.id} value={m.id}>{m.email}</option>
        ))}
      </select>
      <select name="accessLevel" className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs">
        <option value="ASSIGNEE">Assignee (can edit)</option>
        <option value="VIEWER">Viewer (read-only)</option>
      </select>
      <button
        type="submit"
        disabled={pending}
        className="w-full bg-gray-900 text-white text-xs rounded-lg px-3 py-1.5 hover:bg-gray-800 disabled:opacity-50"
      >
        {pending ? 'Adding…' : 'Add Participant'}
      </button>
    </form>
  )
}

function RemoveParticipantButton({ participantId }: { participantId: string }) {
  const [, action, pending] = useActionState(removeAction, null)
  return (
    <form action={action}>
      <input type="hidden" name="participantId" value={participantId} />
      <button
        type="submit"
        disabled={pending}
        className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50"
      >
        Remove
      </button>
    </form>
  )
}

export function ParticipantsPanel({
  contractId,
  canManage,
  participants,
  availableMembers,
}: Props) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">Participants</h3>

      {participants.length === 0 ? (
        <p className="text-xs text-gray-400">No participants added.</p>
      ) : (
        <ul className="space-y-2">
          {participants.map(p => (
            <li key={p.id} className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-800">{p.memberEmail}</p>
                <p className="text-xs text-gray-400">
                  {p.accessLevel === 'ASSIGNEE' ? 'Assignee' : 'Viewer'}
                </p>
              </div>
              {canManage && <RemoveParticipantButton participantId={p.id} />}
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <AddParticipantForm contractId={contractId} availableMembers={availableMembers} />
      )}
    </div>
  )
}
