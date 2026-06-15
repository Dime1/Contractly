import { canTransition, getValidTransitions } from '../state-machine'
import type { ContractStatus } from '@prisma/client'

describe('canTransition — valid transitions', () => {
  it.each([
    ['DRAFT', 'PENDING_SIGNATURE'],
    ['DRAFT', 'ACTIVE'],
    ['DRAFT', 'ARCHIVED'],
    ['PENDING_SIGNATURE', 'ACTIVE'],
    ['PENDING_SIGNATURE', 'DRAFT'],
    ['PENDING_SIGNATURE', 'ARCHIVED'],
    ['ACTIVE', 'INACTIVE_TERMINATED'],
    ['ACTIVE', 'INACTIVE_EXPIRED'],
    ['ACTIVE', 'INACTIVE_SUPERSEDED'],
    ['ACTIVE', 'ARCHIVED'],
    ['INACTIVE_EXPIRED', 'ARCHIVED'],
    ['INACTIVE_TERMINATED', 'ARCHIVED'],
    ['INACTIVE_SUPERSEDED', 'ARCHIVED'],
  ] as [ContractStatus, ContractStatus][])('allows %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true)
  })
})

describe('canTransition — invalid transitions', () => {
  it.each([
    ['DRAFT', 'INACTIVE_TERMINATED'],
    ['DRAFT', 'INACTIVE_EXPIRED'],
    ['DRAFT', 'DRAFT'],
    ['PENDING_SIGNATURE', 'INACTIVE_TERMINATED'],
    ['PENDING_SIGNATURE', 'INACTIVE_EXPIRED'],
    ['ACTIVE', 'DRAFT'],
    ['ACTIVE', 'PENDING_SIGNATURE'],
    ['ACTIVE', 'ACTIVE'],
    ['ARCHIVED', 'DRAFT'],
    ['ARCHIVED', 'ACTIVE'],
    ['ARCHIVED', 'ARCHIVED'],
    ['INACTIVE_EXPIRED', 'ACTIVE'],
    ['INACTIVE_TERMINATED', 'ACTIVE'],
    ['INACTIVE_SUPERSEDED', 'DRAFT'],
  ] as [ContractStatus, ContractStatus][])('rejects %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false)
  })
})

describe('getValidTransitions', () => {
  it('returns ARCHIVED as terminal — no valid transitions', () => {
    expect(getValidTransitions('ARCHIVED')).toEqual([])
  })

  it('returns transitions for DRAFT', () => {
    expect(getValidTransitions('DRAFT')).toEqual(['PENDING_SIGNATURE', 'ACTIVE', 'ARCHIVED'])
  })

  it('returns transitions for PENDING_SIGNATURE', () => {
    expect(getValidTransitions('PENDING_SIGNATURE')).toEqual(['ACTIVE', 'DRAFT', 'ARCHIVED'])
  })

  it('returns transitions for ACTIVE', () => {
    expect(getValidTransitions('ACTIVE')).toEqual([
      'INACTIVE_TERMINATED',
      'INACTIVE_EXPIRED',
      'INACTIVE_SUPERSEDED',
      'ARCHIVED',
    ])
  })

  it('returns transitions for INACTIVE_EXPIRED', () => {
    expect(getValidTransitions('INACTIVE_EXPIRED')).toEqual(['ARCHIVED'])
  })

  it('returns transitions for INACTIVE_TERMINATED', () => {
    expect(getValidTransitions('INACTIVE_TERMINATED')).toEqual(['ARCHIVED'])
  })

  it('returns transitions for INACTIVE_SUPERSEDED', () => {
    expect(getValidTransitions('INACTIVE_SUPERSEDED')).toEqual(['ARCHIVED'])
  })
})
