/**
 * v0.51.0 默认关闭 + 中途开启端到端测试。
 *
 * 验证用户要求：
 *   1. 会话默认关（无 dream_skip 行 = 三档全跳过）：pre-step 不注入；session/event、
 *      dream sweep、工具调用都不创建 .dsh-meow / memory.db。
 *   2. 在会话中间通过 /meow-memory/skip-dreams 把读入从关打开：自动创建 .dsh-meow/memory.db、
 *      写显式开启行（三档全 false 保留）；下一轮 pre-step 自动补发长期记忆快照（重注入路径），
 *      不必新开会话；之后工具可用。
 *
 * 运行：node tests/default-off.mjs（需先 build）
 */
import { EventEmitter } from 'node:events'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// 隔离全局目录（window-index 落盘等），不碰真实 ~/.dsh
const testHome = mkdtempSync(join(tmpdir(), 'mm-default-off-home-'))
process.env.MEOW_MEMORY_HOME = testHome
process.env.DSH_HOME = join(testHome, 'dsh-home')

const {
  apply, disableWorkspaceTrust, getDb, closeAllDbs, isReinjectPending,
  dreamSweepOnce, dreamSweepTick,
} = await import('../lib/index.js')
const { MemoryDb } = await import('../lib/index.js')

let passed = 0
let failed = 0
function check(name, cond, detail = '') {
  if (cond) { passed++; console.log(`  ok  ${name}`) }
  else { failed++; console.log(`FAIL  ${name} ${detail}`) }
}

const ws = mkdtempSync(join(tmpdir(), 'mm-default-off-'))
const sid = 'session-default-off-1'
const DIR = '.dsh-meow'
const dirPath = join(ws, DIR)
const dbPath = join(dirPath, 'memory.db')

// ── 测试用 ctx：get 提供 webServer（捕获路由）与 sessionPersistence ──────────
const routes = new Map()
const tools = []
const handlers = {}
const services = {
  webServer: {
    register(route) {
      routes.set(route.path, route)
      return () => { routes.delete(route.path) }
    },
  },
  sessionPersistence: {
    list: async () => [{ header: { id: sid, cwd: ws } }],
  },
}
const ctx = {
  logger: { info: () => {}, warn: () => {}, error: console.error },
  tools: { register: (t) => { tools.push(t); return () => {} } },
  on: (name, fn) => { handlers[name] = fn },
  effect: (fn) => {
    try { const d = fn(); return typeof d === 'function' ? d : () => {} } catch { return () => {} }
  },
  get: (name) => services[name],
  subagents: { start: () => { throw new Error('subagents not expected in tests') } },
}

