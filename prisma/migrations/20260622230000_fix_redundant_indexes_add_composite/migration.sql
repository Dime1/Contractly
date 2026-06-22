-- Remove redundant index on contract_review_tokens (token is already @unique which creates an index)
DROP INDEX IF EXISTS "contract_review_tokens_token_idx";

-- Remove redundant index on workspace_invitations (token is already @unique which creates an index)
DROP INDEX IF EXISTS "workspace_invitations_token_idx";

-- Remove redundant index on legal_override_requests (contract_id is already @unique which creates an index)
DROP INDEX IF EXISTS "legal_override_requests_contract_id_idx";

-- Add composite index on contracts for dashboard queries filtering by workspaceId + legalApprovalStatus
CREATE INDEX "contracts_workspace_id_legal_approval_status_idx" ON "contracts"("workspace_id", "legal_approval_status");
