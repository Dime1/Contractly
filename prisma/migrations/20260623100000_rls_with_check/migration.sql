-- Add WITH CHECK clauses to existing RLS policies on contracts, counterparties, status_events.
-- DROP and recreate each policy since PostgreSQL does not support ALTER POLICY ... WITH CHECK.

-- contracts
DROP POLICY IF EXISTS "contracts_workspace_member" ON "contracts";
CREATE POLICY "contracts_workspace_member"
  ON "contracts"
  USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()::text
    )
  )
  WITH CHECK (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()::text
    )
  );

-- counterparties
DROP POLICY IF EXISTS "counterparties_workspace_member" ON "counterparties";
CREATE POLICY "counterparties_workspace_member"
  ON "counterparties"
  USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()::text
    )
  )
  WITH CHECK (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()::text
    )
  );

-- status_events
DROP POLICY IF EXISTS "status_events_via_contract" ON "status_events";
CREATE POLICY "status_events_via_contract"
  ON "status_events"
  USING (
    contract_id IN (
      SELECT id FROM contracts
      WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members
        WHERE user_id = auth.uid()::text
      )
    )
  )
  WITH CHECK (
    contract_id IN (
      SELECT id FROM contracts
      WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members
        WHERE user_id = auth.uid()::text
      )
    )
  );
