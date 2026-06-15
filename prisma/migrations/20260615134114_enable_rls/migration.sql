-- Enable RLS on workspace tables
ALTER TABLE "workspaces" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workspace_members" ENABLE ROW LEVEL SECURITY;

-- WorkspaceMember: a user can only SELECT their own membership rows
CREATE POLICY "workspace_members_select_own"
  ON "workspace_members" FOR SELECT
  USING (auth.uid()::text = user_id);

-- Workspace: a user can SELECT workspaces they belong to
CREATE POLICY "workspaces_select_member"
  ON "workspaces" FOR SELECT
  USING (
    id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()::text
    )
  );
