// Copyright (c) 2026 The Brave Authors. All rights reserved.
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this file,
// You can obtain one at https://mozilla.org/MPL/2.0/.

import * as React from 'react'

type SectionKind = 'pins' | 'notes' | 'tasks'
type Todo = { id: string; text: string; done: boolean; createdAt: number; order: number }
type Section = {
  id: string; kind: SectionKind; title: string; color: string
  x: number; y: number; w: number; h: number; updatedAt: number
}
type Bookmark = {
  id: string; title: string; url: string; notes?: string; color?: string
  sectionId: string | null; createdAt: number; updatedAt: number; kind?: undefined
}
type Note = {
  id: string; kind: 'note'; title: string; body: string; sectionId: string
  createdAt: number; updatedAt: number
}
type TaskCard = {
  id: string; kind: 'tasks'; title: string; todos: Todo[]; sectionId: string
  createdAt: number; updatedAt: number
}
type BoardItem = Bookmark | Note | TaskCard
type Board = { pins: BoardItem[]; sections: Section[] }
type Props = { onExit: () => void }

const PINS_KEY = 'sitemarker.pins.v1'
const SECTIONS_KEY = 'sitemarker.sections.v1'
const UI_KEY = 'sitemarker.ui.v1'
const COLORS = ['#315b4b', '#36536b', '#604867', '#72563b', '#496347', '#684b52', '#3d6266']
const APPS = [
  ['Account', 'https://myaccount.google.com/', 'myaccount.google.com'],
  ['Search', 'https://www.google.com/', 'google.com'],
  ['Maps', 'https://maps.google.com/', 'maps.google.com'],
  ['YouTube', 'https://www.youtube.com/', 'youtube.com'],
  ['Gmail', 'https://mail.google.com/', 'mail.google.com'],
  ['Drive', 'https://drive.google.com/', 'drive.google.com'],
  ['Calendar', 'https://calendar.google.com/', 'calendar.google.com'],
  ['Photos', 'https://photos.google.com/', 'photos.google.com'],
  ['Meet', 'https://meet.google.com/', 'meet.google.com'],
  ['Docs', 'https://docs.google.com/document/', 'docs.google.com'],
  ['Sheets', 'https://docs.google.com/spreadsheets/', 'docs.google.com'],
  ['Slides', 'https://docs.google.com/presentation/', 'docs.google.com'],
  ['Gemini', 'https://gemini.google.com/', 'gemini.google.com'],
  ['News', 'https://news.google.com/', 'news.google.com'],
  ['Translate', 'https://translate.google.com/', 'translate.google.com'],
  ['Keep', 'https://keep.google.com/', 'keep.google.com'],
  ['Chat', 'https://chat.google.com/', 'chat.google.com'],
  ['Contacts', 'https://contacts.google.com/', 'contacts.google.com'],
  ['Classroom', 'https://classroom.google.com/', 'classroom.google.com'],
  ['Forms', 'https://docs.google.com/forms/', 'docs.google.com'],
  ['Earth', 'https://earth.google.com/', 'earth.google.com'],
  ['Books', 'https://books.google.com/', 'books.google.com'],
  ['Finance', 'https://www.google.com/finance/', 'google.com'],
  ['Scholar', 'https://scholar.google.com/', 'scholar.google.com'],
] as const

const makeId = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto
  ? crypto.randomUUID()
  : Date.now().toString(36) + Math.random().toString(36).slice(2)

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    return raw === null ? fallback : JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function normalizeSection(raw: Partial<Section> & { kind?: string; title?: string }, index: number): Section {
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : makeId(),
    kind: raw.kind === 'notes' || raw.kind === 'tasks' ? raw.kind : 'pins',
    title: typeof raw.title === 'string' ? raw.title : 'New group',
    color: typeof raw.color === 'string' && /^#[0-9a-f]{6}$/i.test(raw.color)
      ? raw.color : COLORS[index % COLORS.length],
    x: Number.isFinite(Number(raw.x)) ? Number(raw.x) : 32 + index * 24,
    y: Number.isFinite(Number(raw.y)) ? Number(raw.y) : 32 + index * 24,
    w: Number.isFinite(Number(raw.w)) ? Number(raw.w) : 420,
    h: Number.isFinite(Number(raw.h)) ? Number(raw.h) : 300,
    updatedAt: Number(raw.updatedAt) || Date.now(),
  }
}

