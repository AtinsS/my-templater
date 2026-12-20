import { Storage } from "@plasmohq/storage"

import {
  DEFAULT_WORKSPACE,
  DEFAULT_WORKSPACE_ID,
  type Template,
  type Workspace
} from "~types/types"

export function getTemplateWorkspaceId(t: Template): string {
  return t.workspaceId ?? DEFAULT_WORKSPACE_ID
}

export function filterTemplatesByWorkspace(
  templates: Template[],
  workspaceId: string
): Template[] {
  return templates.filter((t) => getTemplateWorkspaceId(t) === workspaceId)
}

// фильтрация
export function filterTemplates(
  templates: Template[],
  query: string
): Template[] {
  const q = query.trim().toLowerCase()
  if (!q) return templates
  return templates.filter(
    (t) =>
      t.title.toLowerCase().includes(q) || t.template.toLowerCase().includes(q)
  )
}

export function ensureDefaultWorkspace(workspaces: Workspace[]): Workspace[] {
  const hasDefault = workspaces.some((w) => w.id === DEFAULT_WORKSPACE_ID)
  if (!hasDefault) return [DEFAULT_WORKSPACE, ...workspaces]
  return [
    DEFAULT_WORKSPACE,
    ...workspaces.filter((w) => w.id !== DEFAULT_WORKSPACE_ID)
  ]
}

export function resolveWorkspaceId(
  workspaces: Workspace[],
  workspaceId: string
): string {
  return workspaces.some((w) => w.id === workspaceId)
    ? workspaceId
    : DEFAULT_WORKSPACE_ID
}

/**
 * Общий storage для popup и background.
 * Важно: area "local" и один экземпляр — иначе background пишет в local,
 * а popup через useStorage читает из sync, и шаблоны «не видно».
 */

export const templateStorage = new Storage({ area: "local" })
