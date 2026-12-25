/**
 * Host half of the MCP & Skills manager.
 *
 * - registers the owner-only `/api/mcp-skill-manager` route the browser page uses
 * - filters the chat composer's `/` skill suggestions from the manager state
 *
 * This is a UI-management plugin only: it registers no model-facing tools and
 * adds nothing to the model prompt.
 */
import { createManager, errorMessage } from './core.js'

export const name = 'mcp-skill-manager'
export const inject = ['webServer']

/** Owner-only HTTP API prefix claimed by this plugin. */
const API_PATH = '/api/mcp-skill-manager'
/** Maximum JSON request body accepted by the API. */
const MAX_BODY_BYTES = 1024 * 1024

/** Write a JSON response. */
function sendJson(res, status, payload) {
  const text = JSON.stringify(payload)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  res.end(text)
}

/** Read a bounded JSON body from a Node request. */
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body is too large (limit 1 MiB).'), { statusCode: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8').trim()
      if (text === '') return resolve({})
      try {
        const value = JSON.parse(text)
        if (typeof value !== 'object' || value === null || Array.isArray(value)) {
          reject(Object.assign(new Error('The request body must be a JSON object.'), { statusCode: 400 }))
          return
        }
        resolve(value)
      } catch {
        reject(Object.assign(new Error('The request body is not valid JSON.'), { statusCode: 400 }))
      }
    })
    req.on('error', reject)
  })
}

/** Register the API route for the current plugin lifetime. */
function registerHttp(ctx, manager) {
  const handler = async (req, res, peer) => {
    if (peer === undefined || peer.principal === undefined || peer.principal.kind !== 'owner') {
      sendJson(res, 403, { ok: false, error: { message: 'Only the owner of this Harness session can manage MCP servers and skills.' } })
      return
    }
    let pathname
    try {
      pathname = new URL(String(req.url), 'http://localhost').pathname
    } catch {
      sendJson(res, 400, { ok: false, error: { message: 'Invalid request URL.' } })
      return
    }
    if (pathname !== API_PATH && !pathname.startsWith(API_PATH + '/')) {
      sendJson(res, 404, { ok: false, error: { message: 'Unknown endpoint.' } })
      return
    }
    const action = pathname === API_PATH ? '/' : pathname.slice(API_PATH.length)
    try {
      if (req.method === 'GET') {
        if (action !== '/state') {
          sendJson(res, 404, { ok: false, error: { message: 'Unknown endpoint.' } })
          return
        }
        const url = new URL(String(req.url), 'http://localhost')
        const value = await manager.snapshot({ cwd: url.searchParams.get('cwd') ?? undefined })
        sendJson(res, 200, { ok: true, value })
        return
      }
      if (req.method !== 'POST') {
        res.setHeader('allow', 'GET, POST')
        sendJson(res, 405, { ok: false, error: { message: 'Method not allowed.' } })
        return
      }
      const essence = String(req.headers['content-type'] ?? '').split(';', 1)[0].trim().toLowerCase()
      if (essence !== 'application/json') {
        sendJson(res, 415, { ok: false, error: { message: 'Use content-type: application/json for POST requests.' } })
        return
      }
      const body = await readJsonBody(req)
      let value
      switch (action) {
        case '/mcp/save': value = await manager.saveServer(body); break
        case '/mcp/remove': value = await manager.removeServer(body.name); break
        case '/mcp/enable': value = await manager.setServerEnabled(body.name, body.enabled); break
        case '/mcp/restart': value = await manager.restartServer(body.name); break
        case '/mcp/probe': value = await manager.probeServer(body.name); break
        case '/mcp/authorize': value = await manager.startAuthorization(body.name); break
        case '/mcp/authorize/cancel': value = await manager.cancelAuthorization(body.name, body.attemptId); break
        case '/mcp/signout': value = await manager.signOutServer(body.name); break
        case '/skill/get': value = await manager.getSkill(body.name, normalizeCwdInput(body.cwd)); break
        case '/skill/save': value = await manager.saveSkill(body); notifySkillCatalogChanged(ctx); break
        case '/skill/delete': value = await manager.deleteSkill(body); notifySkillCatalogChanged(ctx); break
        case '/skill/slash': value = await manager.setSkillSlashVisibility(body); notifySkillCatalogChanged(ctx); break
        case '/skill/slash-master': value = await manager.setSlashMenuEnabled(body.enabled); notifySkillCatalogChanged(ctx); break
        default:
          sendJson(res, 404, { ok: false, error: { message: 'Unknown endpoint.' } })
          return
      }
      sendJson(res, 200, { ok: true, value })
    } catch (error) {
      const status = Number.isInteger(error?.statusCode) ? error.statusCode : 400
      sendJson(res, status, { ok: false, error: { message: errorMessage(error) } })
    }
  }
  return ctx.webServer.register({ kind: 'prefix', path: API_PATH, auth: 'required', handler })
}

/** Pass an optional cwd through without turning a blank value into the process cwd. */
function normalizeCwdInput(value) {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined
}

/**
 * The Web / skill source keeps a per-session skill list cached until a
 * forwarded host event clears it. Announce our catalog/visibility change with
 * the same event a plugin-manager operation uses so the next `/` opens fresh.
 */
function notifySkillCatalogChanged(ctx) {
  try {
    ctx.emit('plugin-manager/changed', { reason: 'plugin' })
  } catch {
    // Notification is a convenience; the persisted change is already saved.
  }
}

/**
 * Filter the session-addressed skill listing that feeds the composer's `/`
 * menu. This is the narrowest seam for the manager's per-profile hide list:
 * the model catalog, the `skill` tool and skill bodies stay untouched.
 *
 * The SRC gateway resolves a Remote method from the service object's
 * prototype at call time, so replacing the prototype method works for the
 * gateway's per-call service view too. The returned disposer restores it.
 */
function installSlashVisibilityFilter(ctx, manager) {
  const service = ctx.get('sessionSkillCatalog')
  if (service === undefined) return () => {}
  const prototype = Object.getPrototypeOf(service)
  if (prototype === null || typeof prototype.list !== 'function') return () => {}
  const original = prototype.list
  if (original.__mcpSkillManagerFiltered === true) return () => {}
  const filtered = async function (request, signal) {
    const value = await original.call(this, request, signal)
    if (value === null || typeof value !== 'object' || !Array.isArray(value.skills)) return value
    if (manager.getSlashMenuEnabled() === false) {
      return value.skills.length === 0 ? value : { ...value, skills: [] }
    }
    const hidden = new Set(manager.getHiddenSlashSkills())
    if (hidden.size === 0) return value
    const skills = value.skills.filter(skill => !hidden.has(skill.name))
    return skills.length === value.skills.length ? value : { ...value, skills }
  }
  Object.defineProperty(filtered, '__mcpSkillManagerFiltered', { value: true })
  prototype.list = filtered
  return () => {
    if (prototype.list === filtered) prototype.list = original
  }
}

/**
 * Cordis entry.
 * @param {any} ctx
 */
export function apply(ctx) {
  const manager = createManager(ctx)

  // Optional dependency: on a cold start this service can become active after
  // this plugin's apply() has already run. Asking for it through ctx.inject
  // installs the filter as soon as it appears (and again after it restarts).
  ctx.inject(['sessionSkillCatalog'], (scope) => {
    scope.effect(() => installSlashVisibilityFilter(scope, manager), 'mcp-skill-manager: chat / skill visibility filter')
  })
  ctx.effect(() => registerHttp(ctx, manager), 'mcp-skill-manager: owner API route')
}
