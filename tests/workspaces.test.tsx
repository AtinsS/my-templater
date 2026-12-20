import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  DEFAULT_WORKSPACE,
  DEFAULT_WORKSPACE_ID,
  type Template,
  type Workspace
} from "~types/types"

vi.mock("@plasmohq/storage/hook", async () => {
  const mod = await import("./mock-storage")
  return { useStorage: mod.useStorage }
})

import IndexPopup from "../popup"
import { readStorage, resetStorage, seedStorage } from "./mock-storage"

function setup(
  templates: Template[],
  workspaces: Workspace[] = [DEFAULT_WORKSPACE]
) {
  seedStorage("templates", templates)
  seedStorage("workspaces", workspaces)
  seedStorage("activeWorkspaceId", DEFAULT_WORKSPACE_ID)
  return render(<IndexPopup />)
}

function getCards() {
  return document.querySelectorAll(".card")
}

beforeEach(() => {
  resetStorage()
  if (!navigator.clipboard) {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true
    })
  } else {
    vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined)
  }
})

describe("пространства шаблонов", () => {
  it("переключение таба показывает только шаблоны выбранного пространства", async () => {
    const user = userEvent.setup()
    setup(
      [
        {
          id: "1",
          title: "Общий шаблон",
          template: "Текст 1",
          workspaceId: DEFAULT_WORKSPACE_ID
        },
        {
          id: "2",
          title: "Рабочий шаблон",
          template: "Текст 2",
          workspaceId: "work"
        }
      ],
      [DEFAULT_WORKSPACE, { id: "work", name: "Работа" }]
    )

    expect(getCards()).toHaveLength(1)
    expect(screen.getByText("Общий шаблон")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Работа" }))

    expect(getCards()).toHaveLength(1)
    expect(screen.getByText("Рабочий шаблон")).toBeInTheDocument()
    expect(screen.queryByText("Общий шаблон")).not.toBeInTheDocument()
  })

  it("поиск работает по всем пространствам и показывает бейдж пространства", async () => {
    const user = userEvent.setup()
    setup(
      [
        {
          id: "1",
          title: "Приветствие",
          template: "Добрый день",
          workspaceId: DEFAULT_WORKSPACE_ID
        },
        {
          id: "2",
          title: "Ответ клиенту",
          template: "Добрый день, спасибо",
          workspaceId: "support"
        }
      ],
      [DEFAULT_WORKSPACE, { id: "support", name: "Поддержка" }]
    )

    // Находимся в «Общее», но находим совпадение и в «Поддержка»
    await user.type(screen.getByPlaceholderText(/поиск/i), "Добрый день")

    expect(getCards()).toHaveLength(2)
    const cards = getCards()
    expect(within(cards[0] as HTMLElement).getByText("Общее")).toBeInTheDocument()
    expect(within(cards[1] as HTMLElement).getByText("Поддержка")).toBeInTheDocument()
    expect(screen.getByText("Найдено: 2")).toBeInTheDocument()

    // Очистка поиска возвращает активное пространство
    await user.click(screen.getByTitle("Очистить поиск"))
    expect(getCards()).toHaveLength(1)
    expect(screen.getByText("Приветствие")).toBeInTheDocument()
  })

  it("создание нового пространства и сохранение шаблона в него", async () => {
    const user = userEvent.setup()
    setup([])

    await user.click(screen.getByTitle("Новое пространство"))
    await user.type(screen.getByPlaceholderText("Название пространства"), "Личное")
    await user.click(screen.getByRole("button", { name: "Создать" }))

    expect(screen.getByRole("button", { name: "Личное" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /новый/i }))
    await user.type(screen.getByLabelText("Название"), "Мой шаблон")
    await user.type(screen.getByLabelText("Текст"), "Содержимое")
    await user.click(screen.getByRole("button", { name: "Добавить" }))

    expect(screen.getByText("Мой шаблон")).toBeInTheDocument()
    const stored = readStorage<Template[]>("templates") ?? []
    expect(stored[0].workspaceId).not.toBe(DEFAULT_WORKSPACE_ID)
  })

  it("редактирование позволяет перенести шаблон в другое пространство", async () => {
    const user = userEvent.setup()
    setup(
      [
        {
          id: "1",
          title: "Черновик",
          template: "Текст",
          workspaceId: DEFAULT_WORKSPACE_ID
        }
      ],
      [DEFAULT_WORKSPACE, { id: "work", name: "Работа" }]
    )

    await user.click(screen.getByTitle("Редактировать"))
    await user.selectOptions(screen.getByLabelText("Пространство"), "work")
    await user.click(screen.getByRole("button", { name: "Сохранить" }))

    // Из «Общее» шаблон ушёл
    expect(getCards()).toHaveLength(0)

    await user.click(screen.getByRole("button", { name: "Работа" }))
    expect(getCards()).toHaveLength(1)
    expect(screen.getByText("Черновик")).toBeInTheDocument()
  })

  it("удаление пространства удаляет его шаблоны и возвращает на «Общее»", async () => {
    const user = userEvent.setup()
    setup(
      [
        {
          id: "1",
          title: "Останется",
          template: "Текст 1",
          workspaceId: DEFAULT_WORKSPACE_ID
        },
        {
          id: "2",
          title: "Удалится",
          template: "Текст 2",
          workspaceId: "work"
        }
      ],
      [DEFAULT_WORKSPACE, { id: "work", name: "Работа" }]
    )

    await user.click(screen.getByRole("button", { name: "Работа" }))
    await user.click(screen.getByTitle("Управление пространствами"))

    const wsSheet = screen
      .getByText("Пространства")
      .closest(".sheet") as HTMLElement
    await user.click(within(wsSheet).getByTitle("Удалить пространство"))

    const deleteAlert = screen
      .getByText(/Удалить пространство «Работа»/)
      .closest(".sheet") as HTMLElement
    expect(within(deleteAlert).getByText(/1 шт/)).toBeInTheDocument()

    await user.click(within(deleteAlert).getByRole("button", { name: "Удалить" }))

    const storedTemplates = readStorage<Template[]>("templates") ?? []
    const storedWorkspaces = readStorage<Workspace[]>("workspaces") ?? []

    expect(storedTemplates).toHaveLength(1)
    expect(storedTemplates[0].id).toBe("1")
    expect(storedWorkspaces).toEqual([DEFAULT_WORKSPACE])
  })
})
