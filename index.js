/**
 * Host half of the MCP & Skills manager.
 *
 * - registers the owner-only `/api/mcp-skill-manager` route the browser page uses
 * - exposes `mcp_manage` and `skill_manage` to the model over the same core
 */
import { createManager, errorMessage, ManagerError } from './core.js'

export const name = 'mcp-skill-manager'
export const inject = ['webServer', 'tools']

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

/** Compact, secret-free text for one MCP server status. */
function describeStatus(status) {
  if (status === undefined || status === null) return 'no runtime status'
  switch (status.state) {
    case 'connected': return 'connected, ' + status.toolCount + ' tool(s)'
    case 'connecting': return 'connecting (attempt ' + status.attempt + ')'
    case 'reconnecting': return 'reconnecting (attempt ' + status.attempt + '/' + status.maxAttempts + ')'
    case 'failed': return 'failed' + (status.lastError ? ': ' + status.lastError : status.reason ? ' (' + status.reason + ')' : '')
    case 'disabled': return 'disabled'
    case 'waiting-credentials': return 'waiting for credentials: ' + status.lastError
    case 'waiting-authorization': return 'waiting for authorization (' + status.reason + '): ' + status.lastError
    case 'closed': return 'closed' + (status.result && status.result.closeConfirmed === false ? ' (closure unconfirmed)' : '')
    default: return String(status.state)
  }
}

/** Text for the `mcp_manage list` action. */
function formatMcpList(snapshot) {
  const lines = ['MCP servers (live status from mcp-manager):']
  if (snapshot.mcp.error) lines.push('Note: ' + snapshot.mcp.error)
  if (snapshot.mcp.servers.length === 0) {
    lines.push('(none)')
    return lines.join('\n')
  }
  for (const server of snapshot.mcp.servers) {
    const kind = server.configured ? (server.transport ?? 'unknown transport') : 'plugin-registered (read-only here)'
    const endpoint = server.target ? ' | ' + server.target : ''
    const oauth = server.config?.oauth ? ' | OAuth configured' : ''
    const auth = server.authorization ? ' | authorization: ' + server.authorization.phase + (server.authorization.authorizationUrl ? ' (URL available)' : '') : ''
    lines.push('- ' + server.name + ' | ' + kind + ' | ' + (server.configured ? (server.enabled ? 'enabled' : 'disabled') : 'active while registered') + ' | ' + describeStatus(server.status) + endpoint + oauth + auth)
  }
  return lines.join('\n')
}

/** Text for one authorization attempt view. */
function describeAuthorization(attempt) {
  if (attempt === undefined || attempt === null) return 'No authorization attempt is active.'
  const lines = ['OAuth authorization phase: ' + attempt.phase]
  if (attempt.authorizationUrl) lines.push('Open this URL in a browser to sign in and authorize:\n' + attempt.authorizationUrl)
  if (attempt.lastError) lines.push('Last error: ' + attempt.lastError)
  if (attempt.id) lines.push('Attempt id: ' + attempt.id + ' (use action cancel_authorization with this attemptId to cancel)')
  return lines.join('\n')
}

/** Text for one probe result. */
function formatProbe(result) {
  if (result.ok) {
    const server = result.serverInfo ? ' — ' + result.serverInfo.name + (result.serverInfo.version ? ' ' + result.serverInfo.version : '') : ''
    const tools = result.toolNames.join(', ')
    const truncated = result.truncated ? ' (list truncated)' : ''
    const cleanup = result.closeConfirmed === false ? '\nWarning: connection closure was not confirmed' + (result.cleanupError ? ': ' + result.cleanupError : '') : ''
    return 'Probe succeeded in ' + result.durationMs + ' ms' + server + '\nTools (' + result.toolNames.length + ')' + truncated + ': ' + (tools || '(none)') + cleanup
  }
  const cleanup = result.closeConfirmed === false ? '\nWarning: connection closure was not confirmed' + (result.cleanupError ? ': ' + result.cleanupError : '') : ''
  return 'Probe failed at stage "' + result.stage + '" after ' + result.durationMs + ' ms: ' + result.message + cleanup
}

