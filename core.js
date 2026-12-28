/**
 * Shared operations for the MCP & Skills manager.
 *
 * The browser page (through the Host HTTP route in index.js) and the model-facing
 * tools both call these methods, so a change has one implementation and one set
 * of validation rules.
 */
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

/** Package name of the built-in MCP manager row whose config we edit. */
const MCP_MANAGER_PACKAGE = '@deepseek-ai/dsh-mcp-manager'
/** Server names accepted by mcp-manager (`serverName`). */
const SERVER_NAME = /^[A-Za-z0-9_-]{1,32}$/
/** The public skill-name grammar of dsh-skill. */
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** An error whose message is suitable for showing to the user. */
export class ManagerError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ManagerError'
  }
}

/** @param {unknown} error */
export function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

/** @param {unknown} value */
function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** @param {object} value */
function cloneJson(value) {
  return JSON.parse(JSON.stringify(value))
}

/** @param {object} object @param {string} key */
function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key)
}

/** Whether `child` is a strict descendant of `parent` (both absolute). */
function isInside(parent, child) {
  const a = process.platform === 'win32' ? path.resolve(parent).toLowerCase() : path.resolve(parent)
  const b = process.platform === 'win32' ? path.resolve(child).toLowerCase() : path.resolve(child)
  const rel = path.relative(a, b)
  return rel !== '' && !rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel)
}

/** Sleep for a short bounded poll. */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/** Wait until `check` returns truthy, within `timeoutMs`; never throws. */
async function waitFor(check, timeoutMs) {
  const started = Date.now()
  for (;;) {
    try {
      if (await check()) return true
    } catch {
      // The entry may not be observable yet; keep polling until the deadline.
    }
    if (Date.now() - started >= timeoutMs) return false
    await sleep(120)
  }
}

/**
 * Build the manager bound to the live Cordis context. All optional services are
 * looked up at call time so a profile without one gets a clear failure instead
 * of an activation error.
 *
 * @param {any} ctx host plugin context
 */
