import { logIn, signUp, logOut } from './actions'
import { createSupabaseServerClient } from './session'
import { prisma } from '@/lib/db/client'

jest.mock('./session')
jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspace: { create: jest.fn() },
  },
}))
jest.mock('next/navigation', () => ({
  redirect: jest.fn().mockImplementation((url: string) => {
    throw new Error(`REDIRECT:${url}`)
  }),
}))
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }))

const mockAuth = {
  signUp: jest.fn(),
  signInWithPassword: jest.fn(),
  signOut: jest.fn(),
}

beforeEach(() => {
  jest.mocked(createSupabaseServerClient).mockResolvedValue(
    { auth: mockAuth } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>
  )
})

function makeFormData(fields: Record<string, string>): FormData {
  const fd = new FormData()
  Object.entries(fields).forEach(([k, v]) => fd.set(k, v))
  return fd
}

describe('logIn', () => {
  it('returns error when credentials are wrong', async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } })
    const result = await logIn(null, makeFormData({ email: 'a@b.com', password: 'wrong' }))
    expect(result).toEqual({ error: 'Invalid login credentials' })
  })

  it('redirects to /dashboard on success', async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ error: null })
    await expect(
      logIn(null, makeFormData({ email: 'a@b.com', password: 'correct' }))
    ).rejects.toThrow('REDIRECT:/dashboard')
  })
})

describe('signUp', () => {
  it('returns error when email already in use', async () => {
    mockAuth.signUp.mockResolvedValue({ data: { user: null }, error: { message: 'User already registered' } })
    const result = await signUp(null, makeFormData({ email: 'taken@b.com', password: 'pw123456' }))
    expect(result).toEqual({ error: 'User already registered' })
  })

  it('creates workspace and member then redirects on success', async () => {
    mockAuth.signUp.mockResolvedValue({ data: { user: { id: 'uid-1', email: 'new@b.com' } }, error: null })
    jest.mocked(prisma.workspace.create).mockResolvedValue({
      id: 'ws-1',
      name: "new@b.com's workspace",
      createdAt: new Date(),
    })
    await expect(
      signUp(null, makeFormData({ email: 'new@b.com', password: 'pw123456' }))
    ).rejects.toThrow('REDIRECT:/dashboard')
    expect(prisma.workspace.create).toHaveBeenCalledWith({
      data: {
        name: "new@b.com's workspace",
        members: {
          create: { userId: 'uid-1', role: 'MEMBER' },
        },
      },
    })
  })

  it('returns error when workspace creation fails', async () => {
    mockAuth.signUp.mockResolvedValue({ data: { user: { id: 'uid-1', email: 'new@b.com' } }, error: null })
    jest.mocked(prisma.workspace.create).mockRejectedValue(new Error('DB down'))
    const result = await signUp(null, makeFormData({ email: 'new@b.com', password: 'pw123456' }))
    expect(result).toEqual({ error: 'Account created but workspace setup failed — please contact support.' })
  })
})

describe('logOut', () => {
  it('signs out and redirects to /login', async () => {
    mockAuth.signOut.mockResolvedValue({})
    await expect(logOut()).rejects.toThrow('REDIRECT:/login')
    expect(mockAuth.signOut).toHaveBeenCalled()
  })
})