/** Description and parameter schema of the model-facing MCP tool. */
const MCP_TOOL = {
  name: 'mcp_manage',
  description:
    'List and manage the MCP servers of this DeepSeek Harness profile. '
    + 'Actions: list shows configured/registered servers, live connection status, endpoints and OAuth state; '
    + 'save adds a server or edits/renames one via originalName (stdio: command + args/env/cwd; streamable-http: url + headers, optionally OAuth via oauth + oauthCredentialKey); '
    + 'remove deletes a configured server; enable/disable toggles one; restart rebuilds a live connection; '
    + 'probe connects independently, returns server identity, tool names and timing, then closes. '
    + 'authorize starts or resumes an OAuth sign-in for a server that has oauth configured and returns an authorizationUrl to open in a browser; '
    + 'cancel_authorization cancels an active attempt; sign_out clears the stored OAuth grant without revoking it remotely. '
    + 'Writes persist to the active profile immediately. Servers registered by other plugins are read-only here.',
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['list', 'save', 'remove', 'enable', 'disable', 'restart', 'probe', 'authorize', 'cancel_authorization', 'sign_out'],
        description: 'Operation to perform.',
      },
      name: {
        type: 'string',
        description: 'Server key. Required for every action except list; for save this is the new name.',
      },
      originalName: {
        type: 'string',
        description: 'save only: the existing server key being edited or renamed. Omit to create a new server.',
      },
      transport: {
        type: 'string',
        enum: ['stdio', 'streamable-http'],
        description: 'save: stdio runs a local process; streamable-http connects to URL.',
      },
      command: {
        type: 'string',
        description: 'save stdio: executable path or command name.',
      },
      args: {
        type: 'array',
        items: { type: 'string' },
        description: 'save stdio: command-line argument strings.',
      },
      env: {
        type: 'array',
        items: { type: 'string' },
        description: 'save stdio: environment entries as KEY=VALUE strings. Values may use ${credential:REF}.',
      },
      cwd: {
        type: 'string',
        description: 'save stdio: optional working directory for the child process.',
      },
      url: {
        type: 'string',
        description: 'save streamable-http: http:// or https:// endpoint URL.',
      },
      headers: {
        type: 'array',
        items: { type: 'string' },
        description: 'save streamable-http: extra headers as "Name: value" strings. Values may use ${credential:REF}.',
      },
      enabled: {
        type: 'boolean',
        description: 'save: whether the server should be mounted (default true for a new server).',
      },
      oauth: {
        type: 'boolean',
        description: 'save streamable-http: true enables OAuth (dynamic client registration + browser sign-in); cannot be combined with an Authorization header.',
      },
      oauthCredentialKey: {
        type: 'string',
        description: 'save streamable-http with OAuth: stable local grant key shaped "mcp-client/<id>". Omit to use "mcp-client/<name>". Keep it when renaming the server.',
      },
      oauthClientId: {
        type: 'string',
        description: 'save streamable-http with OAuth: optional pre-registered public client id; omit for dynamic registration.',
      },
      oauthScope: {
        type: 'string',
        description: 'save streamable-http with OAuth: optional OAuth scope; omit to use the server challenge.',
      },
      attemptId: {
        type: 'string',
        description: 'cancel_authorization: attempt id to cancel; omit to use the server\'s current active attempt.',
      },
    },
    required: ['action'],
    additionalProperties: false,
  },
}