function loadBoard(): Board {
  const rawPins = readStorage<unknown>(PINS_KEY, [])
  const rawSections = readStorage<unknown>(SECTIONS_KEY, [])
  let hadSections = false
  try {
    hadSections = window.localStorage.getItem(SECTIONS_KEY) !== null
  } catch {
    // Continue with an empty board when storage is unavailable.
  }
  const pins = Array.isArray(rawPins)
    ? rawPins.filter((item): item is BoardItem => !!item && typeof item === 'object' &&
      (typeof (item as Bookmark).url === 'string' ||
        (item as Note).kind === 'note' || (item as TaskCard).kind === 'tasks'))
    : []
  const sections = Array.isArray(rawSections)
    ? rawSections.map((item, index) => normalizeSection(item, index))
    : []

  if (!sections.length && !hadSections) {
    sections.push(normalizeSection({ title: 'My pins', kind: 'pins' }, 0))
  }
  const ensure = (kind: SectionKind) => {
    let section = sections.find(item => item.kind === kind)
    if (!section) {
      section = normalizeSection({ title: kind === 'notes' ? 'Notes' : 'Tasks', kind }, sections.length)
      sections.push(section)
    }
    return section
  }
  pins.forEach(item => {
    if (item.kind === 'note') {
      if (!sections.some(section => section.id === item.sectionId && section.kind === 'notes')) {
        item.sectionId = ensure('notes').id
      }
    } else if (item.kind === 'tasks') {
      if (!sections.some(section => section.id === item.sectionId && section.kind === 'tasks')) {
        item.sectionId = ensure('tasks').id
      }
      item.todos = Array.isArray(item.todos) ? item.todos : []
    } else if (item.sectionId && !sections.some(section => section.id === item.sectionId && section.kind === 'pins')) {
      item.sectionId = sections.find(section => section.kind === 'pins')?.id || null
    } else if (!item.sectionId && !hadSections) {
      item.sectionId = sections.find(section => section.kind === 'pins')?.id || null
    }
  })
  return { pins, sections }
}

