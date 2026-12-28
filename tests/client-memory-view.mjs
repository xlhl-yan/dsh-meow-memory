/**
 * client-memory-view 测试：「记忆」会话视图（conversation.view tab，v0.50.0）。
 * 覆盖：总开关/三档状态汇总、快照解析、masterScopePatch、渲染树（开关语义、文案三语）、
 * 空会话与加载态、以及 client.ts 里确实把 tab 注册进了 conversation.view。
 * 运行：node tests/client-memory-view.mjs
 */
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'

// React 桩：组件只用到 hooks；渲染一次即可（state 初值），不需要调度器。
const reactStub = `
export function createElement(type, props, ...children) { return { __fromCreateElement: true, type, props: props ?? {}, children: children.flat() } }
export function useCallback(fn) { return fn }
export function useState(init) { return [typeof init === 'function' ? init() : init, () => {}] }
export function useEffect() {}
export function useRef(v) { return { current: v } }
`

let modUrl
{
  const { outputFiles } = await build({
    stdin: {
      contents: `export * from './src/client-memory-view.ts';
        export { setUiLocaleForTest, t } from './src/i18n/index.ts';`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
    logLevel: 'silent',
    plugins: [{
      name: 'react-stub',
      setup(b) {
        b.onResolve({ filter: /^react$/ }, () => ({ path: 'react-stub', namespace: 'stub' }))
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: reactStub, loader: 'js' }))
      },
    }],
  })
  modUrl = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
}
const m = await import(modUrl)
const {
  MEMORY_VIEW_ID, EMPTY_SCOPE, memoryViewState, scopeFromSnapshot, masterScopePatch,
  renderMemoryView, MemoryView, setUiLocaleForTest, t,
} = m

let passed = 0
let failed = 0
function check(name, cond, detail = '') {
  if (cond) { passed++; console.log(`  ok  ${name}`) }
  else { failed++; console.log(`FAIL  ${name} ${detail}`) }
}

function walk(node, out = []) {
  if (node === null || node === undefined) return out
  if (Array.isArray(node)) { for (const n of node) walk(n, out); return out }
  if (typeof node !== 'object') return out
  out.push(node)
  if (Array.isArray(node.children)) for (const c of node.children) walk(c, out)
  return out
}
function textOf(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (!node || typeof node !== 'object') return ''
  let s = ''
  if (Array.isArray(node.children)) for (const c of node.children) s += textOf(c)
  return s
}
const switches = (tree) => walk(tree).filter((n) => n.props && n.props.role === 'switch')

// ── 1. 纯逻辑 ──────────────────────────────────────────────────────────────
check('view id = meow-memory', MEMORY_VIEW_ID === 'meow-memory')
check('EMPTY_SCOPE 三档全 true（v0.51 默认关闭）', EMPTY_SCOPE.dream === true && EMPTY_SCOPE.inject === true && EMPTY_SCOPE.write === true)
check('state: 全开 → on', memoryViewState({ dream: false, inject: false, write: false }) === 'on')
check('state: 全关 → off', memoryViewState({ dream: true, inject: true, write: true }) === 'off')
check('state: 部分 → partial', memoryViewState({ dream: true, inject: false, write: false }) === 'partial' &&
  memoryViewState({ dream: false, inject: true, write: true }) === 'partial')
check('snapshot: 命中会话返回其 scope', JSON.stringify(scopeFromSnapshot({ scopes: [
  { sessionId: 'other', dream: true, inject: true, write: true },
  { sessionId: 's1', dream: true, inject: false, write: true },
] }, 's1')) === JSON.stringify({ dream: true, inject: false, write: true }))
check('snapshot: 没有记录 → 默认关闭', JSON.stringify(scopeFromSnapshot({ scopes: [] }, 's1')) === JSON.stringify(EMPTY_SCOPE))
check('snapshot: 畸形 payload 不炸', JSON.stringify(scopeFromSnapshot(null, 's1')) === JSON.stringify(EMPTY_SCOPE))
check('master on → 三档全不跳过', JSON.stringify(masterScopePatch(true)) === JSON.stringify({ dream: false, inject: false, write: false }))
check('master off → 三档全跳过', JSON.stringify(masterScopePatch(false)) === JSON.stringify({ dream: true, inject: true, write: true }))