/** Description and parameter schema of the model-facing skill tool. */
const SKILL_TOOL = {
  name: 'skill_manage',
  description:
    'Inspect and manage local DeepSeek Harness skills. '
    + 'Actions: list shows skills in the selected view (name, description, source, path, invocation flags); '
    + 'get returns one skill\'s metadata and full Markdown body; '
    + 'save creates a new skills/<name>/SKILL.md (scope user => ~/.dsh/skills, or scope project => <cwd>/.dsh/skills), '
    + 'or updates an existing writable skill when originalName is set (name must stay the same); '
    + 'delete removes a writable skill file or its whole directory bundle. '
    + 'slash takes name + visible (true/false) and controls whether the skill is offered by the chat composer\'s / suggestions; editable skills persist it as user-invocable in SKILL.md, read-only skills in a per-profile hide list, and neither changes the model catalog or the skill body. '
    + 'slash_menu takes enabled (true/false) as a master switch for the whole chat / skill suggestion list, preserving the individual switches for later. '
    + 'slash_list lists the skill names the chat / menu currently offers for your session. '
    + 'cwd selects the workspace whose project roots are included. Bundled, plugin-provided and symlinked-out skills are read-only. '
    + 'Writes are visible to later skill catalog reads after the provider refresh (usually well under a second).',
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['list', 'get', 'save', 'delete', 'slash', 'slash_menu', 'slash_list'],
        description: 'Operation to perform.',
      },
      name: {
        type: 'string',
        description: 'Skill name in kebab-case. Required for get/delete/save; for save a new skill it is the new name.',
      },
      originalName: {
        type: 'string',
        description: 'save only: the existing skill name being edited. Omit to create a new skill.',
      },
      description: {
        type: 'string',
        description: 'save: required non-empty description of when to use the skill.',
      },
      whenToUse: {
        type: 'string',
        description: 'save: optional additional routing guidance.',
      },
      body: {
        type: 'string',
        description: 'save: Markdown instructions of the skill (the content after the frontmatter).',
      },
      modelInvocable: {
        type: 'boolean',
        description: 'save: whether the model may load this skill from its catalog (default true).',
      },
      userInvocable: {
        type: 'boolean',
        description: 'save: the skill\'s own user-invocable flag (default true). For the quick chat / menu switch use the slash action instead.',
      },
      visible: {
        type: 'boolean',
        description: 'slash: true shows the skill in the chat composer\'s / suggestions; false hides it there. Does not affect model loading.',
      },
      enabled: {
        type: 'boolean',
        description: 'slash_menu: true enables the chat / skill suggestion list for all skills; false turns every skill suggestion off while preserving per-skill switches.',
      },
      cwd: {
        type: 'string',
        description: 'Workspace directory whose project skill roots are in view. Required when creating with scope project.',
      },
      scope: {
        type: 'string',
        enum: ['user', 'project'],
        description: 'save a new skill: where to create it. "user" writes ~/.dsh/skills/<name>/SKILL.md; "project" writes <cwd>/.dsh/skills/<name>/SKILL.md. Default user. Ignored when originalName is set.',
      },
    },
    required: ['action'],
    additionalProperties: false,
  },
}

/** Shared canonical output declaration. */
function outputFor() {
  return {
    schema: { type: 'object', additionalProperties: true },
    render: (args, value) => [{ type: 'text', text: typeof value?.text === 'string' ? value.text : JSON.stringify(value) }],
  }
}

