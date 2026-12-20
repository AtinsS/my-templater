import { useMemo, useState } from "react"

import { useStorage } from "@plasmohq/storage/hook"

import {
  ensureDefaultWorkspace,
  filterTemplates,
  filterTemplatesByWorkspace,
  getTemplateWorkspaceId,
  resolveWorkspaceId,
  templateStorage
} from "~lib/helpers"
import {
  type BackupFile,
  DEFAULT_WORKSPACE,
  DEFAULT_WORKSPACE_ID,
  type Template,
  type Workspace
} from "~types/types"

import "./styles.css"

function IndexPopup() {
  const [templates, setTemplates] = useStorage<Template[]>(
    { key: "templates", instance: templateStorage },
    []
  )
  const [storedWorkspaces, setWorkspaces] = useStorage<Workspace[]>(
    { key: "workspaces", instance: templateStorage },
    [DEFAULT_WORKSPACE]
  )
  const [activeWorkspaceId, setActiveWorkspaceId] = useStorage<string>(
    { key: "activeWorkspaceId", instance: templateStorage },
    DEFAULT_WORKSPACE_ID
  )

  const [query, setQuery] = useState("")
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [text, setText] = useState("")
  const [selectedWorkspaceId, setSelectedWorkspaceId] =
    useState<string>(DEFAULT_WORKSPACE_ID)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const [isWsModalOpen, setIsWsModalOpen] = useState(false)
  const [newWsName, setNewWsName] = useState("")
  const [editingWsId, setEditingWsId] = useState<string | null>(null)
  const [editingWsName, setEditingWsName] = useState("")
  const [deleteWsId, setDeleteWsId] = useState<string | null>(null)

  const workspaces = useMemo(
    () => ensureDefaultWorkspace(storedWorkspaces),
    [storedWorkspaces]
  )

  const effectiveActiveId = resolveWorkspaceId(workspaces, activeWorkspaceId)

  const workspaceNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const w of workspaces) {
      map.set(w.id, w.name)
    }
    return map
  }, [workspaces])

  const isSearching = query.trim().length > 0

  // Поиск работает по всем пространствам; без запроса — только активное
  const displayed = useMemo(() => {
    if (isSearching) {
      return filterTemplates(templates, query)
    }
    return filterTemplatesByWorkspace(templates, effectiveActiveId)
  }, [templates, query, isSearching, effectiveActiveId])

  // Действия с шаблонами
  const openCreate = () => {
    setEditingId(null)
    setTitle("")
    setText("")
    setSelectedWorkspaceId(effectiveActiveId)
    setIsModalOpen(true)
  }

  const openEdit = (t: Template) => {
    setEditingId(t.id)
    setTitle(t.title)
    setText(t.template)
    setSelectedWorkspaceId(getTemplateWorkspaceId(t))
    setIsModalOpen(true)
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setEditingId(null)
    setTitle("")
    setText("")
    setSelectedWorkspaceId(effectiveActiveId)
  }

  const handleSave = () => {
    const trimmedTitle = title.trim()
    const trimmedText = text.trim()
    if (!trimmedTitle || !trimmedText) return

    if (editingId) {
      setTemplates(
        templates.map((t) =>
          t.id === editingId
            ? {
                ...t,
                title: trimmedTitle,
                template: trimmedText,
                workspaceId: selectedWorkspaceId
              }
            : t
        )
      )
    } else {
      const newTemplate: Template = {
        id: crypto.randomUUID(),
        title: trimmedTitle,
        template: trimmedText,
        workspaceId: selectedWorkspaceId
      }
      setTemplates([newTemplate, ...templates])
      if (selectedWorkspaceId !== effectiveActiveId) {
        setActiveWorkspaceId(selectedWorkspaceId)
      }
    }

    closeModal()
  }

  const handleCopy = async (t: Template) => {
    await navigator.clipboard.writeText(t.template)
    setCopiedId(t.id)
    setTimeout(() => setCopiedId(null), 1200)
  }

  const handleDelete = () => {
    setTemplates(templates.filter((t) => t.id !== deleteId))
    setDeleteId(null)
  }

  // Действия с пространствами
  const selectWorkspace = (id: string) => {
    setActiveWorkspaceId(id)
    setQuery("")
  }

  const openWsManager = () => {
    setNewWsName("")
    setEditingWsId(null)
    setEditingWsName("")
    setIsWsModalOpen(true)
  }

  const closeWsManager = () => {
    setIsWsModalOpen(false)
    setNewWsName("")
    setEditingWsId(null)
    setEditingWsName("")
  }

  const handleCreateWorkspace = () => {
    const trimmed = newWsName.trim()
    if (!trimmed) return
    if (
      workspaces.some((w) => w.name.toLowerCase() === trimmed.toLowerCase())
    ) {
      return
    }

    const created: Workspace = {
      id: crypto.randomUUID(),
      name: trimmed
    }
    setWorkspaces([...workspaces, created])
    setActiveWorkspaceId(created.id)
    setQuery("")
    setNewWsName("")
    closeWsManager()
  }

  const startRenameWorkspace = (w: Workspace) => {
    if (w.id === DEFAULT_WORKSPACE_ID) return
    setEditingWsId(w.id)
    setEditingWsName(w.name)
  }

  const handleRenameWorkspace = () => {
    if (!editingWsId || editingWsId === DEFAULT_WORKSPACE_ID) return
    const trimmed = editingWsName.trim()
    if (!trimmed) return
    if (
      workspaces.some(
        (w) =>
          w.id !== editingWsId &&
          w.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      return
    }

    setWorkspaces(
      workspaces.map((w) =>
        w.id === editingWsId ? { ...w, name: trimmed } : w
      )
    )
    setEditingWsId(null)
    setEditingWsName("")
  }

  const handleDeleteWorkspace = () => {
    if (!deleteWsId || deleteWsId === DEFAULT_WORKSPACE_ID) return

    setTemplates(
      templates.filter((t) => getTemplateWorkspaceId(t) !== deleteWsId)
    )
    setWorkspaces(workspaces.filter((w) => w.id !== deleteWsId))
    if (activeWorkspaceId === deleteWsId) {
      setActiveWorkspaceId(DEFAULT_WORKSPACE_ID)
    }
    setDeleteWsId(null)
  }

  const canSave = title.trim().length > 0 && text.trim().length > 0
  const canCreateWs = newWsName.trim().length > 0
  const canRenameWs = editingWsName.trim().length > 0

  const wsToDelete = deleteWsId
    ? workspaces.find((w) => w.id === deleteWsId)
    : null
  const wsToDeleteCount = deleteWsId
    ? filterTemplatesByWorkspace(templates, deleteWsId).length
    : 0

  // Экспорт
  const handleExport = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const payload: BackupFile = {
      app: "my-templater",
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      workspaces,
      templates: templates.map((t) => ({
        ...t,
        workspaceId: getTemplateWorkspaceId(t)
      }))
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json"
    })
    const url = URL.createObjectURL(blob)
    const a = e.currentTarget
    a.href = url
    a.download = `my-templater-${new Date().toISOString().slice(0, 10)}.json`
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  // Импорт (поддерживает v1, голый массив и v2 с workspaces)
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const parsed: unknown = JSON.parse(await file.text())
      const isLegacyArray = Array.isArray(parsed)
      const importedTemplates: unknown[] = isLegacyArray
        ? parsed
        : parsed && typeof parsed === "object" && "templates" in parsed
          ? Array.isArray((parsed as BackupFile).templates)
            ? (parsed as BackupFile).templates
            : []
          : []

      const importedWorkspaces: Workspace[] =
        !isLegacyArray &&
        parsed &&
        typeof parsed === "object" &&
        Array.isArray((parsed as BackupFile).workspaces)
          ? ((parsed as BackupFile).workspaces ?? [])
          : []

      const idRemap = new Map<string, string>()
      const mergedWorkspaces = [...workspaces]

      for (const ws of importedWorkspaces) {
        if (!ws || typeof ws.name !== "string" || !ws.name.trim()) continue
        if (ws.id === DEFAULT_WORKSPACE_ID) continue
        if (
          typeof ws.id === "string" &&
          mergedWorkspaces.some((w) => w.id === ws.id)
        ) {
          continue
        }

        const trimmedName = ws.name.trim()
        const hasSameName = mergedWorkspaces.some(
          (w) => w.name.toLowerCase() === trimmedName.toLowerCase()
        )

        if (hasSameName) {
          if (typeof ws.id === "string") {
            idRemap.set(ws.id, DEFAULT_WORKSPACE_ID)
          }
          continue
        }

        const resolvedId =
          typeof ws.id === "string" && ws.id.length > 0
            ? ws.id
            : crypto.randomUUID()

        mergedWorkspaces.push({ id: resolvedId, name: trimmedName })
        if (typeof ws.id === "string") {
          idRemap.set(ws.id, resolvedId)
        }
      }

      const validWsIds = new Set(mergedWorkspaces.map((w) => w.id))
      const normalizedTemplates: Template[] = importedTemplates
        .filter(
          (item): item is Template =>
            Boolean(item) &&
            typeof item === "object" &&
            typeof (item as Template).title === "string" &&
            typeof (item as Template).template === "string"
        )
        .map((t) => {
          const rawWsId = t.workspaceId ?? DEFAULT_WORKSPACE_ID
          const mappedWsId = idRemap.get(rawWsId) ?? rawWsId
          const workspaceId = validWsIds.has(mappedWsId)
            ? mappedWsId
            : DEFAULT_WORKSPACE_ID

          return {
            id: crypto.randomUUID(),
            title: t.title,
            template: t.template,
            workspaceId
          }
        })

      if (mergedWorkspaces.length !== workspaces.length) {
        setWorkspaces(mergedWorkspaces)
      }
      if (normalizedTemplates.length > 0) {
        setTemplates([...normalizedTemplates, ...templates])
      }
    } catch (error) {
      console.error("[My Templater] Ошибка при импорте:", error)
    } finally {
      e.target.value = ""
    }
  }

  const activeWorkspaceName =
    workspaceNameById.get(effectiveActiveId) ?? DEFAULT_WORKSPACE.name

  return (
    <div className="popup">
      <header className="header">
        <div className="brand">
          <div className="brand-icon">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M3 3.5h10M3 8h10M3 12.5h6"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="brand-text">
            <span className="brand-name">Мои шаблоны</span>
            <span className="brand-count">
              {isSearching
                ? `Найдено: ${displayed.length}`
                : displayed.length === 0
                  ? "пусто"
                  : `${displayed.length} шт.`}
            </span>
          </div>
        </div>

        <button className="btn-primary" onClick={openCreate}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path
              d="M7 2v10M2 7h10"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          Новый
        </button>
      </header>

      <div className="ws-bar">
        <div className="ws-tabs">
          {workspaces.map((w) => (
            <button
              key={w.id}
              type="button"
              className={`ws-tab ${effectiveActiveId === w.id ? "is-active" : ""}`}
              onClick={() => selectWorkspace(w.id)}>
              {w.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={openWsManager}
          title="Управление пространствами">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <circle
              cx="7"
              cy="7"
              r="2"
              stroke="currentColor"
              strokeWidth="1.3"
            />
            <path
              d="M7 1.5v1.3M7 11.2v1.3M1.5 7h1.3M11.2 7h1.3M3.1 3.1l.9.9M10 10l.9.9M10.9 3.1l-.9.9M4 10l-.9.9"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      {templates.length > 0 && (
        <div className="search-wrap">
          <svg
            className="search-icon"
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none">
            <circle
              cx="6"
              cy="6"
              r="4.2"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M9.2 9.2L12 12"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <input
            className="search-input"
            type="text"
            placeholder="Поиск по всем пространствам…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query.length > 0 && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setQuery("")}
              title="Очистить поиск">
              ×
            </button>
          )}
        </div>
      )}

      <div className="list">
        {templates.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <rect
                  x="5"
                  y="4"
                  width="18"
                  height="20"
                  rx="3"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="M9 10h10M9 14h10M9 18h6"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="empty-title">Нет шаблонов</div>
            <div className="empty-desc">
              Пока что пусто, но ты можешь это изменить
            </div>
          </div>
        ) : displayed.length === 0 ? (
          <div className="empty empty--compact">
            <div className="empty-title">
              {isSearching ? "Ничего не найдено" : "Пространство пусто"}
            </div>
            <div className="empty-desc">
              {isSearching
                ? "Попробуй другой запрос"
                : `В пространстве «${activeWorkspaceName}» пока нет шаблонов`}
            </div>
          </div>
        ) : (
          displayed.map((t) => {
            const wsId = getTemplateWorkspaceId(t)
            const wsName =
              workspaceNameById.get(wsId) ?? DEFAULT_WORKSPACE.name

            return (
              <article key={t.id} className="card">
                <div className="card-top">
                  <h3 className="card-title">{t.title}</h3>
                  <div className="card-actions">
                    <button
                      className={`icon-btn ${copiedId === t.id ? "is-ok" : ""}`}
                      onClick={() => handleCopy(t)}
                      title="Копировать">
                      {copiedId === t.id ? (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 14 14"
                          fill="none">
                          <path
                            d="M3 7.2l2.6 2.6L11 4.5"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 14 14"
                          fill="none">
                          <rect
                            x="4.5"
                            y="4.5"
                            width="7"
                            height="7"
                            rx="1.5"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                          <path
                            d="M9.5 4.5V3.2A1.2 1.2 0 008.3 2H3.2A1.2 1.2 0 002 3.2v5.1A1.2 1.2 0 003.2 9.5H4.5"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                        </svg>
                      )}
                    </button>
                    <button
                      className="icon-btn"
                      onClick={() => openEdit(t)}
                      title="Редактировать">
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 14 14"
                        fill="none">
                        <path
                          d="M8.2 3.2l2.6 2.6M3 11l.7-2.6 6-6a1.2 1.2 0 011.7 0l1 1a1.2 1.2 0 010 1.7l-6 6L3 11z"
                          stroke="currentColor"
                          strokeWidth="1.3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                    <button
                      className="icon-btn icon-btn--danger"
                      onClick={() => setDeleteId(t.id)}
                      title="Удалить">
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 14 14"
                        fill="none">
                        <path
                          d="M3 4.5h8M5.5 4.5V3.2A1.2 1.2 0 016.7 2h.6a1.2 1.2 0 011.2 1.2v1.3M4.2 4.5l.5 6.2A1.3 1.3 0 006 11.8h2a1.3 1.3 0 001.3-1.1l.5-6.2"
                          stroke="currentColor"
                          strokeWidth="1.3"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
                <p className="card-text">{t.template}</p>
                {isSearching && (
                  <div className="card-meta">
                    <span className="card-badge">{wsName}</span>
                  </div>
                )}
              </article>
            )
          })
        )}
      </div>

      {/* {Модалка Редактировать/новый шаблон} */}
      {isModalOpen && (
        <div className="overlay" onClick={closeModal}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">
              {editingId ? "Редактировать шаблон" : "Новый шаблон"}
            </div>

            <label className="label" htmlFor="tpl-title">
              Название
            </label>
            <input
              id="tpl-title"
              className="field"
              type="text"
              placeholder="Приветствие"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />

            <label className="label" htmlFor="tpl-workspace">
              Пространство
            </label>
            <select
              id="tpl-workspace"
              className="field"
              value={selectedWorkspaceId}
              onChange={(e) => setSelectedWorkspaceId(e.target.value)}>
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>

            <label className="label" htmlFor="tpl-text">
              Текст
            </label>
            <textarea
              id="tpl-text"
              className="field field--area"
              placeholder="**Добрый день**"
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />

            <div className="sheet-actions">
              <button className="btn-secondary" onClick={closeModal}>
                Отмена
              </button>
              <button
                className="btn-primary btn-primary--block"
                disabled={!canSave}
                onClick={handleSave}>
                {editingId ? "Сохранить" : "Добавить"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Управление пространствами */}
      {isWsModalOpen && (
        <div className="overlay" onClick={closeWsManager}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">Пространства</div>

            <div className="ws-manager-create">
              <input
                className="field"
                type="text"
                placeholder="Название пространства"
                value={newWsName}
                onChange={(e) => setNewWsName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && canCreateWs) {
                    handleCreateWorkspace()
                  }
                }}
                autoFocus
              />
              <button
                type="button"
                className="btn-primary"
                disabled={!canCreateWs}
                onClick={handleCreateWorkspace}>
                Создать
              </button>
            </div>

            <div className="ws-list">
              {workspaces.map((w) => {
                const isDefault = w.id === DEFAULT_WORKSPACE_ID
                const isRenaming = editingWsId === w.id

                return (
                  <div key={w.id} className="ws-item">
                    {isRenaming ? (
                      <div className="ws-item-edit">
                        <input
                          className="field"
                          type="text"
                          value={editingWsName}
                          onChange={(e) => setEditingWsName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && canRenameWs) {
                              handleRenameWorkspace()
                            }
                            if (e.key === "Escape") {
                              setEditingWsId(null)
                            }
                          }}
                          autoFocus
                        />
                        <button
                          type="button"
                          className="icon-btn is-ok"
                          disabled={!canRenameWs}
                          onClick={handleRenameWorkspace}
                          title="Сохранить название">
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 14 14"
                            fill="none">
                            <path
                              d="M3 7.2l2.6 2.6L11 4.5"
                              stroke="currentColor"
                              strokeWidth="1.7"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setEditingWsId(null)}
                          title="Отмена">
                          ×
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="ws-item-name">{w.name}</span>
                        {isDefault ? (
                          <span className="ws-item-tag">по умолчанию</span>
                        ) : (
                          <div className="card-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => startRenameWorkspace(w)}
                              title="Переименовать пространство">
                              <svg
                                width="14"
                                height="14"
                                viewBox="0 0 14 14"
                                fill="none">
                                <path
                                  d="M8.2 3.2l2.6 2.6M3 11l.7-2.6 6-6a1.2 1.2 0 011.7 0l1 1a1.2 1.2 0 010 1.7l-6 6L3 11z"
                                  stroke="currentColor"
                                  strokeWidth="1.3"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn--danger"
                              onClick={() => setDeleteWsId(w.id)}
                              title="Удалить пространство">
                              <svg
                                width="14"
                                height="14"
                                viewBox="0 0 14 14"
                                fill="none">
                                <path
                                  d="M3 4.5h8M5.5 4.5V3.2A1.2 1.2 0 016.7 2h.6a1.2 1.2 0 011.2 1.2v1.3M4.2 4.5l.5 6.2A1.3 1.3 0 006 11.8h2a1.3 1.3 0 001.3-1.1l.5-6.2"
                                  stroke="currentColor"
                                  strokeWidth="1.3"
                                  strokeLinecap="round"
                                />
                              </svg>
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="sheet-actions">
              <button className="btn-secondary" onClick={closeWsManager}>
                Готово
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Подтверждение удаления шаблона */}
      {deleteId && (
        <div className="overlay" onClick={() => setDeleteId(null)}>
          <div
            className="sheet sheet--alert"
            onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">Удалить шаблон?</div>
            <p className="alert-text">
              Шаблон будет удалён навсегда! Прям вот совсем навсегда!
            </p>
            <div className="sheet-actions">
              <button
                className="btn-secondary"
                onClick={() => setDeleteId(null)}>
                Отмена
              </button>
              <button className="btn-danger" onClick={handleDelete}>
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Подтверждение удаления пространства */}
      {deleteWsId && wsToDelete && (
        <div className="overlay" onClick={() => setDeleteWsId(null)}>
          <div
            className="sheet sheet--alert"
            onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">
              Удалить пространство «{wsToDelete.name}»?
            </div>
            <p className="alert-text">
              {wsToDeleteCount > 0
                ? `Вместе с пространством будут удалены все шаблоны в нём (${wsToDeleteCount} шт.). Это действие необратимо.`
                : "Пространство будет удалено навсегда."}
            </p>
            <div className="sheet-actions">
              <button
                className="btn-secondary"
                onClick={() => setDeleteWsId(null)}>
                Отмена
              </button>
              <button className="btn-danger" onClick={handleDeleteWorkspace}>
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="links">
        <a href="https://github.com/AtinsS" target="_blank" className="my-link">
          Мой Github
        </a>
        {templates.length > 0 && (
          <a className="download" onClick={handleExport}>
            Экспорт
          </a>
        )}
        <label className="download import">
          Импорт
          <input
            type="file"
            accept=".json,application/json"
            hidden
            onChange={handleFileChange}
          />
        </label>
      </div>
    </div>
  )
}

export default IndexPopup