export function createManager(ctx) {
  // -------------------------------------------------------------------------
  // MCP servers
  // -------------------------------------------------------------------------

  /** Resolve the config editor and the active mcp-manager row. */
  function mcpConfigEntry() {
    const editor = ctx.get('configEditor')
    if (editor === undefined) {
      throw new ManagerError('The config editor service (configEditor) is not active in this profile, so MCP server settings cannot be read or changed.')
    }
    const entries = editor.entries()
    const entry = entries.find(candidate => candidate?.options?.name === MCP_MANAGER_PACKAGE)
    if (entry === undefined) {
      throw new ManagerError('No active "' + MCP_MANAGER_PACKAGE + '" row was found. This manager edits the built-in mcp-manager\'s servers map.')
    }
    return { editor, entry }
  }

  /** Read the current mcp-manager `servers` map. */
  function readMcpConfig() {
    const { editor, entry } = mcpConfigEntry()
    const config = isPlainObject(entry.options?.config) ? entry.options.config : {}
    const servers = isPlainObject(config.servers) ? config.servers : {}
    return { editor, entry, servers }
  }

  /** Convert KEY=VALUE / Name: value lines or a plain record into a plain string record. */
  function coerceStringRecord(value, label) {
    const separator = label === 'env' ? '=' : ':'
    const out = {}
    if (value === undefined || value === null) return out
    if (Array.isArray(value)) {
      for (const rawEntry of value) {
        if (typeof rawEntry !== 'string') {
          throw new ManagerError(label + ' entries must be strings like "KEY' + (separator === '=' ? '=VALUE' : ': value') + '".')
        }
        if (rawEntry.trim() === '') continue
        const at = rawEntry.indexOf(separator)
        if (at <= 0) {
          throw new ManagerError('Invalid ' + label + ' entry ' + JSON.stringify(rawEntry) + ': expected ' + (separator === '=' ? 'KEY=VALUE' : 'Name: value') + '.')
        }
        const key = rawEntry.slice(0, at).trim()
        if (key === '') throw new ManagerError('Invalid ' + label + ' entry ' + JSON.stringify(rawEntry) + ': the key is empty.')
        const raw = rawEntry.slice(at + 1)
        out[key] = separator === ':' ? raw.trim() : raw
      }
      return out
    }
    if (!isPlainObject(value)) {
      throw new ManagerError(label + ' must be an object or an array of lines.')
    }
    for (const [key, raw] of Object.entries(value)) {
      if (typeof raw !== 'string') throw new ManagerError(label + ' value for "' + key + '" must be a string.')
      out[String(key)] = raw
    }
    return out
  }

  /** Validate a boolean draft field. */
  function readBoolean(value, label) {
    if (typeof value !== 'boolean') throw new ManagerError(label + ' must be true or false.')
    return value
  }

  /**
   * Build the next stored entry from an optional existing entry and a draft.
   * Fields the caller omits are kept from `existing` when editing so a partial
   * update never silently drops advanced options or headers.
   */
  function buildServerEntry(existing, draft, fallbackName) {
    if (!isPlainObject(draft)) throw new ManagerError('Expected a JSON object describing the server.')
    const transport = draft.transport !== undefined ? draft.transport : existing?.transport
    if (transport !== 'stdio' && transport !== 'streamable-http') {
      throw new ManagerError('transport must be "stdio" or "streamable-http".')
    }
    const next = isPlainObject(existing) ? { ...existing, transport } : { transport }
    if (transport === 'stdio') {
      delete next.url
      delete next.headers
      delete next.oauth
      const command = draft.command !== undefined ? draft.command : existing?.command
      if (typeof command !== 'string' || command.trim() === '') {
        throw new ManagerError('A stdio server needs a non-empty "command".')
      }
      next.command = command.trim()
      const args = draft.args !== undefined ? draft.args : (existing?.args ?? [])
      if (!Array.isArray(args) || args.some(arg => typeof arg !== 'string')) {
        throw new ManagerError('"args" must be an array of strings.')
      }
      if (args.length > 0) next.args = [...args]
      else delete next.args
      const env = coerceStringRecord(draft.env !== undefined ? draft.env : existing?.env, 'env')
      if (Object.keys(env).length > 0) next.env = env
      else delete next.env
      const cwd = draft.cwd !== undefined ? draft.cwd : existing?.cwd
      if (typeof cwd === 'string' && cwd.trim() !== '') next.cwd = cwd.trim()
      else delete next.cwd
    } else {
      delete next.command
      delete next.args
      delete next.env
      delete next.cwd
      const url = draft.url !== undefined ? draft.url : existing?.url
      if (typeof url !== 'string' || url.trim() === '') {
        throw new ManagerError('A streamable-http server needs a non-empty "url".')
      }
      let parsed
      try {
        parsed = new URL(url)
      } catch {
        throw new ManagerError('"url" must be a valid http:// or https:// URL.')
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new ManagerError('"url" must use http:// or https://.')
      }
      next.url = url.trim()
      const headers = coerceStringRecord(draft.headers !== undefined ? draft.headers : existing?.headers, 'headers')
      if (Object.keys(headers).length > 0) next.headers = headers
      else delete next.headers
      // ---- OAuth: opt-in per streamable-http server ----
      const oauthDetailGiven = draft.oauthCredentialKey !== undefined || draft.oauthClientId !== undefined || draft.oauthScope !== undefined
      const wantsOAuth = draft.oauth !== undefined
        ? readBoolean(draft.oauth, 'oauth')
        : (existing?.oauth !== undefined || oauthDetailGiven)
      if (wantsOAuth) {
        const previous = isPlainObject(existing?.oauth) ? existing.oauth : {}
        const credentialKeyRaw = draft.oauthCredentialKey !== undefined ? draft.oauthCredentialKey : previous.credentialKey
        let credentialKey = typeof credentialKeyRaw === 'string' ? credentialKeyRaw.trim() : ''
        if (credentialKey === '') credentialKey = 'mcp-client/' + (fallbackName ?? 'server')
        if (!credentialKey.startsWith('mcp-client/') || credentialKey.length <= 'mcp-client/'.length) {
          throw new ManagerError('OAuth credential key must be a stable key like "mcp-client/<id>" (the mcp-client/ prefix is required).')
        }
        if (Object.keys(headers).some(key => key.toLowerCase() === 'authorization')) {
          throw new ManagerError('OAuth cannot be combined with an Authorization header. Remove the Authorization header to use OAuth, or keep the header and turn OAuth off.')
        }
        const oauth = { ...previous, credentialKey }
        const clientId = draft.oauthClientId !== undefined ? draft.oauthClientId : previous.clientId
        if (typeof clientId === 'string' && clientId.trim() !== '') oauth.clientId = clientId.trim()
        else delete oauth.clientId
        const oauthScope = draft.oauthScope !== undefined ? draft.oauthScope : previous.scope
        if (typeof oauthScope === 'string' && oauthScope.trim() !== '') oauth.scope = oauthScope.trim()
        else delete oauth.scope
        next.oauth = oauth
      } else {
        delete next.oauth
      }
    }
    if (draft.enabled !== undefined) next.enabled = readBoolean(draft.enabled, 'enabled')
    else if (next.enabled === undefined) next.enabled = true
    return next
  }

  /**
   * Add a server or replace an existing one. Renaming is allowed when
   * `originalName` names the existing key.
   *
   * @param {object} draft
   */
  async function saveServer(draft) {
    if (!isPlainObject(draft)) throw new ManagerError('Expected a JSON object describing the server.')
    const name = typeof draft.name === 'string' ? draft.name.trim() : ''
    if (!SERVER_NAME.test(name)) {
      throw new ManagerError('Server name must be 1-32 characters using letters, digits, underscore or hyphen.')
    }
    const originalName = typeof draft.originalName === 'string' && draft.originalName.trim() !== ''
      ? draft.originalName.trim()
      : undefined
    if (originalName !== undefined && !SERVER_NAME.test(originalName)) {
      throw new ManagerError('originalName is not a valid server name.')
    }
    const { editor, entry } = mcpConfigEntry()
    let renamedFrom
    await editor.edit(entry, current => {
      const currentServers = isPlainObject(current.servers) ? current.servers : {}
      if (originalName !== undefined && !hasOwn(currentServers, originalName)) {
        throw new ManagerError('MCP server "' + originalName + '" does not exist in the mcp-manager configuration. It may be registered by a plugin, which this manager does not edit.')
      }
      if (hasOwn(currentServers, name) && name !== originalName) {
        throw new ManagerError('An MCP server named "' + name + '" already exists in this profile.')
      }
      const nextServers = { ...currentServers }
      if (originalName !== undefined) {
        delete nextServers[originalName]
        if (originalName !== name) renamedFrom = originalName
      }
      const nextEntry = buildServerEntry(originalName !== undefined ? currentServers[originalName] : undefined, draft, name)
      if (isPlainObject(nextEntry.oauth)) {
        for (const [otherName, other] of Object.entries(nextServers)) {
          if (otherName === name) continue
          if (isPlainObject(other?.oauth) && other.oauth.credentialKey === nextEntry.oauth.credentialKey) {
            throw new ManagerError('OAuth credential key "' + nextEntry.oauth.credentialKey + '" is already used by server "' + otherName + '". Choose a distinct key.')
          }
        }
      }
      nextServers[name] = nextEntry
      return { ...current, servers: nextServers }
    })
    return {
      ok: true,
      name,
      renamedFrom,
      message: originalName === undefined ? 'Added MCP server "' + name + '".' : 'Saved MCP server "' + name + '".',
    }
  }

  /** Remove one configured MCP server. */
  async function removeServer(name) {
    if (typeof name !== 'string' || name.trim() === '') throw new ManagerError('Server name is required.')
    const trimmed = name.trim()
    const { editor, entry } = mcpConfigEntry()
    await editor.edit(entry, current => {
      const currentServers = isPlainObject(current.servers) ? current.servers : {}
      if (!hasOwn(currentServers, trimmed)) {
        throw new ManagerError('MCP server "' + trimmed + '" does not exist in the mcp-manager configuration. Servers registered by plugins cannot be removed here.')
      }
      const nextServers = { ...currentServers }
      delete nextServers[trimmed]
      return { ...current, servers: nextServers }
    })
    return { ok: true, name: trimmed, message: 'Removed MCP server "' + trimmed + '".' }
  }

  /** Toggle a configured MCP server. */
  async function setServerEnabled(name, enabled) {
    if (typeof name !== 'string' || name.trim() === '') throw new ManagerError('Server name is required.')
    const trimmed = name.trim()
    const nextEnabled = readBoolean(enabled, 'enabled')
    const { editor, entry } = mcpConfigEntry()
    await editor.edit(entry, current => {
      const currentServers = isPlainObject(current.servers) ? current.servers : {}
      if (!hasOwn(currentServers, trimmed)) {
        throw new ManagerError('MCP server "' + trimmed + '" does not exist in the mcp-manager configuration.')
      }
      return {
        ...current,
        servers: { ...currentServers, [trimmed]: { ...currentServers[trimmed], enabled: nextEnabled } },
      }
    })
    return { ok: true, name: trimmed, enabled: nextEnabled, message: (nextEnabled ? 'Enabled' : 'Disabled') + ' MCP server "' + trimmed + '".' }
  }

  /** Look up the live MCP manager service. */
  function mcpManagerOrThrow() {
    const manager = ctx.get('mcpManager')
    if (manager === undefined) {
      throw new ManagerError('The MCP manager service (mcpManager) is not active in this profile.')
    }
    return manager
  }

  /** Rebuild one server's live instance. */
  async function restartServer(name) {
    if (typeof name !== 'string' || name.trim() === '') throw new ManagerError('Server name is required.')
    const trimmed = name.trim()
    await mcpManagerOrThrow().restart(trimmed)
    return { ok: true, name: trimmed, message: 'Restart requested for MCP server "' + trimmed + '".' }
  }

  /** Probe one server without touching the live instance. */
  async function probeServer(name, signal) {
    if (typeof name !== 'string' || name.trim() === '') throw new ManagerError('Server name is required.')
    const trimmed = name.trim()
    const manager = mcpManagerOrThrow()
    const options = { timeoutMs: 20000, maxToolNames: 50 }
    if (signal !== undefined) options.signal = signal
    return await manager.probe(trimmed, options)
  }

  /** Start (or return the active) explicit OAuth attempt for one managed server. */
  async function startAuthorization(name) {
    if (typeof name !== 'string' || name.trim() === '') throw new ManagerError('Server name is required.')
    const trimmed = name.trim()
    return await mcpManagerOrThrow().startAuthorization(trimmed)
  }

  /** Cancel the active OAuth attempt of one server. */
  async function cancelAuthorization(name, attemptId) {
    if (typeof name !== 'string' || name.trim() === '') throw new ManagerError('Server name is required.')
    const trimmed = name.trim()
    const manager = mcpManagerOrThrow()
    let id = typeof attemptId === 'string' && attemptId !== '' ? attemptId : undefined
    if (id === undefined) {
      const row = manager.list().find(view => view.name === trimmed)
      id = row?.authorization?.id
    }
    if (id === undefined) throw new ManagerError('There is no active authorization attempt for server "' + trimmed + '".')
    await manager.cancelAuthorization(trimmed, id)
    return { ok: true, name: trimmed, message: 'Cancelled the authorization attempt for server "' + trimmed + '".' }
  }

  /** Delete the locally stored OAuth grant for one server (remote revocation is not performed). */
  async function signOutServer(name) {
    if (typeof name !== 'string' || name.trim() === '') throw new ManagerError('Server name is required.')
    const trimmed = name.trim()
    await mcpManagerOrThrow().signOut(trimmed)
    return { ok: true, name: trimmed, message: 'Cleared the stored OAuth grant for server "' + trimmed + '".' }
  }

  // -------------------------------------------------------------------------
  // Skills
  // -------------------------------------------------------------------------

  /** @returns {string} */
  function dshHome() {
    return path.resolve(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'))
  }

  /** @returns {string} */
  function agentsHome() {
    return path.resolve(process.env.DSH_AGENTS_HOME || path.join(os.homedir(), '.agents'))
  }

  /** Normalize an optional working directory argument. */
  function normalizeCwd(value) {
    if (value === undefined || value === null || value === '') return undefined
    if (typeof value !== 'string') throw new ManagerError('cwd must be a string path.')
    const trimmed = value.trim()
    if (trimmed === '') return undefined
    return path.resolve(trimmed)
  }

  /** Writable filesystem roots for the source of one skill. */
  function writableRoot(source, cwd) {
    switch (source) {
      case 'user-dsh': return path.join(dshHome(), 'skills')
      case 'user-agents': return path.join(agentsHome(), 'skills')
      case 'project-dsh': return cwd === undefined ? undefined : path.join(cwd, '.dsh', 'skills')
      case 'project-agents': return cwd === undefined ? undefined : path.join(cwd, '.agents', 'skills')
      default: return undefined
    }
  }

  /**
   * Whether the manager may edit or delete this skill: the listed source must
   * be a known writable root AND the real path must stay inside that root, so
   * a symlink pointing elsewhere is treated as read-only.
   */
  function isSkillWritable(summary, cwd) {
    if (typeof summary.path !== 'string' || summary.path === '') return false
    const root = writableRoot(summary.source, cwd)
    if (root === undefined) return false
    try {
      const resolved = path.resolve(summary.path)
      if (!isInside(root, resolved)) return false
      const real = fs.realpathSync(resolved)
      const realRoot = fs.realpathSync(root)
      return isInside(realRoot, real)
    } catch {
      return false
    }
  }

  // -------------------------------------------------------------------------
  // Chat "/" visibility overrides
  // -------------------------------------------------------------------------
  // Editable skills express user invocation in their own frontmatter. Skills
  // whose provider owns their definition (bundled / runtime / read-only linked)
  // cannot be edited, so the manager keeps a small per-profile hide list here.
  // It filters only the composer's `skills/list` menu; the model catalog and
  // the skill content are untouched.
  function hiddenSlashStatePath() {
    return path.join(dshHome(), 'mcp-skill-manager.json')
  }

  function readSlashSettings() {
    try {
      const data = JSON.parse(fs.readFileSync(hiddenSlashStatePath(), 'utf8'))
      if (!isPlainObject(data)) return { slashMenuEnabled: true, hiddenSlashSkills: [] }
      const hidden = Array.isArray(data.hiddenSlashSkills)
        ? [...new Set(data.hiddenSlashSkills.filter(name => typeof name === 'string' && SKILL_NAME.test(name)))]
        : []
      return { slashMenuEnabled: data.slashMenuEnabled !== false, hiddenSlashSkills: hidden }
    } catch {
      return { slashMenuEnabled: true, hiddenSlashSkills: [] }
    }
  }

  function readHiddenSlashSkills() {
    return readSlashSettings().hiddenSlashSkills
  }

  /** @returns {string[]} sorted hidden skill names */
  function getHiddenSlashSkills() {
    return [...readHiddenSlashSkills()].sort()
  }

  /** Whether the whole chat `/` skill suggestion list is enabled. */
  function getSlashMenuEnabled() {
    return readSlashSettings().slashMenuEnabled
  }

  function hiddenSlashSkillSet() {
    return new Set(readHiddenSlashSkills())
  }

  function writeSlashState(settings) {
    const target = hiddenSlashStatePath()
    fs.mkdirSync(path.dirname(target), { recursive: true })
    const clean = [...new Set(settings.hiddenSlashSkills)].filter(name => typeof name === 'string' && SKILL_NAME.test(name)).sort()
    const text = JSON.stringify({
      slashMenuEnabled: settings.slashMenuEnabled !== false,
      hiddenSlashSkills: clean,
    }, null, 2) + '\n'
    const temp = target + '.tmp-' + process.pid
    fs.writeFileSync(temp, text, 'utf8')
    try {
      fs.renameSync(temp, target)
    } catch (error) {
      try { fs.rmSync(temp, { force: true }) } catch { /* ignore cleanup failure */ }
      throw error
    }
    return clean
  }

  function writeHiddenSlashSkills(names) {
    const current = readSlashSettings()
    return writeSlashState({ slashMenuEnabled: current.slashMenuEnabled, hiddenSlashSkills: names })
  }

  /** Enable or disable every skill suggestion in the chat composer's `/` menu. */
  function setSlashMenuEnabled(enabled) {
    if (typeof enabled !== 'boolean') throw new ManagerError('enabled must be true or false.')
    const current = readSlashSettings()
    writeSlashState({ slashMenuEnabled: enabled, hiddenSlashSkills: current.hiddenSlashSkills })
    return {
      ok: true, enabled, hiddenSlashSkills: [...current.hiddenSlashSkills].sort(),
      message: enabled ? 'Chat / skill suggestions enabled.' : 'Chat / skill suggestions disabled for all skills.',
    }
  }

  /** Compact form of a SkillSummary plus whether this manager can edit it. */
  function summarizeSkill(summary, cwd, hiddenSlashSkills) {
    const invocation = isPlainObject(summary.invocation) ? summary.invocation : {}
    const hiddenFromSlash = hiddenSlashSkills !== undefined && hiddenSlashSkills.has(summary.name)
    return {
      name: summary.name,
      description: summary.description,
      ...(typeof summary.whenToUse === 'string' && summary.whenToUse !== '' ? { whenToUse: summary.whenToUse } : {}),
      source: summary.source,
      provider: summary.provider,
      path: typeof summary.path === 'string' ? summary.path : null,
      modelInvocable: invocation.modelInvocable !== false,
      userInvocable: invocation.userInvocable !== false,
      slashVisible: invocation.userInvocable !== false && !hiddenFromSlash,
      editable: isSkillWritable(summary, cwd),
    }
  }

  /** List the skill scopes offered in the page. */
  function skillScopes() {
    const scopes = [{ id: '__user__', title: null, cwd: null }]
    const registry = ctx.get('workspaceRegistry')
    if (registry === undefined) return scopes
    try {
      const environments = registry.environments
      for (const workspace of registry.list()) {
        let cwd
        try {
          // DSH 0.4+: a workspace owns an environment; its main directory is
          // the workspace directory. Keep the old `path` as a legacy fallback.
          cwd = environments !== undefined && workspace.defaultEnvironmentId !== undefined
            ? environments.mainDirectory(workspace.defaultEnvironmentId)
            : workspace.path
        } catch {
          cwd = undefined
        }
        if (typeof cwd !== 'string' || cwd === '') continue
        scopes.push({ id: String(workspace.id), title: workspace.title || cwd, cwd })
      }
    } catch {
      // Workspace discovery is a convenience; the user scope stays available.
    }
    return scopes
  }

  /** Resolve the skills registry or throw a clear error. */
  function skillsOrThrow() {
    const skills = ctx.get('skills')
    if (skills === undefined) {
      throw new ManagerError('The skills registry service (skills) is not active in this profile.')
    }
    return skills
  }

  /** Options passed to ctx.skills.* for a view. */
  function viewOptions(cwd, scope) {
    return {
      ...(cwd === undefined ? {} : { cwd }),
      ...(scope === undefined ? {} : { scope }),
    }
  }

  /**
   * Run one skills-registry read in the scope whose preset contributes the
   * filesystem providers. dsh-doc and the user's local skills live in that
   * layer, not in the Host's global layer. A live agent is its own scope key;
   * without one we lease the default preset's standing scope for this read.
   */
  async function withSkillScope(_cwd, run) {
    const agents = ctx.get('agents')
    let scope
    let release
    if (agents !== undefined) {
      try {
        const live = agents.list()
        if (live.length > 0) scope = live[0]
      } catch { /* fall through to the preset lease */ }
    }
    if (scope === undefined) {
      const presets = ctx.get('agentPresets')
      if (presets !== undefined) {
        try {
          const lease = await presets.acquireScope()
          scope = lease.key
          release = async () => {
            try {
              const dispose = lease[Symbol.asyncDispose]
              if (typeof dispose === 'function') await dispose.call(lease)
              else if (typeof lease.dispose === 'function') await lease.dispose()
            } catch { /* a failed lease release must not replace the operation result */ }
          }
        } catch { /* no preset scope: the global layer is all we can read */ }
      }
    }
    try {
      return await run(scope)
    } finally {
      if (release !== undefined) await release()
    }
  }

  /** Split a SKILL.md file into its frontmatter text and trimmed body. */
  function splitFrontmatter(raw) {
    const firstLineEnd = raw.indexOf('\n')
    if (firstLineEnd < 0) return undefined
    if (raw.slice(0, firstLineEnd).replace(/\r$/, '') !== '---') return undefined
    let lineStart = firstLineEnd + 1
    while (lineStart <= raw.length) {
      const nextNewline = raw.indexOf('\n', lineStart)
      const lineEnd = nextNewline < 0 ? raw.length : nextNewline
      const line = raw.slice(lineStart, lineEnd).replace(/\r$/, '')
      if (line === '---') {
        const bodyStart = nextNewline < 0 ? raw.length : nextNewline + 1
        return { yaml: raw.slice(firstLineEnd + 1, lineStart), body: raw.slice(bodyStart).trim() }
      }
      if (nextNewline < 0) return undefined
      lineStart = nextNewline + 1
    }
    return undefined
  }

  /** Read one skill's current on-disk body (throws a clear error when unreadable). */
  async function readSkillBody(summary) {
    if (typeof summary.path !== 'string') return ''
    const raw = await fsp.readFile(summary.path, 'utf8')
    const split = splitFrontmatter(raw)
    return split === undefined ? raw : split.body
  }

  /** Validate and normalize the editable fields of a skill. */
  function normalizeSkillFields(draft, fallback) {
    const merged = fallback === undefined ? draft : {
      name: draft.name !== undefined ? draft.name : fallback.name,
      description: draft.description !== undefined ? draft.description : fallback.description,
      whenToUse: draft.whenToUse !== undefined ? draft.whenToUse : fallback.whenToUse,
      body: draft.body !== undefined ? draft.body : fallback.body,
      modelInvocable: draft.modelInvocable !== undefined ? draft.modelInvocable : fallback.modelInvocable,
      userInvocable: draft.userInvocable !== undefined ? draft.userInvocable : fallback.userInvocable,
    }
    const name = typeof merged.name === 'string' ? merged.name.trim() : ''
    if (!SKILL_NAME.test(name)) {
      throw new ManagerError('Skill name must be kebab-case: lowercase letters and digits separated by single hyphens (for example "my-skill").')
    }
    const description = typeof merged.description === 'string' ? merged.description.trim() : ''
    if (description === '') throw new ManagerError('A skill needs a non-empty description.')
    const whenToUse = typeof merged.whenToUse === 'string' ? merged.whenToUse.trim() : ''
    const body = typeof merged.body === 'string' ? merged.body.replace(/\r\n/g, '\n') : ''
    const modelInvocable = typeof merged.modelInvocable === 'boolean' ? merged.modelInvocable : true
    const userInvocable = typeof merged.userInvocable === 'boolean' ? merged.userInvocable : true
    return { name, description, whenToUse, body, modelInvocable, userInvocable }
  }

  /** Serialize a skill to SKILL.md text with valid YAML frontmatter. */
  function composeSkillFile(fields) {
    const lines = ['---', 'name: ' + JSON.stringify(fields.name), 'description: ' + JSON.stringify(fields.description)]
    if (fields.whenToUse !== '') lines.push('whenToUse: ' + JSON.stringify(fields.whenToUse))
    lines.push('disable-model-invocation: ' + (fields.modelInvocable ? 'false' : 'true'))
    lines.push('user-invocable: ' + (fields.userInvocable ? 'true' : 'false'))
    lines.push('---', '')
    if (fields.body !== '') lines.push(fields.body.replace(/\n+$/, ''))
    return lines.join('\n') + '\n'
  }

  /** Write a file atomically inside its directory (temp file + rename). */
  async function writeSkillFile(file, text) {
    const dir = path.dirname(file)
    await fsp.mkdir(dir, { recursive: true })
    const temp = path.join(dir, '.mcp-skill-manager-' + process.pid + '-' + Date.now() + '.tmp')
    await fsp.writeFile(temp, text, 'utf8')
    try {
      await fsp.rename(temp, file)
    } catch (error) {
      await fsp.rm(temp, { force: true }).catch(() => {})
      throw error
    }
  }

  /**
   * List skills for one view scope.
   * @param {string|undefined} cwd
   */
  async function listSkills(cwd) {
    const skills = skillsOrThrow()
    return await withSkillScope(cwd, async (viewScope) => {
      const list = await skills.list(viewOptions(cwd, viewScope))
      const hidden = hiddenSlashSkillSet()
      return list.map(summary => summarizeSkill(summary, cwd, hidden))
    })
  }

  /**
   * Read a skill's body and metadata from the current view.
   * @param {string} name
   * @param {string|undefined} cwd
   */
  async function getSkill(name, cwd) {
    if (typeof name !== 'string' || SKILL_NAME.test(name) === false) throw new ManagerError('A valid skill name is required.')
    const skills = skillsOrThrow()
    return await withSkillScope(cwd, async (viewScope) => {
      const list = await skills.list(viewOptions(cwd, viewScope))
      const summary = list.find(candidate => candidate.name === name)
      if (summary === undefined) throw new ManagerError('Skill "' + name + '" was not found in this scope. It may have been moved or removed.')
      let body
      let readError = null
      try {
        body = await readSkillBody(summary)
      } catch (error) {
        readError = errorMessage(error)
        const definition = await skills.get(name, viewOptions(cwd, viewScope))
        body = definition?.content ?? ''
      }
      return { ...summarizeSkill(summary, cwd, hiddenSlashSkillSet()), body, ...(readError === null ? {} : { readError }) }
    })
  }

  /**
   * Create a skill, or update an existing writable skill when `originalName` is
   * supplied. Updating keeps the existing file (directory bundle or flat file)
   * and rewrites its frontmatter and body.
   *
   * @param {object} draft
   */
  async function saveSkill(draft) {
    if (!isPlainObject(draft)) throw new ManagerError('Expected a JSON object describing the skill.')
    const cwd = normalizeCwd(draft.cwd)
    const originalName = typeof draft.originalName === 'string' && draft.originalName.trim() !== ''
      ? draft.originalName.trim()
      : undefined
    const skills = skillsOrThrow()
    return await withSkillScope(cwd, async (viewScope) => {
    const list = await skills.list(viewOptions(cwd, viewScope))

    if (originalName !== undefined) {
      const summary = list.find(candidate => candidate.name === originalName)
      if (summary === undefined) {
        throw new ManagerError('Skill "' + originalName + '" was not found in this scope. Refresh and try again.')
      }
      if (!isSkillWritable(summary, cwd)) {
        throw new ManagerError('Skill "' + originalName + '" is read-only here: it comes from a built-in/plugin provider or is linked outside a writable skill directory.')
      }
      if (draft.name !== undefined && String(draft.name).trim() !== originalName) {
        throw new ManagerError('Renaming an existing skill is not supported. Create a new skill with the new name and delete the old one instead.')
      }
      let body
      try {
        body = await readSkillBody(summary)
      } catch (error) {
        throw new ManagerError('Cannot read the current skill file: ' + errorMessage(error))
      }
      const fields = normalizeSkillFields(draft, {
        name: originalName,
        description: summary.description,
        whenToUse: summary.whenToUse ?? '',
        body,
        modelInvocable: summary.invocation?.modelInvocable !== false,
        userInvocable: summary.invocation?.userInvocable !== false,
      })
      await writeSkillFile(summary.path, composeSkillFile(fields))
      const refreshed = await waitFor(async () => {
        const next = await skills.list(viewOptions(cwd, viewScope))
        const current = next.find(candidate => candidate.name === originalName)
        return current !== undefined
          && current.description === fields.description
          && (current.whenToUse ?? '') === fields.whenToUse
          && (current.invocation?.modelInvocable !== false) === fields.modelInvocable
          && (current.invocation?.userInvocable !== false) === fields.userInvocable
      }, 2500)
      return { ok: true, name: originalName, path: summary.path, updated: true, refreshed, message: 'Saved skill "' + originalName + '".' }
    }

    const fields = normalizeSkillFields(draft, undefined)
    const scope = draft.scope === 'project' ? 'project' : 'user'
    let root
    if (scope === 'project') {
      if (cwd === undefined) throw new ManagerError('A workspace cwd is required to create a project skill.')
      root = path.join(cwd, '.dsh', 'skills')
    } else {
      root = path.join(dshHome(), 'skills')
    }
    const existing = list.find(candidate => candidate.name === fields.name)
    if (existing !== undefined) {
      throw new ManagerError('A skill named "' + fields.name + '" already exists in this view (source: ' + existing.source + '). Edit it instead, or choose another name.')
    }
    const dir = path.join(root, fields.name)
    const file = path.join(dir, 'SKILL.md')
    if (fs.existsSync(dir) || fs.existsSync(path.join(root, fields.name + '.md'))) {
      throw new ManagerError('A skill file or directory for "' + fields.name + '" already exists at ' + dir + '. Remove it or choose another name.')
    }
    await writeSkillFile(file, composeSkillFile(fields))
    const refreshed = await waitFor(async () => {
      const next = await skills.list(viewOptions(cwd, viewScope))
      return next.some(candidate => candidate.name === fields.name && candidate.source === (scope === 'project' ? 'project-dsh' : 'user-dsh'))
    }, 2500)
    return { ok: true, name: fields.name, path: file, created: true, refreshed, message: 'Created skill "' + fields.name + '".' }
    })
  }

  /**
   * Delete a writable skill's file or its entire directory bundle.
   * @param {{name: string, cwd?: string}} request
   */
  async function deleteSkill(request) {
    if (!isPlainObject(request)) throw new ManagerError('Expected { name, cwd? }.')
    const cwd = normalizeCwd(request.cwd)
    const name = typeof request.name === 'string' ? request.name.trim() : ''
    if (!SKILL_NAME.test(name)) throw new ManagerError('A valid skill name is required.')
    const skills = skillsOrThrow()
    return await withSkillScope(cwd, async (viewScope) => {
    const list = await skills.list(viewOptions(cwd, viewScope))
    const summary = list.find(candidate => candidate.name === name)
    if (summary === undefined) throw new ManagerError('Skill "' + name + '" was not found in this scope. It may have been moved or removed.')
    if (!isSkillWritable(summary, cwd)) {
      throw new ManagerError('Skill "' + name + '" is read-only here: it comes from a built-in/plugin provider or is linked outside a writable skill directory.')
    }
    const file = path.resolve(summary.path)
    const isBundle = path.basename(file).toLowerCase() === 'skill.md'
    const target = isBundle ? path.dirname(file) : file
    // Re-check the actual deletion target against the same real root.
    const root = writableRoot(summary.source, cwd)
    const realRoot = fs.realpathSync(root)
    const realTarget = isBundle ? fs.realpathSync(target) : fs.realpathSync(file)
    if (!isInside(realRoot, realTarget)) {
      throw new ManagerError('Refusing to delete "' + target + '": it is outside the writable skill root.')
    }
    await fsp.rm(target, { recursive: true, force: false })
    const refreshed = await waitFor(async () => {
      const next = await skills.list(viewOptions(cwd, viewScope))
      return !next.some(candidate => candidate.name === name)
    }, 2500)
    return { ok: true, name, path: target, refreshed, message: 'Deleted skill "' + name + '".' }
    })
  }

  /**
   * Control whether a skill is offered by the chat composer's `/` menu.
   * Editable skills persist this as `user-invocable` in their SKILL.md (their
   * own policy). Read-only skills use a small per-profile hide list because
   * their provider owns the file or registration.
   *
   * @param {{name: string, visible: boolean, cwd?: string|undefined}} request
   */
  async function setSkillSlashVisibility(request) {
    if (!isPlainObject(request)) throw new ManagerError('Expected { name, visible, cwd? }.')
    const cwd = normalizeCwd(request.cwd)
    const name = typeof request.name === 'string' ? request.name.trim() : ''
    if (!SKILL_NAME.test(name)) throw new ManagerError('A valid skill name is required.')
    if (typeof request.visible !== 'boolean') throw new ManagerError('visible must be true or false.')
    const visible = request.visible
    const skills = skillsOrThrow()
    return await withSkillScope(cwd, async (viewScope) => {
      const list = await skills.list(viewOptions(cwd, viewScope))
      const summary = list.find(candidate => candidate.name === name)
      if (summary === undefined) throw new ManagerError('Skill "' + name + '" was not found in this scope. It may have been moved or removed.')
      const editable = isSkillWritable(summary, cwd)
      const baseVisible = summary.invocation?.userInvocable !== false
      const hidden = hiddenSlashSkillSet()
      if (editable) {
        hidden.delete(name)
        if (baseVisible !== visible) {
          await saveSkill({ name, originalName: name, userInvocable: visible, cwd })
        }
        const cleaned = writeHiddenSlashSkills(hidden)
        return {
          ok: true, name, visible, editable: true, changedFrontmatter: baseVisible !== visible,
          hiddenSlashSkills: cleaned,
          message: (visible ? 'Shown in chat / suggestions: "' : 'Hidden from chat / suggestions: "') + name + '".',
        }
      }
      if (!baseVisible && visible) {
        throw new ManagerError('Skill "' + name + '" is read-only and declares user-invocable: false, so it cannot be enabled here.')
      }
      if (visible) hidden.delete(name)
      else hidden.add(name)
      const cleaned = writeHiddenSlashSkills(hidden)
      return {
        ok: true, name, visible, editable: false, changedFrontmatter: false,
        hiddenSlashSkills: cleaned,
        message: (visible ? 'Shown in chat / suggestions: "' : 'Hidden from chat / suggestions: "') + name + '".',
      }
    })
  }

  // -------------------------------------------------------------------------
  // Snapshot for the browser page
  // -------------------------------------------------------------------------

  /**
   * @param {{cwd?: string|undefined}} [request]
   */
  async function snapshot(request = {}) {
    const cwd = normalizeCwd(request.cwd)
    const result = {
      generatedAt: Date.now(),
      mcp: { available: false, managerAvailable: false, configAvailable: false, error: null, servers: [] },
      skills: { available: false, error: null, scope: cwd === null || cwd === undefined ? null : cwd, scopes: [], hiddenSlashSkills: [], slashMenuEnabled: true, skills: [] },
    }

    // Workspace scopes are listed even if the skills registry is unavailable.
    try {
      const slashSettings = readSlashSettings()
      result.skills.scopes = skillScopes()
      result.skills.hiddenSlashSkills = [...slashSettings.hiddenSlashSkills].sort()
      result.skills.slashMenuEnabled = slashSettings.slashMenuEnabled
    } catch (error) {
      result.skills.error = errorMessage(error)
    }

    // ---- MCP ----
    let configured = {}
    let mcpReadError = null
    try {
      configured = readMcpConfig().servers
      result.mcp.configAvailable = true
    } catch (error) {
      mcpReadError = errorMessage(error)
    }
    const manager = ctx.get('mcpManager')
    let views = []
    let managerError = null
    if (manager === undefined) {
      managerError = 'The MCP manager service (mcpManager) is not active in this profile.'
    } else {
      result.mcp.managerAvailable = true
      try {
        views = manager.list()
      } catch (error) {
        managerError = errorMessage(error)
      }
    }
    result.mcp.available = result.mcp.configAvailable || result.mcp.managerAvailable
    result.mcp.error = mcpReadError ?? managerError
    const viewByName = new Map(views.map(view => [view.name, view]))
    const seen = new Set()
    for (const [name, config] of Object.entries(configured)) {
      seen.add(name)
      const entry = isPlainObject(config) ? config : {}
      const transport = entry.transport === 'streamable-http' ? 'streamable-http' : entry.transport === 'stdio' ? 'stdio' : null
      const target = transport === 'stdio'
        ? [entry.command, ...(Array.isArray(entry.args) ? entry.args : [])].filter(part => typeof part === 'string').join(' ')
        : transport === 'streamable-http' && typeof entry.url === 'string' ? entry.url : ''
      const view = viewByName.get(name)
      result.mcp.servers.push({
        name,
        configured: true,
        enabled: entry.enabled !== false,
        transport,
        target,
        config: cloneJson(entry),
        status: view?.status ?? null,
        authorization: view?.authorization ?? null,
      })
    }
    for (const view of views) {
      if (seen.has(view.name)) continue
      result.mcp.servers.push({
        name: view.name,
        configured: false,
        enabled: true,
        transport: null,
        target: '',
        config: null,
        status: view.status ?? null,
        authorization: view.authorization ?? null,
      })
    }

    // ---- Skills ----
    const skills = ctx.get('skills')
    if (skills === undefined) {
      result.skills.error = result.skills.error ?? 'The skills registry service (skills) is not active in this profile.'
    } else {
      result.skills.available = true
      try {
        const list = await withSkillScope(cwd, viewScope => skills.list(viewOptions(cwd, viewScope)))
        const hidden = hiddenSlashSkillSet()
        result.skills.hiddenSlashSkills = [...hidden].sort()
        result.skills.skills = list.map(summary => summarizeSkill(summary, cwd, hidden))
      } catch (error) {
        result.skills.error = errorMessage(error)
      }
    }
    return result
  }

  return {
    snapshot,
    saveServer,
    removeServer,
    setServerEnabled,
    restartServer,
    probeServer,
    startAuthorization,
    cancelAuthorization,
    signOutServer,
    listSkills,
    getSkill,
    saveSkill,
    deleteSkill,
    setSkillSlashVisibility,
    setSlashMenuEnabled,
    getSlashMenuEnabled,
    getHiddenSlashSkills,
    // Exposed for unit tests and diagnostics.
    internals: { splitFrontmatter, composeSkillFile, normalizeSkillFields, buildServerEntry, coerceStringRecord, isInside },
  }
}