/** Make the two tool definitions bound to the live manager. */
function makeTools(manager, ctx) {
  const mcpTool = {
    ...MCP_TOOL,
    output: outputFor(),
    async execute(args, exec) {
      switch (args.action) {
        case 'list': {
          const snapshot = await manager.snapshot({})
          return { text: formatMcpList(snapshot) }
        }
        case 'save': {
          const result = await manager.saveServer(args)
          return { text: result.message }
        }
        case 'remove': {
          const result = await manager.removeServer(args.name)
          return { text: result.message }
        }
        case 'enable': {
          const result = await manager.setServerEnabled(args.name, true)
          return { text: result.message }
        }
        case 'disable': {
          const result = await manager.setServerEnabled(args.name, false)
          return { text: result.message }
        }
        case 'restart': {
          const result = await manager.restartServer(args.name)
          return { text: result.message }
        }
        case 'probe': {
          const result = await manager.probeServer(args.name, exec?.signal)
          return { text: formatProbe(result) }
        }
        case 'authorize': {
          const attempt = await manager.startAuthorization(args.name)
          return { text: 'OAuth authorization started for "' + args.name + '".\n' + describeAuthorization(attempt) }
        }
        case 'cancel_authorization': {
          const result = await manager.cancelAuthorization(args.name, args.attemptId)
          return { text: result.message }
        }
        case 'sign_out': {
          const result = await manager.signOutServer(args.name)
          return { text: result.message }
        }
        default:
          throw new ManagerError('Unknown action "' + String(args.action) + '". Use list, save, remove, enable, disable, restart, probe, authorize, cancel_authorization or sign_out.')
      }
    },
  }

  const skillTool = {
    ...SKILL_TOOL,
    output: outputFor(),
    async execute(args, exec) {
      switch (args.action) {
        case 'list': {
          const skills = await manager.listSkills(normalizeCwdInput(args.cwd))
          const menuState = manager.getSlashMenuEnabled() ? 'chat / menu ON' : 'chat / menu OFF (master switch)'
          const lines = ['Skills (' + skills.length + ', ' + menuState + '):']
          for (const skill of skills) {
            const flags = (skill.modelInvocable ? 'model' : 'no-model') + '/' + (skill.userInvocable ? 'user' : 'no-user')
            const slash = skill.slashVisible ? 'chat / shown' : 'chat / hidden'
            const edit = skill.editable ? 'editable' : 'read-only'
            lines.push('- ' + skill.name + ' [' + skill.source + ', ' + flags + ', ' + slash + ', ' + edit + ']: ' + skill.description + (skill.path ? ' — ' + skill.path : ''))
          }
          if (skills.length === 0) lines.push('(none)')
          return { text: lines.join('\n') }
        }
        case 'get': {
          const skill = await manager.getSkill(args.name, normalizeCwdInput(args.cwd))
          const head = [
            'Skill: ' + skill.name,
            'Description: ' + skill.description,
            ...(skill.whenToUse ? ['When to use: ' + skill.whenToUse] : []),
            'Source: ' + skill.source + ' | Provider: ' + skill.provider + ' | ' + (skill.editable ? 'editable' : 'read-only'),
            'Model invocable: ' + skill.modelInvocable + ' | User invocable: ' + skill.userInvocable,
            'Shown in chat / suggestions: ' + (skill.slashVisible ? 'yes' : 'no'),
            ...(skill.path ? ['Path: ' + skill.path] : []),
            ...(skill.readError ? ['Read warning: ' + skill.readError] : []),
            '',
            skill.body,
          ]
          return { text: head.join('\n') }
        }
        case 'save': {
          const result = await manager.saveSkill(args)
          notifySkillCatalogChanged(ctx)
          return { text: result.message + ' Path: ' + result.path + (result.refreshed ? '' : ' (The catalog refresh is still pending; it will update when the provider notices the file.)') }
        }
        case 'delete': {
          const result = await manager.deleteSkill({ name: args.name, cwd: args.cwd })
          notifySkillCatalogChanged(ctx)
          return { text: result.message + ' Removed: ' + result.path }
        }
        case 'slash': {
          if (typeof args.visible !== 'boolean') throw new ManagerError('Action slash requires visible=true or false.')
          const result = await manager.setSkillSlashVisibility({ name: args.name, visible: args.visible, cwd: args.cwd })
          notifySkillCatalogChanged(ctx)
          return { text: result.message + (result.editable ? ' (saved as user-invocable in SKILL.md)' : ' (saved in the manager hide list)') }
        }
        case 'slash_menu': {
          if (typeof args.enabled !== 'boolean') throw new ManagerError('Action slash_menu requires enabled=true or false.')
          const result = await manager.setSlashMenuEnabled(args.enabled)
          notifySkillCatalogChanged(ctx)
          return { text: result.message }
        }
        case 'slash_list': {
          const catalog = ctx.get('sessionSkillCatalog')
          if (catalog === undefined) throw new ManagerError('The session skill catalog service (sessionSkillCatalog) is not active in this profile.')
          const sessionId = exec?.agent?.id
          if (sessionId === undefined) throw new ManagerError('slash_list requires an Agent session context.')
          const value = await catalog.list({ sessionId }, exec.signal)
          const names = (value?.skills ?? []).map(skill => skill.name)
          return { text: 'Chat / skill suggestions (' + names.length + '): ' + (names.length === 0 ? '(none)' : names.join(', ')) }
        }
        default:
          throw new ManagerError('Unknown action "' + String(args.action) + '". Use list, get, save, delete, slash, slash_menu or slash_list.')
      }
    },
  }

  return [mcpTool, skillTool]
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

  ctx.effect(() => {
    const disposers = makeTools(manager, ctx).map(tool => ctx.tools.register(tool))
    return () => {
      for (const dispose of disposers) {
        if (typeof dispose === 'function') dispose()
      }
    }
  }, 'mcp-skill-manager: model tools')
}