try {
  await apply(ctx, { enabled: true, projectDir: DIR, promptLang: 'zh' })
  disableWorkspaceTrust() // 测试认可临时目录；生产由用户 /meow-trust 控制
  check('routes registered (webServer stub)', routes.has('/meow-memory/skip-dreams') && routes.has('/meow-memory/dreamed-sessions'))

  const preStep = handlers['agent/pre-step']
  const onEvent = handlers['session/event']
  const userMsg = (text) => ({ content: [{ type: 'text', text }], source: { kind: 'user' } })
  const callPre = async (text, events = []) => {
    const agent = { session: { header: { cwd: ws, id: sid }, events }, steer: () => {} }
    return await preStep(
      { agent, messages: [userMsg(text)], turn: 1, step: 1, signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [userMsg(text)] }),
    )
  }

  // ── 1. 默认关：不建目录、不注入 ──────────────────────────────────────────
  check('default: no .dsh-meow before any interaction', !existsSync(dirPath))

  {
    const dec = await callPre('你好，聊点别的')
    check('default: pre-step injects nothing', dec.kind === 'enter' && dec.messages.length === 1, JSON.stringify(dec.messages.length))
    check('default: pre-step did NOT create .dsh-meow/memory.db', !existsSync(dirPath) && !existsSync(dbPath))
  }

  // session/event：用户消息、助手消息、turn/end 都不应创建目录/窗口表
  const t0 = Date.now()
  onEvent({ id: sid, header: { cwd: ws } }, { type: 'turn/start', time: t0 })
  onEvent({ id: sid, header: { cwd: ws } }, { type: 'user/message', time: t0 + 1, data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'hi' }] } })
  onEvent({ id: sid, header: { cwd: ws } }, { type: 'assistant/message', time: t0 + 2, data: { message: { content: [{ type: 'text', text: 'ok' }] } } })
  onEvent({ id: sid, header: { cwd: ws } }, { type: 'turn/end', time: t0 + 3, data: { reason: { kind: 'completed' } } })
  check('default: session/event does NOT create .dsh-meow', !existsSync(dirPath))

  // 压缩信号也不应为默认关会话创建 sessions 文件
  onEvent({ id: sid, header: { cwd: ws } }, { type: 'compaction/summary', time: t0 + 4 })
  onEvent({ id: sid, header: { cwd: ws } }, { type: 'compaction/end', time: t0 + 5, data: { compactionId: 'c1', turn: null } })
  check('default: compaction events do NOT create .dsh-meow', !existsSync(dirPath))

  // turn-stopping（自动反思）也不应创建库
  {
    const stopping = handlers['agent/turn-stopping']
    const agent = { session: { header: { cwd: ws, id: sid }, events: [] }, steer: () => {} }
    stopping({ agent, turn: 1, signal: new AbortController().signal })
    check('default: turn-stopping does NOT create .dsh-meow', !existsSync(dirPath))
  }

  // dream sweep / tick：windowIndex 里有会话也不应创建库
  const cfg = { enabled: true, idleMinutes: 180, checkMinutes: 15, suppressWindows: [], suppressLeadMinutes: 15, timeZone: 'Asia/Shanghai', rulesReviewDays: 2 }
  const winIndex = new Map([[sid, ws]])
  dreamSweepOnce({ get: () => undefined }, cfg, DIR, winIndex)
  check('default: dreamSweepOnce does NOT create .dsh-meow', !existsSync(dirPath))
  dreamSweepTick({ get: () => undefined }, cfg, DIR, winIndex)
  check('default: dreamSweepTick does NOT create .dsh-meow', !existsSync(dirPath))

  // 工具：默认关门控拒绝，不建库
  const searchTool = tools.find((t) => t.name === 'memory_search')
  const rememberTool = tools.find((t) => t.name === 'memory_remember')
  const execCtx = { agent: { session: { header: { cwd: ws, id: sid } } } }
  const readErr = await searchTool.execute({ query: 'x' }, execCtx).then(() => null, (e) => String(e?.message ?? e))
  check('default: memory_search refused', readErr !== null && /默认关闭|已关闭/.test(readErr), String(readErr))
  const writeErr = await rememberTool.execute({ content: 'c', project: 'p', keywords: ['k'] }, execCtx).then(() => null, (e) => String(e?.message ?? e))
  check('default: memory_remember refused', writeErr !== null && /默认关闭|已关闭/.test(writeErr), String(writeErr))
  check('default: refused tools did NOT create .dsh-meow', !existsSync(dirPath))

  // ── 2. 会话中间开启（模拟顶部 tab：三个 POST，value=false = 取消跳过）──────
  const route = routes.get('/meow-memory/skip-dreams')
  const callPost = (body) => new Promise((resolve, reject) => {
    const req = new EventEmitter()
    req.method = 'POST'
    req.headers = { host: '127.0.0.1:3080', 'content-type': 'application/json' }
    const res = {
      statusCode: 0, _body: '',
      writeHead(code) { this.statusCode = code },
      end(chunk) { if (chunk) this._body += String(chunk); try { resolve({ status: this.statusCode, body: JSON.parse(this._body) }) } catch (e) { reject(e) } },
    }
    try { route.handler(req, res) } catch (e) { reject(e) }
    const payload = JSON.stringify(body)
    req.emit('data', Buffer.from(payload, 'utf8'))
    req.emit('end')
  })
  // 先只开 inject（读入），检查自动建库 + 显式行
  const r1 = await callPost({ sessionId: sid, field: 'inject', value: false })
  check('enable: POST inject=false 200', r1.status === 200 && r1.body.ok === true, JSON.stringify(r1))
  check('enable: .dsh-meow/memory.db auto-created', existsSync(dirPath) && existsSync(dbPath))
  {
    const db = getDb(ws, DIR)
    const sc = db.getMemoryScope(sid)
    check('enable: default-closed row now enables inject only (dream/write stay skipped)',
      sc.inject === false && sc.dream === true && sc.write === true, JSON.stringify(sc))
    const rows = db.listMemoryScopes().filter((r) => r.session_id === sid)
    check('enable: explicit row is listed', rows.length === 1 && rows[0].inject === false)
  }
  check('enable: reinjection armed on read closed->open', isReinjectPending(ws, sid, DIR) === true)

  // 再开 dream、write（总开关全开）
  await callPost({ sessionId: sid, field: 'dream', value: false })
  await callPost({ sessionId: sid, field: 'write', value: false })
  {
    const sc = getDb(ws, DIR).getMemoryScope(sid)
    check('enable: all three enabled after master switch', !sc.inject && !sc.dream && !sc.write, JSON.stringify(sc))
    const rows = getDb(ws, DIR).listMemoryScopes().filter((r) => r.session_id === sid)
    check('enable: all-false explicit row retained in list', rows.length === 1 && !rows[0].inject && !rows[0].dream && !rows[0].write, JSON.stringify(rows))
  }

  // ── 3. 下一轮 pre-step：自动注入长期记忆快照（不必新开会话）──────────────
  {
    const db = getDb(ws, DIR)
    db.insert({ level: 'user', content: '**中途开启后的记忆快照**', keywords: ['记忆', '快照'], project: '全局', importance: 3 })
  }
  {
    const dec = await callPre('继续刚才的话题')
    const txt = JSON.stringify(dec.messages)
    check('enable: next pre-step injects long-term snapshot automatically', dec.messages.length === 2 && txt.includes('中途开启后的记忆快照'), txt.slice(0, 200))
    check('enable: snapshot is plugin message before user msg', dec.messages[0]?.source?.kind === 'plugin:meow-memory' && dec.messages[0]?.source?.form === 'snapshot')
    check('enable: reinjection pending cleared after injection', isReinjectPending(ws, sid, DIR) === false)
  }
  // 下一轮（已有历史）不再重复快照；只走命中链路
  {
    const dec = await callPre('第二轮普通消息', [{ type: 'turn/start', data: {} }, { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '继续刚才的话题' }] } }])
    const txt = JSON.stringify(dec.messages)
    check('enable: subsequent normal turn does not duplicate long-term snapshot', !txt.includes('===== 长期记忆 ====='), txt.slice(0, 120))
  }

  // 工具现在放行
  {
    const r = await searchTool.execute({ query: 'x' }, execCtx).then(() => 'ok', (e) => String(e?.message ?? e))
    check('enable: memory_search no longer refused', r === 'ok', r)
  }

  // 关闭回去：仍保留行（全 true），默认状态重新关闭
  await callPost({ sessionId: sid, field: 'inject', value: true })
  await callPost({ sessionId: sid, field: 'dream', value: true })
  await callPost({ sessionId: sid, field: 'write', value: true })
  {
    const sc = getDb(ws, DIR).getMemoryScope(sid)
    check('disable again: all three skipped', sc.inject && sc.dream && sc.write, JSON.stringify(sc))
    const dec = await callPre('关闭后不应该注入')
    check('disable again: pre-step injects nothing', dec.messages.length === 1, String(dec.messages.length))
  }
} finally {
  try { closeAllDbs() } catch { /* ignore */ }
  try { rmSync(ws, { recursive: true, force: true }) } catch { /* Windows 文件锁：留给系统清理 */ }
  try { rmSync(testHome, { recursive: true, force: true }) } catch { /* ignore */ }
}

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed === 0 ? 0 : 1)