const css = [
  '.sm-root{position:fixed;inset:0;z-index:9999;overflow:auto;background:#121714;color:#e8eee9;font:14px/1.5 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color-scheme:dark}',
  '.sm-root *{box-sizing:border-box}.sm-root button,.sm-root input,.sm-root textarea,.sm-root select{font:inherit}.sm-root button{cursor:pointer}',
  '.sm-top{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:22px;min-height:76px;padding:12px 26px;background:#121714ed;border-bottom:1px solid #29352d;backdrop-filter:blur(16px)}',
  '.sm-brand{display:flex;align-items:center;gap:10px;min-width:170px;color:#f0f6f1;font-size:18px;font-weight:700;letter-spacing:-.4px}.sm-brand svg{width:36px;height:36px;flex:none}',
  '.sm-search{display:flex;align-items:center;gap:10px;max-width:660px;flex:1;margin:0 auto;height:44px;padding:0 15px;background:#1d2621;border:1px solid #344239;border-radius:13px;color:#9aa99e}.sm-search:focus-within{border-color:#00bf63;box-shadow:0 0 0 3px #00bf6325}.sm-search input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#eaf2ec}.sm-search input::placeholder{color:#84948a}',
  '.sm-actions,.sm-toolbar{display:flex;align-items:center;gap:7px}.sm-actions{margin-left:auto}.sm-button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:38px;padding:0 12px;border:1px solid #39473e;border-radius:10px;background:#202a24;color:#e6eee8;white-space:nowrap}.sm-button:hover{background:#2a382f;border-color:#506457}.sm-button.primary{background:#00b45d;border-color:#00b45d;color:#061b10;font-weight:700}.sm-button.primary:hover{background:#00c466}.sm-icon-button{width:40px;padding:0;font-size:18px}',
  '.sm-apps-wrap{position:relative}.sm-apps-panel{position:absolute;top:49px;right:-36px;width:330px;max-height:min(560px,calc(100vh - 100px));overflow:auto;padding:15px;background:#202923;border:1px solid #3b493f;border-radius:19px;box-shadow:0 18px 60px #0009}.sm-apps-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.sm-app{display:flex;min-height:86px;flex-direction:column;align-items:center;justify-content:center;gap:7px;padding:8px 4px;border-radius:12px;color:#e8eee9;text-decoration:none}.sm-app:hover,.sm-app:focus-visible{background:#344238;outline:none}.sm-app-icon{position:relative;display:grid;place-items:center;width:42px;height:42px;border-radius:14px;background:#2c382f;color:#c7f4d8;font-size:15px;font-weight:700}.sm-app-icon img{position:absolute;width:30px;height:30px;object-fit:contain}.sm-app span:last-child{font-size:12px}',
  '.sm-main{width:100%;max-width:none;margin:0;padding:24px 26px 44px}.sm-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:18px}.sm-heading h1{margin:0;color:#f2f7f3;font-size:23px;font-weight:650;letter-spacing:-.6px}.sm-subtitle{margin-top:3px;color:#91a197;font-size:12px}.sm-toolbar select{height:38px;padding:0 11px;border:1px solid #39473e;border-radius:10px;background:#202a24;color:#e6eee8}',
  '.sm-board{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));align-items:start;gap:15px;width:100%}.sm-section{min-width:0;overflow:hidden;background:#19211c;border:1px solid #303d34;border-radius:17px;box-shadow:0 8px 28px #0002}.sm-section.drop{border-color:#00bf63;box-shadow:0 0 0 2px #00bf6355}.sm-section-head{display:flex;align-items:center;gap:9px;padding:13px 15px;border-bottom:1px solid #2b372e;background:#202a24}.sm-dot{width:10px;height:10px;flex:none;border-radius:50%}.sm-section-title{min-width:0;flex:1;color:#eef4ef;font-size:14px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sm-count{color:#8fa095;font-size:11px;font-variant-numeric:tabular-nums}.sm-head-action{width:29px;height:29px;padding:0;border:0;border-radius:8px;background:transparent;color:#a5b3a9}.sm-head-action:hover{background:#354239;color:#fff}.sm-section-body{min-height:115px;padding:14px}',
  '.sm-pins{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:9px}.sm-pin{position:relative;display:flex;align-items:center;gap:10px;min-width:0;min-height:63px;padding:9px;border:1px solid #354238;border-radius:12px;background:#222d26}.sm-pin:hover{border-color:#00bf63;background:#28382d}.sm-pin-link{display:flex;align-items:center;gap:9px;min-width:0;flex:1;color:#e9f1eb;text-decoration:none}.sm-pin img{width:28px;height:28px;flex:none;border-radius:8px}.sm-pin-copy{display:flex;flex-direction:column;min-width:0}.sm-pin-title{overflow:hidden;color:#eff5f0;font-weight:600;text-overflow:ellipsis;white-space:nowrap}.sm-pin-host{overflow:hidden;color:#8d9e92;font-size:11px;text-overflow:ellipsis;white-space:nowrap}.sm-pin-edit{display:none;width:23px;height:23px;border:0;border-radius:6px;background:#344238;color:#fff}.sm-pin:hover .sm-pin-edit,.sm-pin:focus-within .sm-pin-edit{display:block}.sm-empty{padding:28px 10px;color:#7f9085;text-align:center;font-size:13px}',
  '.sm-note{margin-bottom:9px;padding:11px;border:1px solid #344238;border-radius:12px;background:#222d26}.sm-note input,.sm-note textarea{display:block;width:100%;border:0;outline:0;background:transparent;color:#eef4ef}.sm-note input{margin-bottom:7px;font-weight:650}.sm-note textarea{min-height:65px;resize:vertical;color:#bdc9c0}.sm-note-foot{display:flex;justify-content:flex-end;margin-top:5px}.sm-task-list{display:grid;gap:7px;margin:0 0 11px;padding:0;list-style:none}.sm-task{display:flex;align-items:center;gap:9px;padding:8px;border-radius:9px;background:#222d26}.sm-task input{accent-color:#00bf63}.sm-task span{flex:1;min-width:0;overflow-wrap:anywhere}.sm-task.done span{color:#7f9085;text-decoration:line-through}.sm-task button{border:0;background:transparent;color:#8d9e92}.sm-add-task{display:flex;gap:8px}.sm-add-task input,.sm-modal input,.sm-modal textarea,.sm-modal select{width:100%;min-width:0;padding:10px 12px;border:1px solid #3b493f;border-radius:10px;outline:0;background:#18211b;color:#edf4ee}.sm-add-task input:focus,.sm-modal input:focus,.sm-modal textarea:focus,.sm-modal select:focus{border-color:#00bf63}',
  '.sm-empty-board{grid-column:1/-1;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px;min-height:280px;padding:30px;border:1px dashed #3a493e;border-radius:18px;color:#91a197;text-align:center}.sm-empty-board strong{color:#e8eee9;font-size:18px}.sm-footer{padding:27px 0 0;color:#63746a;font-size:11px;text-align:center}',
  '.sm-modal-backdrop{position:fixed;inset:0;z-index:40;display:grid;place-items:center;padding:20px;background:#0009}.sm-modal{width:min(480px,100%);padding:22px;border:1px solid #3b493f;border-radius:18px;background:#202923;box-shadow:0 22px 80px #000b}.sm-modal h2{margin:0 0 16px;color:#f0f6f1;font-size:18px}.sm-field{display:grid;gap:6px;margin-bottom:13px;color:#adbbb1;font-size:12px}.sm-modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}',
  '@media(max-width:900px){.sm-top{flex-wrap:wrap;padding:12px 16px;gap:10px}.sm-brand{min-width:unset}.sm-search{order:3;max-width:none;flex-basis:100%}.sm-actions{gap:5px}.sm-main{padding:20px 16px 36px}.sm-button{padding:0 9px}.sm-label{display:none}}',
  '@media(max-width:560px){.sm-top{min-height:unset}.sm-brand span{display:none}.sm-heading{align-items:flex-start;flex-direction:column}.sm-toolbar{flex-wrap:wrap}.sm-apps-panel{right:-68px;width:min(330px,calc(100vw - 24px))}.sm-board{grid-template-columns:1fr}}',
  '.sm-light{background:#f5f6f3;color:#253129;color-scheme:light}.sm-light .sm-top{background:#f7f8f6ed;border-color:#e0e6df}.sm-light .sm-brand,.sm-light .sm-heading h1{color:#19241d}.sm-light .sm-search,.sm-light .sm-apps-panel,.sm-light .sm-modal{background:#fff;border-color:#dce4dc;color:#344239}.sm-light .sm-search input,.sm-light .sm-modal h2,.sm-light .sm-modal input,.sm-light .sm-modal textarea,.sm-light .sm-modal select{color:#1d2a21}.sm-light .sm-button,.sm-light .sm-toolbar select{background:#fff;border-color:#d5ded6;color:#29372e}.sm-light .sm-button.primary{background:#00bf63;border-color:#00bf63;color:#062112}.sm-light .sm-section{background:#fff;border-color:#dbe4dc}.sm-light .sm-section-head{background:#f2f5f1;border-color:#e2e9e2}.sm-light .sm-section-title,.sm-light .sm-pin-title{color:#1c2a20}.sm-light .sm-count,.sm-light .sm-subtitle{color:#6d7c71}.sm-light .sm-pin,.sm-light .sm-note,.sm-light .sm-task{background:#f4f7f3;border-color:#e0e7e0;color:#29372e}.sm-light .sm-pin-link,.sm-light .sm-task span{color:#26352a}.sm-light .sm-app{color:#243329}.sm-light .sm-app:hover{background:#edf4ee}.sm-light .sm-app-icon{background:#edf4ee}.sm-light .sm-empty-board{border-color:#ccd8cf}.sm-light .sm-empty-board strong{color:#27382c}.sm-light .sm-empty{color:#77847a}.sm-light .sm-note input,.sm-light .sm-note textarea{color:#26352a}.sm-light .sm-add-task input{background:#fff;border-color:#d7e1d8;color:#29372e}.sm-light .sm-head-action{color:#66766a}.sm-light .sm-section.drop{border-color:#00a955}'
].join('\n')