// ── 2. 渲染树：全开 ────────────────────────────────────────────────────────
setUiLocaleForTest('zh')
{
  const calls = { master: [], toggle: [] }
  const tree = renderMemoryView({
    sessionId: 'session-abc', scope: { dream: false, inject: false, write: false }, error: '', busy: false,
    onMaster: (v) => calls.master.push(v), onToggle: (f, v) => calls.toggle.push([f, v]),
  })
  const sw = switches(tree)
  check('全开：4 个开关（总 + 三档）', sw.length === 4, String(sw.length))
  check('全开：总开关 aria-checked=true', sw[0].props['aria-checked'] === true)
  check('全开：徽章显示「已开启」', textOf(tree).includes('已开启'), textOf(tree).slice(0, 80))
  check('全开：三档开关都开', sw.slice(1).every((s) => s.props['aria-checked'] === true))
  // 点总开关 → onMaster(false)
  sw[0].props.onClick()
  check('点总开关（当前开）→ 请求关闭', calls.master.length === 1 && calls.master[0] === false)
  // 点 inject 开关（当前开）→ onToggle('inject', false)
  sw[1].props.onClick()
  check('点 inject 开关（当前开）→ 请求关闭 inject', JSON.stringify(calls.toggle[0]) === JSON.stringify(['inject', false]))
  check('渲染含当前会话 id', textOf(tree).includes('session-abc'))
}

// ── 3. 渲染树：全关 ────────────────────────────────────────────────────────
{
  const calls = { master: [], toggle: [] }
  const tree = renderMemoryView({
    sessionId: 'session-abc', scope: { dream: true, inject: true, write: true }, error: '', busy: false,
    onMaster: (v) => calls.master.push(v), onToggle: (f, v) => calls.toggle.push([f, v]),
  })
  const sw = switches(tree)
  check('全关：总开关 aria-checked=false', sw[0].props['aria-checked'] === false)
  check('全关：徽章显示「已关闭」', textOf(tree).includes('已关闭'))
  check('全关：三档开关都关', sw.slice(1).every((s) => s.props['aria-checked'] === false))
  sw[0].props.onClick()
  check('点总开关（当前关）→ 请求开启', calls.master[0] === true)
  sw[1].props.onClick()
  check('点 inject 开关（当前关）→ 请求开启 inject', JSON.stringify(calls.toggle[0]) === JSON.stringify(['inject', true]))
}

// ── 4. 部分开启 ────────────────────────────────────────────────────────────
{
  const tree = renderMemoryView({
    sessionId: 'session-abc', scope: { dream: false, inject: true, write: false }, error: '', busy: false,
    onMaster: () => {}, onToggle: () => {},
  })
  check('部分开启：徽章显示「部分开启」', textOf(tree).includes('部分开启'))
  const sw = switches(tree)
  check('部分开启：总开关 false、inject 关、dream/write 开',
    sw[0].props['aria-checked'] === false && sw[1].props['aria-checked'] === false &&
    sw[2].props['aria-checked'] === true && sw[3].props['aria-checked'] === true)
}

// ── 5. 空会话 / 加载态 / 错误 ──────────────────────────────────────────────
{
  const empty = renderMemoryView({ sessionId: '', scope: null, error: '', busy: false, onMaster: () => {}, onToggle: () => {} })
  check('无会话：提示当前没有打开的会话', textOf(empty).includes('当前没有打开的会话'))
  const loading = renderMemoryView({ sessionId: 's', scope: null, error: '', busy: false, onMaster: () => {}, onToggle: () => {} })
  check('加载态：显示读取中', textOf(loading).includes('读取中'))
  const err = renderMemoryView({ sessionId: 's', scope: { ...EMPTY_SCOPE }, error: '保存失败：HTTP 500', busy: false, onMaster: () => {}, onToggle: () => {} })
  check('错误态：错误文案出现在渲染树', textOf(err).includes('保存失败：HTTP 500'))
}

// ── 6. 三语文案 ────────────────────────────────────────────────────────────
setUiLocaleForTest('en')
check('en tab 标签', t('view.tab') === 'Memory')
setUiLocaleForTest('pt-br')
check('pt-br tab 标签', t('view.tab') === 'Memória')
setUiLocaleForTest('zh')
check('zh tab 标签', t('view.tab') === '记忆')

// ── 7. 组件初值（加载中） ──────────────────────────────────────────────────
{
  const tree = MemoryView({ sessionId: 'session-abc' })
  check('组件初始渲染 = 加载态（scope=null）', textOf(tree).includes('读取中'))
  // v0.50.1：组件必须返回真正的 React 元素（来自 createElement），不是普通对象。
  check('组件返回 React.createElement 产物（不是普通对象树）', tree.__fromCreateElement === true)
  const tree2 = MemoryView({})
  check('组件无 sessionId → 无会话提示', textOf(tree2).includes('当前没有打开的会话'))
}

// ── 8. client.ts 确实注册了 conversation.view tab ─────────────────────────
{
  const src = readFileSync('src/client.ts', 'utf8')
  check('client.ts 注册 conversation.view', src.includes("slots.inject('conversation.view'"))
  check('client.ts 使用 MEMORY_VIEW_ID + MemoryView', src.includes('id: MEMORY_VIEW_ID') && src.includes('MemoryView,'))
  check('client.ts 引入 client-memory-view', src.includes("from './client-memory-view.ts'"))
  check('tab label 用 t(view.tab)', src.includes("label: () => t('view.tab')"))
}

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed === 0 ? 0 : 1)
