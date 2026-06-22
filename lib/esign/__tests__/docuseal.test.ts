import { uploadPdfTemplate, createSubmission } from '../docuseal'

const mockFetch = jest.fn()
global.fetch = mockFetch

beforeEach(() => {
  mockFetch.mockReset()
  process.env.DOCUSEAL_API_URL = 'https://api.docuseal.com'
  process.env.DOCUSEAL_API_KEY = 'test-key'
})

describe('uploadPdfTemplate', () => {
  it('POSTs to /api/templates/pdf and returns template id', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 42 }),
    })
    const id = await uploadPdfTemplate(Buffer.from('pdf'), 'NDA — Acme')
    expect(id).toBe(42)
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.docuseal.com/api/templates/pdf',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Auth-Token': 'test-key' }),
      })
    )
  })

  it('throws when DocuSeal returns non-ok', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 422,
      text: async () => 'Unprocessable',
    })
    await expect(uploadPdfTemplate(Buffer.from('pdf'), 'NDA')).rejects.toThrow('DocuSeal uploadPdfTemplate failed: 422')
  })
})

describe('createSubmission', () => {
  it('POSTs to /api/submissions and returns submission id', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 99, submitters: [{ slug: 'abc123', email: 'signer@example.com' }] }),
    })
    const result = await createSubmission(42, { email: 'signer@example.com', name: 'Jane Doe' })
    expect(result.submissionId).toBe(99)
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.docuseal.com/api/submissions',
      expect.objectContaining({ method: 'POST' })
    )
  })

  it('throws when DocuSeal returns non-ok', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: async () => 'Bad request',
    })
    await expect(
      createSubmission(42, { email: 'x@y.com', name: 'X' })
    ).rejects.toThrow('DocuSeal createSubmission failed: 400')
  })
})
