'use client'

import { useState, useTransition } from 'react'
import { generateReviewLink, revokeReviewLink, inviteLegalMember } from '@/lib/legal/review-actions'
import type { ContractReviewToken } from '@prisma/client'

export default function ExternalReviewPanel({
  contractId,
  existingTokens,
}: {
  contractId: string
  existingTokens: ContractReviewToken[]
}) {
  const [isPending, startTransition] = useTransition()
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [email, setEmail] = useState('')
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteSent, setInviteSent] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [tokens, setTokens] = useState(existingTokens.filter(t => !t.revokedAt && !t.usedAt))

  function handleCopy(url: string) {
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-5">
      <h3 className="text-sm font-semibold text-gray-900">External Legal Review</h3>

      {/* Share review link */}
      <div className="space-y-2">
        <p className="text-xs text-gray-500">Share a one-time review link — no account required.</p>
        {linkError && <p className="text-xs text-red-600">{linkError}</p>}
        {generatedUrl ? (
          <div className="flex items-center gap-2">
            <input readOnly value={generatedUrl}
              className="flex-1 text-xs border border-gray-200 rounded-lg px-3 py-2 bg-gray-50 text-gray-600 truncate" />
            <button onClick={() => handleCopy(generatedUrl)}
              className="text-xs text-blue-600 border border-blue-200 rounded-lg px-3 py-2 shrink-0">
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
        ) : (
          <button
            disabled={isPending}
            onClick={() => startTransition(async () => {
              const result = await generateReviewLink(contractId)
              if ('error' in result) setLinkError(result.error)
              else { setGeneratedUrl(result.url); setLinkError(null) }
            })}
            className="w-full text-sm bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium rounded-lg px-4 py-2 disabled:opacity-60"
          >
            {isPending ? 'Generating…' : 'Generate Review Link'}
          </button>
        )}

        {tokens.length > 0 && (
          <div className="space-y-1 pt-1">
            <p className="text-xs text-gray-400">Active links:</p>
            {tokens.map(t => (
              <div key={t.id} className="flex items-center justify-between text-xs text-gray-500">
                <span>Expires {new Date(t.expiresAt).toLocaleDateString('en-NG')}</span>
                <button
                  onClick={() => startTransition(async () => {
                    await revokeReviewLink(t.id, contractId)
                    setTokens(prev => prev.filter(tok => tok.id !== t.id))
                  })}
                  className="text-red-500 hover:text-red-700"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-gray-100" />

      {/* Invite as member */}
      <div className="space-y-2">
        <p className="text-xs text-gray-500">Invite a lawyer to join your workspace as a Legal Reviewer.</p>
        {inviteError && <p className="text-xs text-red-600">{inviteError}</p>}
        {inviteSent ? (
          <p className="text-xs text-green-600">&#10003; Invitation sent to {email}</p>
        ) : (
          <div className="flex gap-2">
            <input
              type="email"
              placeholder="lawyer@firm.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="flex-1 text-xs border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              disabled={isPending || !email.includes('@')}
              onClick={() => startTransition(async () => {
                const result = await inviteLegalMember(contractId, email)
                if (result?.error) setInviteError(result.error)
                else { setInviteSent(true); setInviteError(null) }
              })}
              className="text-xs bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium rounded-lg px-4 py-2 shrink-0"
            >
              {isPending ? '…' : 'Invite'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
