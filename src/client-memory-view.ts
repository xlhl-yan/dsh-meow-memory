/**
 * meow-memory — 「记忆」会话视图（conversation.view tab，v0.50.0）。
 *
 * 入口放在会话顶部标签栏（对话 / 轨迹 / 上下文 / 编队 / 多模型 / 记忆），
 * 与「多模型」插件同一套 slot：`conversation.view`（id=meow-memory，order=50）。
 *
 * 数据复用既有的会话三档门控（/meow-memory/skip-dreams，存在各工作区库的
 * dream_skip 表）：
 *   inject = 停止读入（首轮快照 / 每轮命中 / 压缩后重注入 / search+read）
 *   dream  = 跳过整理（自动反思 + 自动 dream）
 *   write  = 停止写入（普通轮 memory_remember / memory_update）
 * v0.51.0：**无记录 = 默认关闭（三档全跳过）**。显式开启 = 一行三档全 false（保留行）。
 *
 * 总开关：开 = 三档全 false（全部参与）；关 = 三档全 true（本会话不读不写不整理）。
 * 面板里同时给出三档细项，便于「只关注入、保留工具」这类精细用法。
 *
 * 组件不直接依赖 DSH 的 React 实例（由 client.ts 传入 createElement），
 * 这里只用 React hooks；样式只用 --dsw-alias-* 主题 token，跟随深浅色。
 */

import { createElement, useCallback, useEffect, useRef, useState } from 'react'
import { t } from './i18n/index.js'
import { subscribeDreamEvents } from './client-dream-events.ts'

export const MEMORY_VIEW_ID = 'meow-memory'

export interface MemoryScope {
  dream: boolean
  inject: boolean
  write: boolean
}

export type MemoryScopeField = keyof MemoryScope

export const MEMORY_SCOPE_FIELDS: readonly MemoryScopeField[] = ['inject', 'dream', 'write']

/** 无记录时的门控状态（v0.51.0 起：默认关闭，三档全跳过）。 */
export const EMPTY_SCOPE: MemoryScope = { dream: true, inject: true, write: true }

/** 总开关状态：全开 / 全关 / 部分开启（三档 skip 标记的汇总）。 */
export function memoryViewState(scope: MemoryScope): 'on' | 'off' | 'partial' {
  const skipped = MEMORY_SCOPE_FIELDS.filter((f) => scope[f]).length
  if (skipped === 0) return 'on'
  if (skipped === MEMORY_SCOPE_FIELDS.length) return 'off'
  return 'partial'
}

/** 把 GET /meow-memory/skip-dreams 的响应里属于该会话的 scope 取出来（缺省 = 全开）。 */
export function scopeFromSnapshot(payload: unknown, sessionId: string): MemoryScope {
  const scopes = (payload as { scopes?: unknown } | null)?.scopes
  if (Array.isArray(scopes)) {
    for (const raw of scopes) {
      const sc = raw as { sessionId?: unknown; dream?: unknown; inject?: unknown; write?: unknown } | null
      if (sc !== null && typeof sc === 'object' && sc.sessionId === sessionId) {
        return { dream: sc.dream === true, inject: sc.inject === true, write: sc.write === true }
      }
    }
  }
  return { ...EMPTY_SCOPE }
}

/** 总开关 → 三档 patch：开启 = 全部不跳过；关闭 = 全部跳过。 */
export function masterScopePatch(nextOn: boolean): MemoryScope {
  return nextOn
    ? { dream: false, inject: false, write: false }
    : { dream: true, inject: true, write: true }
}

