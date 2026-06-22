'use client'

import { useRouter } from 'next/navigation'

export default function AcceptInviteButton({
  token,
  email,
}: {
  token: string
  email: string
}) {
  const router = useRouter()

  return (
    <div className="space-y-3">
      <button
        onClick={() => router.push(`/signup?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`)}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl px-6 py-3 text-sm"
      >
        Accept Invitation
      </button>
      <p className="text-xs text-gray-400 text-center">
        Already have an account?{' '}
        <a href={`/login?invite=${encodeURIComponent(token)}`} className="text-blue-600 hover:underline">Log in to accept</a>
      </p>
    </div>
  )
}
