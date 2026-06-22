import { generateContractSections } from '../generate-contract'

jest.mock('ai', () => ({ generateObject: jest.fn() }))
jest.mock('@ai-sdk/anthropic', () => ({ anthropic: jest.fn(() => 'mocked-model') }))

const { generateObject } = require('ai')

const baseQuestionnaire = {
  party1Name: 'Acme Ltd',
  party1Role: 'Vendor',
  party1Address: '1 Lagos Island, Lagos',
  party2Name: 'Beta Corp',
  party2Role: 'Client',
  party2Address: '5 Abuja Way, FCT',
  effectiveDate: '2026-07-01',
  termOrEndDate: '2027-06-30',
  contractValueNaira: '2000000',
  governingLaw: 'Nigerian law',
  noticePeriodDays: '30',
  keyObligations: 'Supply of software services',
  specialTerms: '',
}

beforeEach(() => jest.clearAllMocks())

describe('generateContractSections', () => {
  it('returns sections from Claude response', async () => {
    const mockSections = [
      { order: 1, name: 'Parties', content: 'Acme Ltd and Beta Corp.' },
      { order: 2, name: 'Term', content: 'From 2026-07-01 to 2027-06-30.' },
    ]
    jest.mocked(generateObject).mockResolvedValue({ object: { sections: mockSections } })

    const result = await generateContractSections(baseQuestionnaire, 'VENDOR_SUPPLIER')
    expect(result).toEqual(mockSections)
  })

  it('calls generateObject with anthropic model', async () => {
    jest.mocked(generateObject).mockResolvedValue({ object: { sections: [] } })
    await generateContractSections(baseQuestionnaire, 'NDA')
    expect(generateObject).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'mocked-model' })
    )
  })

  it('includes category in prompt', async () => {
    jest.mocked(generateObject).mockResolvedValue({ object: { sections: [] } })
    await generateContractSections(baseQuestionnaire, 'EMPLOYMENT')
    const call = jest.mocked(generateObject).mock.calls[0][0]
    expect(call.prompt).toContain('EMPLOYMENT')
  })
})
