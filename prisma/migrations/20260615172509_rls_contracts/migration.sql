-- Enable RLS on contract-related tables
ALTER TABLE "contracts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "counterparties" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "status_events" ENABLE ROW LEVEL SECURITY;

-- contracts: a user can SELECT/INSERT/UPDATE/DELETE contracts in their workspace
CREATE POLICY "contracts_workspace_member"
  ON "contracts"
  USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()::text
    )
  );

-- counterparties: same workspace membership check
CREATE POLICY "counterparties_workspace_member"
  ON "counterparties"
  USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()::text
    )
  );

-- status_events: accessible if the linked contract's workspace is the user's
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
  );