const MEMORY_VIEW_CSS = `
.mmv-root {
  height: 100%;
  overflow-y: auto;
  box-sizing: border-box;
  padding: 26px 30px 40px;
  max-width: 880px;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 1.55;
}
.mmv-title { font-size: 18px; font-weight: 600; margin: 0 0 3px; letter-spacing: .2px; }
.mmv-sub { margin: 0 0 18px; font-size: 12.5px; color: var(--dsw-alias-label-secondary); }
.mmv-card {
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
  padding: 15px 17px;
  margin-bottom: 13px;
}
.mmv-card-head { display: flex; align-items: center; gap: 9px; margin-bottom: 10px; }
.mmv-card-title { font-size: 13px; font-weight: 600; }
.mmv-spacer { flex: 1; }
.mmv-badge {
  font-size: 11.5px; font-weight: 500; padding: 1px 7px; border-radius: 999px;
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-bg-layer-2);
  border: 1px solid var(--dsw-alias-border-l1);
}
.mmv-badge-on { color: var(--dsw-alias-state-success-primary); }
.mmv-badge-off { color: var(--dsw-alias-state-error-primary); }
.mmv-hint { margin: 6px 0 0; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.mmv-rows { margin-top: 12px; border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 4px; }
.mmv-row {
  display: flex; align-items: center; justify-content: space-between; gap: 18px;
  padding: 9px 0;
}
.mmv-row + .mmv-row { border-top: 1px solid var(--dsw-alias-border-l1); }
.mmv-row-label { font-size: 12.5px; font-weight: 500; }
.mmv-row-hint { margin-top: 2px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.mmv-switch {
  position: relative; flex: none; width: 36px; height: 21px; padding: 0;
  border-radius: 999px; cursor: pointer;
  background: var(--dsw-alias-bg-layer-2);
  border: 1px solid var(--dsw-alias-border-l1);
  transition: background .18s, border-color .18s;
}
.mmv-switch::after {
  content: ''; position: absolute; top: 2px; left: 2px;
  width: 15px; height: 15px; border-radius: 50%;
  background: var(--dsw-alias-state-idle-primary);
  transition: transform .18s, background .18s;
}
.mmv-switch[aria-checked="true"] {
  background: var(--dsw-alias-brand-primary);
  border-color: transparent;
}
.mmv-switch[aria-checked="true"]::after { transform: translateX(15px); background: #fff; }
.mmv-switch:disabled { opacity: .45; cursor: default; }
.mmv-error { margin-top: 10px; font-size: 12px; color: var(--dsw-alias-state-error-primary); }
.mmv-session { margin-top: 14px; font-size: 11.5px; color: var(--dsw-alias-label-caption); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
`

/** 纯渲染树（导出供测试断言；不含 hooks）。 */
export function renderMemoryView(props: {
  sessionId: string
  scope: MemoryScope | null
  error: string
  busy: boolean
  onToggle: (field: MemoryScopeField, nextOn: boolean) => void
  onMaster: (nextOn: boolean) => void
  h?: (type: unknown, props: unknown, ...children: unknown[]) => unknown
}): unknown {
  // v0.50.1 修复：默认 h 必须用真正的 React.createElement。此前默认是测试桩
  // `(type, p, children) => ({ type, props: p, children })`，返回的是普通对象不是 React
  // 元素（缺 $$typeof），导致真机 tab 打开后整页空白——测试因为只用 textOf 读对象树
  // 没发现。现在不传 h 也走 createElement，测试传桩也不影响。
  const h = (props.h ?? createElement) as (type: unknown, props: unknown, ...children: unknown[]) => unknown
  const { sessionId, scope, error, busy } = props
  if (sessionId === '') {
    return h('div', { className: 'mmv-root' },
      h('h2', { className: 'mmv-title' }, t('view.title')),
      h('p', { className: 'mmv-sub' }, t('view.noSession')))
  }
  if (scope === null) {
    return h('div', { className: 'mmv-root' },
      h('h2', { className: 'mmv-title' }, t('view.title')),
      h('p', { className: 'mmv-sub' }, t('view.loading')))
  }
  const state = memoryViewState(scope)
  const stateLabel = state === 'on' ? t('view.state.on') : state === 'off' ? t('view.state.off') : t('view.state.partial')
  const switchEl = (checked: boolean, onChange: () => void, label: string) => h('button', {
    type: 'button',
    role: 'switch',
    className: 'mmv-switch',
    'aria-checked': checked,
    'aria-label': label,
    disabled: busy,
    onClick: onChange,
  })
  const row = (field: MemoryScopeField, labelKey: string, hintKey: string) => h('div', { className: 'mmv-row' },
    h('div', null,
      h('div', { className: 'mmv-row-label' }, t(labelKey as never)),
      h('div', { className: 'mmv-row-hint' }, t(hintKey as never))),
    switchEl(!scope[field], () => props.onToggle(field, scope[field]), t(labelKey as never)))
  return h('div', { className: 'mmv-root' },
    h('style', { key: 'mmv-css', dangerouslySetInnerHTML: { __html: MEMORY_VIEW_CSS } }),
    h('h2', { className: 'mmv-title' }, t('view.title')),
    h('p', { className: 'mmv-sub' }, t('view.subtitle')),
    h('div', { className: 'mmv-card' },
      h('div', { className: 'mmv-card-head' },
        h('span', { className: 'mmv-card-title' }, t('view.master.label')),
        h('span', { className: `mmv-badge mmv-badge-${state}` }, stateLabel),
        h('span', { className: 'mmv-spacer' }),
        switchEl(state === 'on', () => props.onMaster(state !== 'on'), t('view.master.label'))),
      h('p', { className: 'mmv-hint' }, t('view.master.hint')),
      h('div', { className: 'mmv-rows' },
        row('inject', 'view.inject.label', 'view.inject.hint'),
        row('dream', 'view.dream.label', 'view.dream.hint'),
        row('write', 'view.write.label', 'view.write.hint'))),
    error !== '' ? h('div', { className: 'mmv-error', role: 'alert' }, error) : null,
    h('div', { className: 'mmv-session' }, `${t('view.session')} ${sessionId}`))
}