function SiteMarkerPage ({ onExit }: Props) {
  const [board, setBoard] = React.useState<Board>(() => loadBoard())
  const [theme, setTheme] = React.useState<'dark' | 'light'>(() =>
    readStorage<{ theme?: string }>(UI_KEY, {}).theme === 'light' ? 'light' : 'dark')
  const [sort, setSort] = React.useState<'manual' | 'az' | 'new'>(() => {
    const saved = readStorage<{ sort?: string }>(UI_KEY, {}).sort
    return saved === 'az' || saved === 'new' ? saved : 'manual'
  })
  const [filter, setFilter] = React.useState('')
  const [appsOpen, setAppsOpen] = React.useState(false)
  const [modalOpen, setModalOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [pinTitle, setPinTitle] = React.useState('')
  const [pinUrl, setPinUrl] = React.useState('')
  const [pinSection, setPinSection] = React.useState('')
  const [taskDraft, setTaskDraft] = React.useState('')
  const [draggedId, setDraggedId] = React.useState<string | null>(null)
  const [dragTarget, setDragTarget] = React.useState<string | null>(null)
  const appsWrap = React.useRef<HTMLDivElement>(null)
  const importInput = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    try {
      window.localStorage.setItem(PINS_KEY, JSON.stringify(board.pins))
      window.localStorage.setItem(SECTIONS_KEY, JSON.stringify(board.sections))
      window.localStorage.setItem(UI_KEY, JSON.stringify({ sort, theme }))
    } catch (error) {
      console.error('[SiteMarker] Could not save board', error)
    }
  }, [board, sort, theme])

  React.useEffect(() => {
    if (!appsOpen) return
    const outside = (event: PointerEvent) => {
      if (appsWrap.current && !appsWrap.current.contains(event.target as Node)) setAppsOpen(false)
    }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setAppsOpen(false) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [appsOpen])

  const bookmarks = board.pins.filter((item): item is Bookmark => 'url' in item && !!item.url)
  const visibleBookmarks = bookmarks.filter(item =>
    (item.title + ' ' + item.url + ' ' + (item.notes || '')).toLowerCase().includes(filter.toLowerCase()))
  const hasLoosePins = visibleBookmarks.some(item =>
    !item.sectionId || !board.sections.some(section => section.id === item.sectionId && section.kind === 'pins'))
  const renderedSections = hasLoosePins
    ? [...board.sections, {
      id: '__unassigned__', kind: 'pins' as const, title: 'Unsorted', color: '#47574b',
      x: 0, y: 0, w: 420, h: 300, updatedAt: 0,
    }]
    : board.sections
  const updateItem = (id: string, patch: Partial<BoardItem>) => {
    setBoard(previous => ({
      ...previous,
      pins: previous.pins.map(item => item.id === id
        ? { ...item, ...patch, updatedAt: Date.now() } as BoardItem : item),
    }))
  }

  const ensureSection = (kind: SectionKind, title: string) => {
    const found = board.sections.find(section => section.kind === kind)
    if (found) return found
    const created = normalizeSection({ kind, title }, board.sections.length)
    setBoard(previous => ({ ...previous, sections: [...previous.sections, created] }))
    return created
  }

  const openPinDialog = (pin?: Bookmark) => {
    setEditingId(pin?.id || null)
    setPinTitle(pin?.title || '')
    setPinUrl(pin?.url || '')
    setPinSection(pin?.sectionId || board.sections.find(item => item.kind === 'pins')?.id || '')
    setModalOpen(true)
  }

  const savePin = (event: React.FormEvent) => {
    event.preventDefault()
    const raw = pinUrl.trim()
    if (!raw) return
    const normalized = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : 'https://' + raw
    let parsed: URL
    try {
      parsed = new URL(normalized)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return
    } catch {
      return
    }
    const now = Date.now()
    if (editingId) {
      updateItem(editingId, {
        title: pinTitle.trim() || parsed.hostname, url: normalized, sectionId: pinSection || null,
      })
    } else {
      const created: Bookmark = {
        id: makeId(), title: pinTitle.trim() || parsed.hostname, url: normalized,
        sectionId: pinSection || null, createdAt: now, updatedAt: now,
      }
      setBoard(previous => ({ ...previous, pins: [...previous.pins, created] }))
    }
    setModalOpen(false)
  }

  const addNote = () => {
    const section = ensureSection('notes', 'Notes')
    const now = Date.now()
    const note: Note = {
      id: makeId(), kind: 'note', title: '', body: '', sectionId: section.id,
      createdAt: now, updatedAt: now,
    }
    setBoard(previous => ({ ...previous, pins: [...previous.pins, note] }))
  }

  const addTasks = () => {
    const section = ensureSection('tasks', 'Tasks')
    if (board.pins.some(item => item.kind === 'tasks' && item.sectionId === section.id)) return
    const now = Date.now()
    const card: TaskCard = {
      id: makeId(), kind: 'tasks', title: 'Tasks', todos: [], sectionId: section.id,
      createdAt: now, updatedAt: now,
    }
    setBoard(previous => ({ ...previous, pins: [...previous.pins, card] }))
  }

  const addTask = (event: React.FormEvent, targetId: string) => {
    event.preventDefault()
    const value = taskDraft.trim().slice(0, 200)
    const card = board.pins.find(item => item.kind === 'tasks' && item.sectionId === targetId)
    if (!value || !card || card.kind !== 'tasks') return
    updateItem(card.id, { todos: [...card.todos, {
      id: makeId(), text: value, done: false, createdAt: Date.now(), order: card.todos.length,
    }] })
    setTaskDraft('')
  }

  const createGroup = () => {
    const name = window.prompt('Name this group', 'New group')?.trim()
    if (!name) return
    const section = normalizeSection({ title: name, kind: 'pins' }, board.sections.length)
    setBoard(previous => ({ ...previous, sections: [...previous.sections, section] }))
  }

  const renameGroup = (section: Section) => {
    const name = window.prompt('Rename group', section.title)?.trim()
    if (!name || name === section.title) return
    setBoard(previous => ({
      ...previous,
      sections: previous.sections.map(item => item.id === section.id
        ? { ...item, title: name, updatedAt: Date.now() } : item),
    }))
  }

  const deleteGroup = (section: Section) => {
    if (!window.confirm('Delete "' + section.title + '" and all of its contents?')) return
    setBoard(previous => ({
      pins: previous.pins.filter(item => item.sectionId !== section.id),
      sections: previous.sections.filter(item => item.id !== section.id),
    }))
  }

  const moveItem = (id: string, target: string | null) => {
    setBoard(previous => ({
      ...previous,
      pins: previous.pins.map(item => item.id === id
        ? { ...item, sectionId: target, updatedAt: Date.now() } as BoardItem : item),
    }))
  }

  const exportBoard = () => {
    const blob = new Blob([JSON.stringify({ version: 1, pins: board.pins, sections: board.sections }, null, 2)], {
      type: 'application/json',
    })
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = 'site-marker-export.json'
    link.click()
    URL.revokeObjectURL(objectUrl)
  }

  const importBoard = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const data = JSON.parse(await file.text()) as { pins?: unknown; sections?: unknown }
      if (!Array.isArray(data.pins) || !Array.isArray(data.sections)) throw new Error('This is not a Site Marker export.')
      const pins = data.pins.filter((item): item is BoardItem => !!item && typeof item === 'object' &&
        (typeof (item as Bookmark).url === 'string' || (item as Note).kind === 'note' || (item as TaskCard).kind === 'tasks'))
      const sections = data.sections.map((item, index) => normalizeSection(item, index))
      if (window.confirm('Replace this board with ' + pins.length + ' imported items?')) setBoard({ pins, sections })
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not import this file.')
    } finally {
      event.target.value = ''
    }
  }

  const searchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && filter.trim()) {
      window.location.href = 'https://www.google.com/search?q=' + encodeURIComponent(filter.trim())
    }
  }

  return (
    <div className={'sm-root' + (theme === 'light' ? ' sm-light' : '')}>
      <style>{css}</style>
      <header className="sm-top">
        <div className="sm-brand" aria-label="Site Marker">
          <svg viewBox="0 0 64 64" role="img" aria-label="Site Marker">
            <rect x="1" y="1" width="62" height="62" rx="17" fill="#1d3025" />
            <path d="M32 9C21.7 9 14 16.6 14 26.2c0 12.1 18 29.2 18 29.2s18-17.1 18-29.2C50 16.6 42.3 9 32 9Z" fill="#00bf63" />
            <circle cx="32" cy="26" r="7.2" fill="#102018" />
            <path d="M23 43.5h18" stroke="#e4f8ea" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <span>Site Marker</span>
        </div>
        <label className="sm-search">
          <span aria-hidden="true">⌕</span>
          <input type="search" value={filter} onChange={event => setFilter(event.target.value)}
            onKeyDown={searchKeyDown} placeholder="Search your pins or press Enter for Google"
            aria-label="Search pins or Google" />
        </label>
        <div className="sm-actions">
          <div className="sm-apps-wrap" ref={appsWrap}>
            <button className="sm-button sm-icon-button" type="button" aria-label="Google apps"
              aria-haspopup="menu" aria-expanded={appsOpen} onClick={() => setAppsOpen(value => !value)}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <g fill="currentColor">
                  <circle cx="5" cy="5" r="1.8" /><circle cx="12" cy="5" r="1.8" /><circle cx="19" cy="5" r="1.8" />
                  <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
                  <circle cx="5" cy="19" r="1.8" /><circle cx="12" cy="19" r="1.8" /><circle cx="19" cy="19" r="1.8" />
                </g>
              </svg>
            </button>
            {appsOpen && (
              <div className="sm-apps-panel" role="menu" aria-label="Google apps">
                <div className="sm-apps-grid">
                  {APPS.map(app => (
                    <a className="sm-app" href={app[1]} key={app[0]} role="menuitem"
                      onClick={() => setAppsOpen(false)}>
                      <span className="sm-app-icon">
                        {app[0].charAt(0)}
                        <img src={'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(app[2]) + '&sz=64'}
                          alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />
                      </span>
                      <span>{app[0]}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button className="sm-button sm-icon-button" type="button" aria-label="Toggle theme"
            title="Toggle theme" onClick={() => setTheme(value => value === 'dark' ? 'light' : 'dark')}>◐</button>
          <button className="sm-button sm-label" type="button" onClick={exportBoard}>Export</button>
          <button className="sm-button sm-label" type="button" onClick={() => importInput.current?.click()}>Import</button>
          <input ref={importInput} type="file" accept="application/json,.json" hidden onChange={importBoard} />
          <button className="sm-button" type="button" onClick={onExit}>Default New Tab</button>
          <button className="sm-button primary" type="button" onClick={() => openPinDialog()}>＋ <span className="sm-label">New pin</span></button>
        </div>
      </header>

      <main className="sm-main">
        <div className="sm-heading">
          <div>
            <h1>Your board</h1>
            <p className="sm-subtitle">{bookmarks.length} saved {bookmarks.length === 1 ? 'site' : 'sites'} · Drag pins between groups to organize them</p>
          </div>
          <div className="sm-toolbar">
            <button className="sm-button" type="button" onClick={addNote}>＋ Note</button>
            <button className="sm-button" type="button" onClick={addTasks}>＋ Tasks</button>
            <button className="sm-button" type="button" onClick={createGroup}>＋ New group</button>
            <select value={sort} aria-label="Sort sites"
              onChange={event => setSort(event.target.value as 'manual' | 'az' | 'new')}>
              <option value="manual">Arranged</option>
              <option value="az">Title A–Z</option>
              <option value="new">Newest first</option>
            </select>
          </div>
        </div>

        <div className="sm-board">
          {renderedSections.map(section => {
            const groupPins = visibleBookmarks.filter(item => section.id === '__unassigned__'
              ? !item.sectionId || !board.sections.some(value => value.id === item.sectionId && value.kind === 'pins')
              : item.sectionId === section.id).sort((a, b) =>
              sort === 'az' ? a.title.localeCompare(b.title) : sort === 'new' ? b.createdAt - a.createdAt : 0)
            const notes = board.pins.filter((item): item is Note => item.kind === 'note' && item.sectionId === section.id)
            const card = board.pins.find((item): item is TaskCard =>
              item.kind === 'tasks' && item.sectionId === section.id)
            const total = section.kind === 'pins' ? groupPins.length
              : section.kind === 'notes' ? notes.length : card?.todos.length || 0
            return (
              <section key={section.id} className={'sm-section' + (dragTarget === section.id ? ' drop' : '')}
                onDragOver={event => { if (draggedId) { event.preventDefault(); setDragTarget(section.id) } }}
                onDragLeave={() => setDragTarget(value => value === section.id ? null : value)}
                onDrop={event => {
                  event.preventDefault()
                  if (draggedId && section.kind === 'pins') {
                    moveItem(draggedId, section.id === '__unassigned__' ? null : section.id)
                  }
                  setDraggedId(null)
                  setDragTarget(null)
                }}>
                <div className="sm-section-head">
                  <span className="sm-dot" style={{ background: section.color }} />
                  <span className="sm-section-title">{section.title}</span>
                  <span className="sm-count">{total}</span>
                  {section.kind === 'notes' && <button className="sm-head-action" type="button"
                    aria-label="Add note" title="Add note" onClick={addNote}>＋</button>}
                  <button className="sm-head-action" type="button" title="Rename group" aria-label="Rename group"
                    onClick={() => renameGroup(section)}>✎</button>
                  <button className="sm-head-action" type="button" title="Delete group" aria-label="Delete group"
                    onClick={() => deleteGroup(section)}>×</button>
                </div>
                <div className="sm-section-body">
                  {section.kind === 'pins' && (
                    <div className="sm-pins">
                      {groupPins.map(pin => {
                        let host = pin.url
                        try { host = new URL(pin.url).hostname.replace(/^www\./, '') } catch { /* Keep full address */ }
                        return (
                          <div className="sm-pin" key={pin.id} draggable
                            onDragStart={event => {
                              event.dataTransfer.setData('text/plain', pin.id)
                              event.dataTransfer.effectAllowed = 'move'
                              setDraggedId(pin.id)
                            }}
                            onDragEnd={() => { setDraggedId(null); setDragTarget(null) }}>
                            <a className="sm-pin-link" href={pin.url} title={pin.url}>
                              <img src={'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host) + '&sz=64'}
                                alt="" loading="lazy" onError={event => { event.currentTarget.style.visibility = 'hidden' }} />
                              <span className="sm-pin-copy">
                                <span className="sm-pin-title">{pin.title || host}</span>
                                <span className="sm-pin-host">{host}</span>
                              </span>
                            </a>
                            <button className="sm-pin-edit" type="button" aria-label={'Edit ' + pin.title}
                              title="Edit pin" onClick={() => openPinDialog(pin)}>✎</button>
                          </div>
                        )
                      })}
                      {!groupPins.length && <p className="sm-empty">{filter ? 'No matching sites here.' : 'Drop pins here or add a site.'}</p>}
                    </div>
                  )}
                  {section.kind === 'notes' && (
                    <>
                      {notes.map(note => (
                        <article className="sm-note" key={note.id}>
                          <input value={note.title} maxLength={120} placeholder="Note title" aria-label="Note title"
                            onChange={event => updateItem(note.id, { title: event.target.value })} />
                          <textarea value={note.body} maxLength={4000} placeholder="Write something down…"
                            aria-label="Note text" onChange={event => updateItem(note.id, { body: event.target.value })} />
                          <div className="sm-note-foot">
                            <button className="sm-head-action" type="button" title="Delete note" aria-label="Delete note"
                              onClick={() => setBoard(previous => ({
                                ...previous, pins: previous.pins.filter(item => item.id !== note.id),
                              }))}>Delete</button>
                          </div>
                        </article>
                      ))}
                      {!notes.length && <p className="sm-empty">Your notes are saved in this browser profile.</p>}
                    </>
                  )}
                  {section.kind === 'tasks' && (
                    <>
                      <ul className="sm-task-list">
                        {(card?.todos || []).map(todo => (
                          <li className={'sm-task' + (todo.done ? ' done' : '')} key={todo.id}>
                            <input type="checkbox" checked={todo.done} aria-label={'Complete ' + todo.text}
                              onChange={event => card && updateItem(card.id, {
                                todos: card.todos.map(item => item.id === todo.id
                                  ? { ...item, done: event.target.checked } : item),
                              })} />
                            <span>{todo.text}</span>
                            <button type="button" aria-label={'Delete ' + todo.text}
                              onClick={() => card && updateItem(card.id, {
                                todos: card.todos.filter(item => item.id !== todo.id),
                              })}>×</button>
                          </li>
                        ))}
                      </ul>
                      <form className="sm-add-task" onSubmit={event => {
                        event.preventDefault()
                        const value = taskDraft.trim().slice(0, 200)
                        if (!value || !card) return
                        updateItem(card.id, { todos: [...card.todos, {
                          id: makeId(), text: value, done: false, createdAt: Date.now(), order: card.todos.length,
                        }] })
                        setTaskDraft('')
                      }}>
                        <input value={taskDraft} onChange={event => setTaskDraft(event.target.value)}
                          maxLength={200} placeholder="Add a task and press Enter" aria-label="New task" />
                        <button className="sm-button" type="submit">Add</button>
                      </form>
                      {card?.todos.some(todo => todo.done) && (
                        <div className="sm-note-foot">
                          <button className="sm-head-action" type="button" onClick={() => card &&
                            updateItem(card.id, { todos: card.todos.filter(todo => !todo.done) })}>
                            Clear completed
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </section>
            )
          })}
          {!board.sections.length && (
            <div className="sm-empty-board">
              <strong>Your board is ready for a fresh start</strong>
              <span>Create a group, add a website, or start a notes and tasks box.</span>
              <button className="sm-button primary" type="button" onClick={createGroup}>Create your first group</button>
            </div>
          )}
        </div>
        <p className="sm-footer">Saved locally in this Brave profile. Your standard Brave New Tab is always available above.</p>
      </main>

      {modalOpen && (
        <div className="sm-modal-backdrop" role="presentation" onMouseDown={event => {
          if (event.target === event.currentTarget) setModalOpen(false)
        }}>
          <form className="sm-modal" onSubmit={savePin}>
            <h2>{editingId ? 'Edit site pin' : 'Add a site pin'}</h2>
            <label className="sm-field">Site name
              <input value={pinTitle} onChange={event => setPinTitle(event.target.value)} maxLength={60}
                placeholder="e.g. GitHub" autoFocus />
            </label>
            <label className="sm-field">Website address
              <input value={pinUrl} onChange={event => setPinUrl(event.target.value)} type="text"
                placeholder="https://github.com" required />
            </label>
            <label className="sm-field">Group
              <select value={pinSection} onChange={event => setPinSection(event.target.value)}>
                <option value="">Ungrouped</option>
                {board.sections.filter(item => item.kind === 'pins').map(item => (
                  <option key={item.id} value={item.id}>{item.title}</option>
                ))}
              </select>
            </label>
            <div className="sm-modal-actions">
              <button className="sm-button" type="button" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="sm-button primary" type="submit">Save pin</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default SiteMarkerPage
