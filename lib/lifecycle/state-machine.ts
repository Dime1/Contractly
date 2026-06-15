import type { ContractStatus } from '@prisma/client'

const VALID_TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  DRAFT:                ['PENDING_SIGNATURE', 'ACTIVE', 'ARCHIVED'],
  PENDING_SIGNATURE:    ['ACTIVE', 'DRAFT', 'ARCHIVED'],
  ACTIVE:               ['INACTIVE_TERMINATED', 'INACTIVE_EXPIRED', 'INACTIVE_SUPERSEDED', 'ARCHIVED'],
  INACTIVE_EXPIRED:     ['ARCHIVED'],
  INACTIVE_TERMINATED:  ['ARCHIVED'],
  INACTIVE_SUPERSEDED:  ['ARCHIVED'],
  ARCHIVED:             [],
}

export function canTransition(from: ContractStatus, to: ContractStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to)
}

export function getValidTransitions(from: ContractStatus): ContractStatus[] {
  return [...VALID_TRANSITIONS[from]]
}