/** 「记忆」标签页组件（conversation.view slot）。 */
export function MemoryView(props: { sessionId?: string }): unknown {
  const sessionId = typeof props?.sessionId === 'string' ? props.sessionId : ''
  const [scope, setScope] = useState<MemoryScope | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const scopeRef = useRef<MemoryScope | null>(null)
  scopeRef.current = scope
  const activeRef = useRef(sessionId)
  activeRef.current = sessionId

  const load = useCallback(async (): Promise<void> => {
    if (sessionId === '') return
    try {
      const response = await fetch('/meow-memory/skip-dreams', { cache: 'no-store', headers: { accept: 'application/json' } })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = await response.json()
      if (activeRef.current !== sessionId) return
      setScope(scopeFromSnapshot(data, sessionId))
      setError('')
    } catch (e) {
      if (activeRef.current !== sessionId) return
      setScope({ ...EMPTY_SCOPE })
      setError(t('view.loadFailed', { error: String((e as { message?: unknown })?.message ?? e) }))
    }
  }, [sessionId])

  useEffect(() => {
    setScope(null)
    setError('')
    setBusy(false)
    void load()
  }, [load])

  // 与菜单面板共用同一条共享轮询事件源：别的标签页/菜单改了本会话门控，这里跟着变。
  useEffect(() => {
    if (sessionId === '') return undefined
    return subscribeDreamEvents((event) => {
      if (event.sessionId !== sessionId) return
      if (event.state === 'scope' && event.field !== undefined) {
        const field = event.field
        const value = event.value === true
        setScope((prev) => ({ ...(prev ?? EMPTY_SCOPE), [field]: value }))
      } else if (event.state === 'skip') {
        setScope((prev) => ({ ...(prev ?? EMPTY_SCOPE), dream: true }))
      } else if (event.state === 'unskip') {
        setScope((prev) => ({ ...(prev ?? EMPTY_SCOPE), dream: false }))
      }
    })
  }, [sessionId])

  const postField = useCallback(async (field: MemoryScopeField, value: boolean): Promise<void> => {
    const response = await fetch('/meow-memory/skip-dreams', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId, field, value }),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
  }, [sessionId])

  const applyPatch = useCallback(async (patch: Partial<MemoryScope>): Promise<void> => {
    if (sessionId === '') return
    const base = scopeRef.current ?? EMPTY_SCOPE
    const next: MemoryScope = { ...base, ...patch }
    scopeRef.current = next
    setScope(next)
    setBusy(true)
    setError('')
    try {
      for (const field of MEMORY_SCOPE_FIELDS) {
        if (base[field] !== next[field]) await postField(field, next[field])
      }
    } catch (e) {
      setError(t('view.saveFailed', { error: String((e as { message?: unknown })?.message ?? e) }))
      await load()
    } finally {
      setBusy(false)
    }
  }, [sessionId, load, postField])

  const onToggle = useCallback((field: MemoryScopeField, nextOn: boolean): void => {
    // UI 上的「开」= 参与（skip 标记 false）；「关」= 跳过（skip 标记 true）。
    void applyPatch({ [field]: !nextOn } as Partial<MemoryScope>)
  }, [applyPatch])

  const onMaster = useCallback((nextOn: boolean): void => {
    void applyPatch(masterScopePatch(nextOn))
  }, [applyPatch])

  return renderMemoryView({ sessionId, scope, error, busy, onToggle, onMaster })
}
