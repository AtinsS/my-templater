export const DEFAULT_WORKSPACE_ID = "default"
export interface Workspace {
  id: string
  name: string
}
export const DEFAULT_WORKSPACE: Workspace = {
  id: DEFAULT_WORKSPACE_ID,
  name: "Общее"
}
export interface Template {
  id: string
  title: string
  template: string
  workspaceId?: string
}
//backup
export interface BackupFile {
  app: "my-templater"
  schemaVersion: number
  exportedAt: string
  workspaces?: Workspace[]
  templates: Template[]
}