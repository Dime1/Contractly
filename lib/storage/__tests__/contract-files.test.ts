jest.mock('@supabase/supabase-js', () => {
  const mockUpload = jest.fn()
  const mockGetPublicUrl = jest.fn()
  return {
    createClient: jest.fn(() => ({
      storage: {
        from: jest.fn(() => ({
          upload: mockUpload,
          getPublicUrl: mockGetPublicUrl,
        })),
      },
    })),
    __mockUpload: () => mockUpload,
    __mockGetPublicUrl: () => mockGetPublicUrl,
  }
})

import { uploadContractFile } from '../contract-files'

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key'

function makeFile(name = 'contract.pdf', sizeBytes = 1024): File {
  return new File([new Uint8Array(sizeBytes)], name, { type: 'application/pdf' })
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('uploadContractFile', () => {
  it('returns public URL on successful upload', async () => {
    const { __mockUpload, __mockGetPublicUrl } = jest.requireMock('@supabase/supabase-js')
    __mockUpload().mockResolvedValue({ error: null })
    __mockGetPublicUrl().mockReturnValue({
      data: { publicUrl: 'https://test.supabase.co/storage/v1/object/public/contract-files/ws-1/ct-1/contract.pdf' },
    })

    const url = await uploadContractFile('ws-1', 'ct-1', makeFile())
    expect(url).toBe('https://test.supabase.co/storage/v1/object/public/contract-files/ws-1/ct-1/contract.pdf')
  })

  it('throws when Supabase storage returns an error', async () => {
    const { __mockUpload } = jest.requireMock('@supabase/supabase-js')
    __mockUpload().mockResolvedValue({ error: { message: 'bucket not found' } })

    await expect(uploadContractFile('ws-1', 'ct-1', makeFile())).rejects.toThrow('Storage upload failed: bucket not found')
  })

  it('uploads with upsert: true so replacing a file works', async () => {
    const { __mockUpload, __mockGetPublicUrl } = jest.requireMock('@supabase/supabase-js')
    __mockUpload().mockResolvedValue({ error: null })
    __mockGetPublicUrl().mockReturnValue({ data: { publicUrl: 'https://example.com/file' } })

    await uploadContractFile('ws-1', 'ct-1', makeFile())
    expect(__mockUpload()).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(File),
      expect.objectContaining({ upsert: true })
    )
  })

  it('constructs storage path as workspaceId/contractId/contract.{ext}', async () => {
    const { __mockUpload, __mockGetPublicUrl } = jest.requireMock('@supabase/supabase-js')
    __mockUpload().mockResolvedValue({ error: null })
    __mockGetPublicUrl().mockReturnValue({ data: { publicUrl: 'https://example.com/file' } })

    await uploadContractFile('ws-1', 'ct-1', makeFile('my-contract.docx'))
    expect(__mockUpload()).toHaveBeenCalledWith(
      'ws-1/ct-1/contract.docx',
      expect.any(File),
      expect.any(Object)
    )
  })
})
