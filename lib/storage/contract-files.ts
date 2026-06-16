import { createClient } from '@supabase/supabase-js'

const BUCKET = 'contract-files'

function getStorageClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function uploadContractFile(
  workspaceId: string,
  contractId: string,
  file: File
): Promise<string> {
  if (/[/\\]|\.\./.test(workspaceId) || /[/\\]|\.\./.test(contractId)) {
    throw new Error('Invalid storage path segment')
  }

  const ext = file.name.includes('.') ? (file.name.split('.').pop() ?? 'bin') : 'bin'
  const path = `${workspaceId}/${contractId}/contract.${ext}`

  const supabase = getStorageClient()
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type || 'application/octet-stream' })

  if (error) throw new Error(`Storage upload failed: ${error.message}`)

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data.publicUrl
}
