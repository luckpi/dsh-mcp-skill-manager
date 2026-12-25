window.__ModuleLoader__.load({
  id: '@local/dsh-mcp-skill-manager',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback, useMemo, useRef } = React

    const NS = 'mcpSkillManager'
    const API = '/api/mcp-skill-manager'

    // -----------------------------------------------------------------------
    // Copy (zh is the source of truth for keys; other locales fall back to it)
    // -----------------------------------------------------------------------
    const zh = {
      'title': 'MCP 与技能',
      'lead': '管理当前配置档案的 MCP 服务器，以及这台电脑上的技能。修改会立即写入配置或磁盘并生效。',
      'tabs.mcp': 'MCP 服务器',
      'tabs.skills': '技能',
      'common.refresh': '刷新',
      'common.retry': '重试',
      'common.cancel': '取消',
      'common.save': '保存',
      'common.saving': '正在保存…',
      'common.delete': '删除',
      'common.edit': '编辑',
      'common.view': '查看',
      'common.close': '收起',
      'common.loading': '加载中…',
      'common.loadFailed': '无法读取管理数据：{message}',
      'common.errorPrefix': '操作失败：{message}',
      'common.readOnly': '只读',
      'common.noDescription': '（没有描述）',
      'mcp.heading': 'MCP 服务器',
      'mcp.count': '共 {count} 个',
      'mcp.add': '添加服务器',
      'mcp.empty': '还没有 MCP 服务器。点击“添加服务器”配置一个 stdio 或 streamable-http 服务器。',
      'mcp.registered': '插件注册',
      'mcp.test': '测试连接',
      'mcp.testing': '测试中…',
      'mcp.restart': '重启',
      'mcp.restarting': '重启中…',
      'mcp.restarted': '已请求重启服务器 {name}',
      'mcp.saved': '已保存服务器 {name}',
      'mcp.removed': '已删除服务器 {name}',
      'mcp.toggledOn': '已启用服务器 {name}',
      'mcp.toggledOff': '已停用服务器 {name}',
      'mcp.probePassed': '连接成功 · {tools} 个工具 · {ms} ms',
      'mcp.probePassedTruncated': '连接成功 · 至少 {tools} 个工具（列表已截断）· {ms} ms',
      'mcp.probeFailed': '连接失败：{message}',
      'mcp.probeError': '测试失败：{message}',
      'mcp.probeCleanup': '（连接关闭未确认）',
      'mcp.form.addTitle': '添加 MCP 服务器',
      'mcp.form.editTitle': '编辑 MCP 服务器',
      'mcp.form.name': '名称',
      'mcp.form.nameHint': '1–32 个字符：字母、数字、下划线或连字符。',
      'mcp.form.transport': '传输方式',
      'mcp.form.stdio': 'stdio（本地进程）',
      'mcp.form.http': 'streamable-http（HTTP 端点）',
      'mcp.form.command': '命令',
      'mcp.form.commandHint': '可执行文件路径或命令名，例如 npx。',
      'mcp.form.args': '参数',
      'mcp.form.argsHint': '每行一个参数，原样传入（不经过 shell 解析）。',
      'mcp.form.env': '环境变量',
      'mcp.form.envHint': '每行一个 KEY=VALUE；可用 ${credential:REF} 引用凭据。',
      'mcp.form.cwd': '工作目录（可选）',
      'mcp.form.url': 'URL',
      'mcp.form.headers': '请求头',
      'mcp.form.headersHint': '每行一个 Name: value；可用 ${credential:REF} 引用凭据。',
      'mcp.form.enabled': '启用此服务器',
      'mcp.form.invalidEnv': '环境变量格式错误：{line}（应为 KEY=VALUE）',
      'mcp.form.invalidHeader': '请求头格式错误：{line}（应为 Name: value）',
      'mcp.form.save': '保存服务器',
      'mcp.deleteConfirmTitle': '删除 MCP 服务器',
      'mcp.deleteConfirmBody': '确定删除服务器 “{name}”？这会从当前配置档案中移除它。',
      'mcp.status.none': '没有运行状态',
      'mcp.status.connected': '已连接 · {count} 个工具',
      'mcp.status.connecting': '连接中（第 {attempt} 次尝试）',
      'mcp.status.reconnecting': '重连中（{attempt}/{max}）',
      'mcp.status.failed': '失败：{message}',
      'mcp.status.failedReason': '失败：{reason}',
      'mcp.status.disabled': '已停用',
      'mcp.status.credentials': '等待凭据：{message}',
      'mcp.status.authorization': '等待授权（{reason}）',
      'mcp.status.closed': '已关闭',
      'mcp.status.unknown': '未知状态',
      'auth.action': '开始授权',
      'auth.reauthorize': '重新授权',
      'auth.open': '打开授权页面',
      'auth.cancel': '取消授权',
      'auth.started': '已开始 OAuth 授权，请打开授权页面完成登录。',
      'auth.cancelled': '已取消授权请求。',
      'auth.enable': '启用 OAuth 授权（浏览器登录）',
      'auth.enableHint': '用于需要 OAuth 的服务器（如 wch-documentation）。不能与 Authorization 请求头同时设置；首次授权会自动注册客户端并引导登录。',
      'auth.credentialKey': '授权凭据键',
      'auth.credentialKeyHint': '形如 mcp-client/<id>，改名时保持不变；留空则自动使用 mcp-client/<名称>。',
      'auth.clientId': '预注册 Client ID（可选）',
      'auth.scope': 'Scope（可选）',
      'auth.waitingHint': '此服务器已配置 OAuth 但还没有有效的授权。点击“开始授权”，再打开授权页面登录。',
      'auth.authorizedHint': 'OAuth 已授权，当前正在使用已保存的授权凭据。只有换账号或凭据失效时才需要“重新授权”。',
      'auth.configuredHint': 'OAuth 已配置。点击“重新授权”可发起新的登录。',
      'auth.phase.starting': '正在启动授权…',
      'auth.phase.waiting-browser': '等待浏览器授权',
      'auth.phase.exchanging': '正在交换令牌…',
      'auth.phase.committing': '正在保存授权…',
      'auth.phase.authorized': '授权完成',
      'auth.phase.cancelled': '授权已取消',
      'auth.phase.failed': '授权失败：{message}',
      'auth.phase.unknown': '授权状态：{phase}',
      'skills.heading': '技能',
      'skills.count': '共 {count} 个',
      'skills.add': '新建技能',
      'skills.scope': '作用范围',
      'skills.scopeUser': '用户与内置技能',
      'skills.search': '搜索技能…',
      'skills.empty': '此范围内没有技能。',
      'skills.searchEmpty': '没有匹配的技能。',
      'skills.modelOff': '不供模型自动调用',
      'skills.userOff': '已关闭 / 调用',
      'skills.userOffHint': '该技能声明 user-invocable: false：不会出现在 / 候选列表，也不能直接用 /名称 调用；模型仍可按需自动加载。打开「聊天框 /」开关会把它改回 user-invocable: true。',
      'skills.readOnlyTip': '内置包、插件提供或链接到其他位置的技能在这里只读。',
      'skills.slashLabel': '聊天框 /',
      'skills.slashHint': '「聊天框 /」开关控制输入 / 时这个技能是否出现。可写技能会把 user-invocable 写入 SKILL.md（关闭后 /名称 也不可直接调用）；只读技能只从 / 候选隐藏。两者都不删除技能，也不影响模型自动加载。',
      'skills.slashShown': '已在聊天框 / 候选中显示：{name}',
      'skills.slashHidden': '已从聊天框 / 候选中隐藏：{name}',
      'skills.slashDisabledTip': '该技能声明为不直接提供用户 / 调用（只读）。可在技能自己的 frontmatter 中用 user-invocable 开启。',
      'skills.masterLabel': '聊天框 / 技能候选总开关',
      'skills.masterOn': '已开启：按每个技能自己的「聊天框 /」开关显示候选。',
      'skills.masterOff': '已关闭：在聊天框输入 / 不再显示任何技能候选。',
      'skills.masterToggle': '聊天框 / 技能候选总开关',
      'skills.masterShown': '已一键开启聊天框 / 技能候选',
      'skills.masterHidden': '已一键关闭聊天框 / 技能候选',
      'skills.masterHint': '关闭总开关只影响输入 / 时的技能候选列表；每个技能自己的开关状态会保留，重新打开总开关后恢复。',
      'skills.loadDetailFailed': '无法读取技能：{message}',
      'skills.detailPath': '文件',
      'skills.detailSource': '来源',
      'skills.detailProvider': '提供者',
      'skills.detailBody': '内容',
      'skills.readOnlyNote': '此技能来自内置包、插件或只读链接，不能在这里修改或删除。',
      'skills.whenToUse': '使用时机',
      'skills.emptyBody': '（此技能没有正文）',
      'skills.deleteConfirmTitle': '删除技能',
      'skills.deleteConfirmBody': '删除技能 “{name}”？整个技能目录会被删除，无法恢复。',
      'skills.deleted': '已删除技能 {name}',
      'skills.saved': '已保存技能 {name}',
      'skills.created': '已创建技能 {name}',
      'skills.form.newTitle': '新建技能',
      'skills.form.editTitle': '编辑技能：{name}',
      'skills.form.name': '名称（kebab-case）',
      'skills.form.nameHint': '例如 my-skill：只能使用小写字母、数字和连字符。',
      'skills.form.description': '描述',
      'skills.form.descriptionHint': '必填。模型根据这段描述判断何时加载这个技能。',
      'skills.form.whenToUse': '补充使用时机（可选）',
      'skills.form.body': '技能内容（Markdown）',
      'skills.form.bodyHint': '保存后会写入 SKILL.md 的正文部分。',
      'skills.form.modelInvocable': '允许模型自动加载',
      'skills.form.userInvocable': '允许用户直接调用',
      'skills.form.destination': '保存位置',
      'skills.form.destUser': '用户技能目录（~/.dsh/skills）',
      'skills.form.destProject': '当前工作区项目目录（<cwd>/.dsh/skills）',
      'skills.form.destProjectHint': '先在上方选择一个工作区范围，才能保存到项目技能目录。',
      'skills.form.save': '保存技能',
      'skills.source.user-dsh': '用户 .dsh',
      'skills.source.user-agents': '用户 .agents',
      'skills.source.project-dsh': '项目 .dsh',
      'skills.source.project-agents': '项目 .agents',
      'skills.source.custom': '自定义目录',
      'skills.source.bundled': '内置',
      'skills.source.runtime': '运行时',
      'skills.source.other': '其他来源',
    }

    const en = {
      'title': 'MCP & skills',
      'lead': 'Manage the MCP servers of this profile and the skills on this machine. Changes are written to config or disk and take effect immediately.',
      'tabs.mcp': 'MCP servers',
      'tabs.skills': 'Skills',
      'common.refresh': 'Refresh',
      'common.retry': 'Retry',
      'common.cancel': 'Cancel',
      'common.save': 'Save',
      'common.saving': 'Saving…',
      'common.delete': 'Delete',
      'common.edit': 'Edit',
      'common.view': 'View',
      'common.close': 'Close',
      'common.loading': 'Loading…',
      'common.loadFailed': 'Could not load manager state: {message}',
      'common.errorPrefix': 'Action failed: {message}',
      'common.readOnly': 'Read-only',
      'common.noDescription': '(no description)',
      'mcp.heading': 'MCP servers',
      'mcp.count': '{count} total',
      'mcp.add': 'Add server',
      'mcp.empty': 'No MCP servers yet. Use “Add server” to configure a stdio or streamable-http server.',
      'mcp.registered': 'Plugin-registered',
      'mcp.test': 'Test connection',
      'mcp.testing': 'Testing…',
      'mcp.restart': 'Restart',
      'mcp.restarting': 'Restarting…',
      'mcp.restarted': 'Restart requested for server {name}',
      'mcp.saved': 'Saved server {name}',
      'mcp.removed': 'Removed server {name}',
      'mcp.toggledOn': 'Enabled server {name}',
      'mcp.toggledOff': 'Disabled server {name}',
      'mcp.probePassed': 'Connected · {tools} tools · {ms} ms',
      'mcp.probePassedTruncated': 'Connected · at least {tools} tools (list truncated) · {ms} ms',
      'mcp.probeFailed': 'Connection failed: {message}',
      'mcp.probeError': 'Test failed: {message}',
      'mcp.probeCleanup': ' (connection closure was not confirmed)',
      'mcp.form.addTitle': 'Add MCP server',
      'mcp.form.editTitle': 'Edit MCP server',
      'mcp.form.name': 'Name',
      'mcp.form.nameHint': '1–32 characters: letters, digits, underscore or hyphen.',
      'mcp.form.transport': 'Transport',
      'mcp.form.stdio': 'stdio (local process)',
      'mcp.form.http': 'streamable-http (HTTP endpoint)',
      'mcp.form.command': 'Command',
      'mcp.form.commandHint': 'Executable path or command name, for example npx.',
      'mcp.form.args': 'Arguments',
      'mcp.form.argsHint': 'One argument per line, passed verbatim (no shell parsing).',
      'mcp.form.env': 'Environment',
      'mcp.form.envHint': 'One KEY=VALUE per line; ${credential:REF} templates are supported.',
      'mcp.form.cwd': 'Working directory (optional)',
      'mcp.form.url': 'URL',
      'mcp.form.headers': 'Headers',
      'mcp.form.headersHint': 'One Name: value per line; ${credential:REF} templates are supported.',
      'mcp.form.enabled': 'Enable this server',
      'mcp.form.invalidEnv': 'Invalid environment line: {line} (expected KEY=VALUE)',
      'mcp.form.invalidHeader': 'Invalid header line: {line} (expected Name: value)',
      'mcp.form.save': 'Save server',
      'mcp.deleteConfirmTitle': 'Remove MCP server',
      'mcp.deleteConfirmBody': 'Remove server “{name}”? This deletes it from the active profile configuration.',
      'mcp.status.none': 'No runtime status',
      'mcp.status.connected': 'Connected · {count} tools',
      'mcp.status.connecting': 'Connecting (attempt {attempt})',
      'mcp.status.reconnecting': 'Reconnecting ({attempt}/{max})',
      'mcp.status.failed': 'Failed: {message}',
      'mcp.status.failedReason': 'Failed: {reason}',
      'mcp.status.disabled': 'Disabled',
      'mcp.status.credentials': 'Waiting for credentials: {message}',
      'mcp.status.authorization': 'Waiting for authorization ({reason})',
      'mcp.status.closed': 'Closed',
      'mcp.status.unknown': 'Unknown state',
      'auth.action': 'Authorize',
      'auth.reauthorize': 'Re-authorize',
      'auth.open': 'Open authorization page',
      'auth.cancel': 'Cancel authorization',
      'auth.started': 'OAuth authorization started. Open the authorization page to sign in.',
      'auth.cancelled': 'Authorization request cancelled.',
      'auth.enable': 'Enable OAuth authorization (browser sign-in)',
      'auth.enableHint': 'For servers that use OAuth (such as wch-documentation). Cannot be combined with an Authorization header. The client is registered dynamically on first authorization.',
      'auth.credentialKey': 'Credential key',
      'auth.credentialKeyHint': 'Shaped like mcp-client/<id>; keep it stable when renaming. Empty uses mcp-client/<name>.',
      'auth.clientId': 'Pre-registered client ID (optional)',
      'auth.scope': 'Scope (optional)',
      'auth.waitingHint': 'OAuth is configured for this server, but no valid authorization is present. Choose “Authorize”, then open the authorization page to sign in.',
      'auth.authorizedHint': 'OAuth is authorized; the saved grant is currently in use. Choose Re-authorize only to sign in with another account or when the credential has expired.',
      'auth.configuredHint': 'OAuth is configured. Choose Re-authorize to start a new sign-in.',
      'auth.phase.starting': 'Starting authorization…',
      'auth.phase.waiting-browser': 'Waiting for browser authorization',
      'auth.phase.exchanging': 'Exchanging tokens…',
      'auth.phase.committing': 'Saving authorization…',
      'auth.phase.authorized': 'Authorized',
      'auth.phase.cancelled': 'Authorization cancelled',
      'auth.phase.failed': 'Authorization failed: {message}',
      'auth.phase.unknown': 'Authorization state: {phase}',
      'skills.heading': 'Skills',
      'skills.count': '{count} total',
      'skills.add': 'New skill',
      'skills.scope': 'Scope',
      'skills.scopeUser': 'User & shared skills',
      'skills.search': 'Search skills…',
      'skills.empty': 'There are no skills in this scope.',
      'skills.searchEmpty': 'No skills match this search.',
      'skills.modelOff': 'Not model-invocable',
      'skills.userOff': 'Chat / off',
      'skills.userOffHint': 'This skill declares user-invocable: false: it is not offered by the / menu and cannot be invoked as /name. The model can still load it automatically. Turn the Chat / switch back on to set user-invocable: true.',
      'skills.readOnlyTip': 'Bundled, plugin-provided and linked-out skills are read-only here.',
      'skills.slashLabel': 'Chat /',
      'skills.slashHint': 'The Chat / switch controls whether typing / offers this skill. Editable skills write user-invocable to SKILL.md (so /name also stops working); read-only skills are only hidden from the / suggestions. Neither deletes the skill or changes model loading.',
      'skills.slashShown': 'Shown in chat / suggestions: {name}',
      'skills.slashHidden': 'Hidden from chat / suggestions: {name}',
      'skills.slashDisabledTip': 'This skill declares user-invocable: false and is read-only here. Set user-invocable in its own frontmatter to enable it.',
      'skills.masterLabel': 'Chat / skill suggestions',
      'skills.masterOn': 'On: suggestions follow each skill\'s own Chat / switch.',
      'skills.masterOff': 'Off: typing / shows no skill suggestions at all.',
      'skills.masterToggle': 'Chat / skill suggestions master switch',
      'skills.masterShown': 'All chat / skill suggestions enabled',
      'skills.masterHidden': 'All chat / skill suggestions disabled',
      'skills.masterHint': 'Turning this off hides the whole / skill suggestion list; each skill\'s own switch is kept and restored when you turn it back on.',
      'skills.loadDetailFailed': 'Could not read the skill: {message}',
      'skills.detailPath': 'File',
      'skills.detailSource': 'Source',
      'skills.detailProvider': 'Provider',
      'skills.detailBody': 'Content',
      'skills.readOnlyNote': 'This skill is bundled, plugin-provided or linked read-only, so it cannot be edited or deleted here.',
      'skills.whenToUse': 'When to use',
      'skills.emptyBody': '(This skill has no body.)',
      'skills.deleteConfirmTitle': 'Delete skill',
      'skills.deleteConfirmBody': 'Delete skill “{name}”? Its whole skill directory will be removed; this cannot be undone.',
      'skills.deleted': 'Deleted skill {name}',
      'skills.saved': 'Saved skill {name}',
      'skills.created': 'Created skill {name}',
      'skills.form.newTitle': 'New skill',
      'skills.form.editTitle': 'Edit skill: {name}',
      'skills.form.name': 'Name (kebab-case)',
      'skills.form.nameHint': 'For example my-skill: lowercase letters, digits and hyphens only.',
      'skills.form.description': 'Description',
      'skills.form.descriptionHint': 'Required. The model uses this description to decide when to load the skill.',
      'skills.form.whenToUse': 'When to use (optional)',
      'skills.form.body': 'Skill content (Markdown)',
      'skills.form.bodyHint': 'Written as the body of SKILL.md.',
      'skills.form.modelInvocable': 'Let the model load this skill',
      'skills.form.userInvocable': 'Let the user invoke this skill directly',
      'skills.form.destination': 'Save location',
      'skills.form.destUser': 'User skill directory (~/.dsh/skills)',
      'skills.form.destProject': 'Project skill directory for this workspace (<cwd>/.dsh/skills)',
      'skills.form.destProjectHint': 'Select a workspace scope above before saving into its project directory.',
      'skills.form.save': 'Save skill',
      'skills.source.user-dsh': 'User .dsh',
      'skills.source.user-agents': 'User .agents',
      'skills.source.project-dsh': 'Project .dsh',
      'skills.source.project-agents': 'Project .agents',
      'skills.source.custom': 'Custom directory',
      'skills.source.bundled': 'Bundled',
      'skills.source.runtime': 'Runtime',
      'skills.source.other': 'Other source',
    }

    function interpolate(template, vars) {
      if (vars === undefined) return template
      return template.replace(/\{(\w+)\}/g, (match, key) => (vars[key] === undefined ? match : String(vars[key])))
    }
    function fallbackT(key, vars) {
      const isZh = typeof document !== 'undefined' && String(document.documentElement.lang || navigator.language || '').toLowerCase().startsWith('zh')
      const template = (isZh ? zh : en)[key] ?? en[key] ?? key
      return interpolate(template, vars)
    }

    function sourceLabel(t, source) {
      const known = ['user-dsh', 'user-agents', 'project-dsh', 'project-agents', 'custom', 'bundled', 'runtime']
      return known.includes(source) ? t('skills.source.' + source) : (source || t('skills.source.other'))
    }

    // -----------------------------------------------------------------------
    // HTTP helper. The Host route is authenticated by the same browser session
    // and requires the owner principal.
    // -----------------------------------------------------------------------
    async function apiRequest(path, payload) {
      const init = payload === undefined
        ? { method: 'GET', cache: 'no-store' }
        : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), cache: 'no-store' }
      let response
      try {
        response = await fetch(API + path, { ...init, credentials: 'same-origin' })
      } catch (error) {
        throw new Error(String(error && error.message ? error.message : error))
      }
      let data = null
      try { data = await response.json() } catch { /* handled below */ }
      if (!response.ok || !data || data.ok !== true) {
        const message = data && data.error && data.error.message ? data.error.message : ('HTTP ' + response.status + ' ' + response.statusText)
        throw new Error(message)
      }
      return data.value
    }

    function parseKeyLines(text, separator) {
      const result = []
      const lines = String(text || '').split(/\r?\n/)
      for (const line of lines) {
        if (line.trim() === '') continue
        const at = line.indexOf(separator)
        if (at <= 0) throw new Error(line)
        result.push(line)
      }
      return result
    }

    function parseArgsLines(text) {
      return String(text || '').split(/\r?\n/).filter(line => line.length > 0)
    }

    function envToText(record) {
      if (!record || typeof record !== 'object') return ''
      return Object.entries(record).map(([key, value]) => key + '=' + String(value)).join('\n')
    }
    function headersToText(record) {
      if (!record || typeof record !== 'object') return ''
      return Object.entries(record).map(([key, value]) => key + ': ' + String(value)).join('\n')
    }

    // -----------------------------------------------------------------------
    // Small presentational components
    // -----------------------------------------------------------------------
    function Btn(props) {
      const classes = ['dsh-msm-btn']
      if (props.tone === 'accent') classes.push('dsh-msm-btnAccent')
      if (props.tone === 'danger') classes.push('dsh-msm-btnDanger')
      if (props.small) classes.push('dsh-msm-btnSmall')
      return h('button', {
        type: 'button',
        className: classes.join(' '),
        disabled: props.disabled,
        title: props.title,
        'aria-label': props.ariaLabel || undefined,
        onClick: props.onClick,
      }, props.children)
    }

    function Switch(props) {
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': props.checked ? 'true' : 'false',
        'aria-label': props.label,
        title: props.label,
        className: 'dsh-msm-switch' + (props.checked ? ' dsh-msm-switchOn' : ''),
        disabled: props.disabled,
        onClick: () => props.onChange(!props.checked),
      }, h('span', { className: 'dsh-msm-switchKnob', 'aria-hidden': 'true' }))
    }

    function Field(props) {
      const wide = props.wide ? ' dsh-msm-fieldWide' : ''
      return h('label', { className: 'dsh-msm-field' + wide },
        h('span', { className: 'dsh-msm-fieldLabel' }, props.label),
        props.children,
        props.hint ? h('span', { className: 'dsh-msm-hint' }, props.hint) : null,
      )
    }

    function Badge(props) {
      return h('span', { className: 'dsh-msm-badge' + (props.tone ? ' dsh-msm-badge' + props.tone : ''), title: props.title }, props.children)
    }

    function statusTone(status) {
      if (!status) return 'idle'
      switch (status.state) {
        case 'connected': return 'ok'
        case 'connecting':
        case 'reconnecting':
        case 'waiting-credentials':
        case 'waiting-authorization': return 'warn'
        case 'failed': return 'error'
        default: return 'idle'
      }
    }

    function statusText(t, status) {
      if (!status) return t('mcp.status.none')
      switch (status.state) {
        case 'connected': return t('mcp.status.connected', { count: status.toolCount })
        case 'connecting': return t('mcp.status.connecting', { attempt: status.attempt })
        case 'reconnecting': return t('mcp.status.reconnecting', { attempt: status.attempt, max: status.maxAttempts })
        case 'failed':
          return status.lastError
            ? t('mcp.status.failed', { message: status.lastError })
            : t('mcp.status.failedReason', { reason: status.reason || 'unknown' })
        case 'disabled': return t('mcp.status.disabled')
        case 'waiting-credentials': return t('mcp.status.credentials', { message: status.lastError || '' })
        case 'waiting-authorization': return t('mcp.status.authorization', { reason: status.reason || '' })
        case 'closed': return t('mcp.status.closed')
        default: return t('mcp.status.unknown') + ' (' + String(status.state) + ')'
      }
    }

    function isAuthActive(attempt) {
      return attempt !== null && attempt !== undefined
        && ['starting', 'waiting-browser', 'exchanging', 'committing'].includes(attempt.phase)
    }

    function authPhaseText(t, attempt) {
      switch (attempt.phase) {
        case 'starting': return t('auth.phase.starting')
        case 'waiting-browser': return t('auth.phase.waiting-browser')
        case 'exchanging': return t('auth.phase.exchanging')
        case 'committing': return t('auth.phase.committing')
        case 'authorized': return t('auth.phase.authorized')
        case 'cancelled': return t('auth.phase.cancelled')
        case 'failed': return t('auth.phase.failed', { message: attempt.lastError || '' })
        default: return t('auth.phase.unknown', { phase: String(attempt.phase) })
      }
    }

    // -----------------------------------------------------------------------
    // MCP server form
    // -----------------------------------------------------------------------
    function McpServerForm(props) {
      const { t, form, setForm, saving, onSubmit, onCancel } = props
      const f = form.fields
      const set = (patch) => setForm(prev => prev === null ? prev : ({ ...prev, error: null, fields: { ...prev.fields, ...patch } }))
      const submitting = (event) => { if (event) event.preventDefault(); if (!saving) onSubmit() }
      const title = form.mode === 'edit' ? t('mcp.form.editTitle') : t('mcp.form.addTitle')
      return h('form', { className: 'dsh-msm-formCard', onSubmit: submitting, 'aria-label': title },
        h('h3', { className: 'dsh-msm-formTitle' }, title),
        form.error ? h('div', { className: 'dsh-msm-alert dsh-msm-alertError', role: 'alert' }, form.error) : null,
        h('div', { className: 'dsh-msm-formGrid' },
          h(Field, { label: t('mcp.form.name'), hint: t('mcp.form.nameHint') },
            h('input', { className: 'dsh-msm-input', value: f.name, spellCheck: false, disabled: saving,
              onChange: event => set({ name: event.target.value }) })),
          h(Field, { label: t('mcp.form.transport') },
            h('select', { className: 'dsh-msm-select', value: f.transport, disabled: saving,
              onChange: event => set({ transport: event.target.value }) },
              h('option', { value: 'stdio' }, t('mcp.form.stdio')),
              h('option', { value: 'streamable-http' }, t('mcp.form.http')))),
          f.transport === 'stdio'
            ? h(React.Fragment, null,
                h(Field, { label: t('mcp.form.command'), hint: t('mcp.form.commandHint') },
                  h('input', { className: 'dsh-msm-input', value: f.command, spellCheck: false, disabled: saving,
                    onChange: event => set({ command: event.target.value }) })),
                h(Field, { label: t('mcp.form.cwd') },
                  h('input', { className: 'dsh-msm-input', value: f.cwd, spellCheck: false, disabled: saving,
                    onChange: event => set({ cwd: event.target.value }) })),
                h(Field, { label: t('mcp.form.args'), hint: t('mcp.form.argsHint'), wide: true },
                  h('textarea', { className: 'dsh-msm-textarea', rows: 3, value: f.argsText, spellCheck: false, disabled: saving,
                    onChange: event => set({ argsText: event.target.value }) })),
                h(Field, { label: t('mcp.form.env'), hint: t('mcp.form.envHint'), wide: true },
                  h('textarea', { className: 'dsh-msm-textarea', rows: 4, value: f.envText, spellCheck: false, disabled: saving,
                    onChange: event => set({ envText: event.target.value }) })))
            : h(React.Fragment, null,
                h(Field, { label: t('mcp.form.url'), wide: true },
                  h('input', { className: 'dsh-msm-input', value: f.url, spellCheck: false, disabled: saving,
                    placeholder: 'https://example.com/mcp', onChange: event => set({ url: event.target.value }) })),
                h(Field, { label: t('mcp.form.headers'), hint: t('mcp.form.headersHint'), wide: true },
                  h('textarea', { className: 'dsh-msm-textarea', rows: 4, value: f.headersText, spellCheck: false, disabled: saving,
                    onChange: event => set({ headersText: event.target.value }) })),
                h('div', { className: 'dsh-msm-checks dsh-msm-fieldWide' },
                  h('label', { className: 'dsh-msm-check' },
                    h('input', { type: 'checkbox', checked: f.oauthEnabled, disabled: saving,
                      onChange: event => { const checked = event.target.checked; set({ oauthEnabled: checked, ...(checked && !f.oauthCredentialKey ? { oauthCredentialKey: 'mcp-client/' + (f.name.trim() || 'server') } : {}) }) } }),
                    t('auth.enable')),
                  h('span', { className: 'dsh-msm-hint' }, t('auth.enableHint')),
                ),
                f.oauthEnabled ? h(Field, { label: t('auth.credentialKey'), hint: t('auth.credentialKeyHint') },
                  h('input', { className: 'dsh-msm-input', value: f.oauthCredentialKey, spellCheck: false, disabled: saving,
                    placeholder: 'mcp-client/' + (f.name.trim() || 'server'), onChange: event => set({ oauthCredentialKey: event.target.value }) })) : null,
                f.oauthEnabled ? h(Field, { label: t('auth.clientId') },
                  h('input', { className: 'dsh-msm-input', value: f.oauthClientId, spellCheck: false, disabled: saving,
                    onChange: event => set({ oauthClientId: event.target.value }) })) : null,
                f.oauthEnabled ? h(Field, { label: t('auth.scope') },
                  h('input', { className: 'dsh-msm-input', value: f.oauthScope, spellCheck: false, disabled: saving,
                    onChange: event => set({ oauthScope: event.target.value }) })) : null),
          h('label', { className: 'dsh-msm-check' },
            h('input', { type: 'checkbox', checked: f.enabled, disabled: saving,
              onChange: event => set({ enabled: event.target.checked }) }),
            t('mcp.form.enabled')),
        ),
        h('div', { className: 'dsh-msm-formActions' },
          h(Btn, { onClick: onCancel, disabled: saving }, t('common.cancel')),
          h('button', { type: 'submit', className: 'dsh-msm-btn dsh-msm-btnAccent', disabled: saving }, saving ? t('common.saving') : t('mcp.form.save')),
        ),
      )
    }

    // -----------------------------------------------------------------------
    // Skill form
    // -----------------------------------------------------------------------
    function SkillForm(props) {
      const { t, form, setForm, saving, onSubmit, onCancel, canProject } = props
      const f = form.fields
      const set = (patch) => setForm(prev => prev === null ? prev : ({ ...prev, error: null, fields: { ...prev.fields, ...patch } }))
      const submitting = (event) => { if (event) event.preventDefault(); if (!saving) onSubmit() }
      const title = form.mode === 'edit' ? t('skills.form.editTitle', { name: form.originalName }) : t('skills.form.newTitle')
      return h('form', { className: 'dsh-msm-formCard', onSubmit: submitting, 'aria-label': title },
        h('h3', { className: 'dsh-msm-formTitle' }, title),
        form.error ? h('div', { className: 'dsh-msm-alert dsh-msm-alertError', role: 'alert' }, form.error) : null,
        h('div', { className: 'dsh-msm-formGrid' },
          h(Field, { label: t('skills.form.name'), hint: form.mode === 'new' ? t('skills.form.nameHint') : undefined },
            h('input', { className: 'dsh-msm-input', value: f.name, spellCheck: false, disabled: saving || form.mode === 'edit',
              onChange: event => set({ name: event.target.value }) })),
          h(Field, { label: t('skills.form.description'), hint: t('skills.form.descriptionHint') },
            h('input', { className: 'dsh-msm-input', value: f.description, disabled: saving,
              onChange: event => set({ description: event.target.value }) })),
          h(Field, { label: t('skills.form.whenToUse'), wide: true },
            h('input', { className: 'dsh-msm-input', value: f.whenToUse, disabled: saving,
              onChange: event => set({ whenToUse: event.target.value }) })),
          h(Field, { label: t('skills.form.body'), hint: t('skills.form.bodyHint'), wide: true },
            h('textarea', { className: 'dsh-msm-textarea', rows: 10, value: f.body, spellCheck: false, disabled: saving,
              onChange: event => set({ body: event.target.value }) })),
          h('div', { className: 'dsh-msm-checks' },
            h('label', { className: 'dsh-msm-check' },
              h('input', { type: 'checkbox', checked: f.modelInvocable, disabled: saving,
                onChange: event => set({ modelInvocable: event.target.checked }) }),
              t('skills.form.modelInvocable')),
            h('label', { className: 'dsh-msm-check' },
              h('input', { type: 'checkbox', checked: f.userInvocable, disabled: saving,
                onChange: event => set({ userInvocable: event.target.checked }) }),
              t('skills.form.userInvocable'))),
          form.mode === 'new'
            ? h('fieldset', { className: 'dsh-msm-fieldset dsh-msm-fieldWide' },
                h('legend', { className: 'dsh-msm-fieldLabel' }, t('skills.form.destination')),
                h('label', { className: 'dsh-msm-check' },
                  h('input', { type: 'radio', name: 'dsh-msm-skill-scope', checked: f.scope === 'user', disabled: saving,
                    onChange: () => set({ scope: 'user' }) }),
                  t('skills.form.destUser')),
                h('label', { className: 'dsh-msm-check' },
                  h('input', { type: 'radio', name: 'dsh-msm-skill-scope', checked: f.scope === 'project', disabled: saving || !canProject,
                    onChange: () => set({ scope: 'project' }) }),
                  t('skills.form.destProject')),
                canProject ? null : h('span', { className: 'dsh-msm-hint' }, t('skills.form.destProjectHint')))
            : null,
        ),
        h('div', { className: 'dsh-msm-formActions' },
          h(Btn, { onClick: onCancel, disabled: saving }, t('common.cancel')),
          h('button', { type: 'submit', className: 'dsh-msm-btn dsh-msm-btnAccent', disabled: saving }, saving ? t('common.saving') : t('skills.form.save')),
        ),
      )
    }

    // -----------------------------------------------------------------------
    // The Plugins page tab
    // -----------------------------------------------------------------------
    function McpSkillsManager(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackT
      const [snapshot, setSnapshot] = useState(null)
      const [loadError, setLoadError] = useState(null)
      const [tab, setTab] = useState('mcp')
      const [notice, setNotice] = useState(null)
      const [cwd, setCwd] = useState('')
      const [refreshKey, setRefreshKey] = useState(0)
      const [skillQuery, setSkillQuery] = useState('')
      const [mcpForm, setMcpForm] = useState(null)
      const [savingMcp, setSavingMcp] = useState(false)
      const [toggling, setToggling] = useState('')
      const [restarting, setRestarting] = useState('')
      const [authBusy, setAuthBusy] = useState('')
      const [slashBusy, setSlashBusy] = useState('')
      const [slashMasterBusy, setSlashMasterBusy] = useState(false)
      const [probes, setProbes] = useState({})
      const [skillDetail, setSkillDetail] = useState(null)
      const [skillForm, setSkillForm] = useState(null)
      const [savingSkill, setSavingSkill] = useState(false)
      const [confirm, setConfirm] = useState(null)
      const skillRequest = useRef(0)
      const mounted = useRef(true)
      const scrollRef = useRef(null)

      useEffect(() => {
        mounted.current = true
        return () => { mounted.current = false }
      }, [])

      const refresh = useCallback(() => setRefreshKey(key => key + 1), [])

      // Poll the Host snapshot while this tab is mounted. Polling keeps live
      // mcp-manager states (connecting → connected/failed, reconnecting) fresh
      // without requiring a reload.
      useEffect(() => {
        let cancelled = false
        let timer = null
        let tickSeq = 0
        const run = async () => {
          tickSeq += 1
          const mySeq = tickSeq
          try {
            const state = await apiRequest(cwd === '' ? '/state' : '/state?cwd=' + encodeURIComponent(cwd))
            if (!cancelled && mySeq === tickSeq) {
              setSnapshot(state)
              setLoadError(null)
            }
          } catch (error) {
            if (!cancelled && mySeq === tickSeq) setLoadError(error.message)
          } finally {
            if (!cancelled) timer = setTimeout(run, 3000)
          }
        }
        run()
        return () => { cancelled = true; if (timer !== null) clearTimeout(timer) }
      }, [cwd, refreshKey])

      // The heading and tab bar live outside the scroll region (see the root
      // markup below), so switching tabs never hides them. Start each tab at
      // the top of its own content instead of inheriting the previous scroll.
      useEffect(() => {
        if (scrollRef.current !== null) scrollRef.current.scrollTop = 0
      }, [tab, cwd])

      // Escape closes the inline confirmation.
      useEffect(() => {
        if (confirm === null) return undefined
        const onKeyDown = (event) => { if (event.key === 'Escape') setConfirm(null) }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [confirm])

      const ok = (text) => setNotice({ kind: 'ok', text })
      const fail = (error) => setNotice({ kind: 'error', text: t('common.errorPrefix', { message: error && error.message ? error.message : String(error) }) })
      const clearNotice = () => setNotice(null)

      // -- MCP handlers ----------------------------------------------------
      const openNewServer = () => {
        clearNotice()
        setMcpForm({
          mode: 'new', originalName: null, error: null,
          fields: {
            name: '', transport: 'stdio', command: '', argsText: '', envText: '', cwd: '', url: '', headersText: '', enabled: true,
            oauthEnabled: false, oauthCredentialKey: '', oauthClientId: '', oauthScope: '',
          },
        })
      }

      const openEditServer = (server) => {
        clearNotice()
        const config = server.config || {}
        const oauth = config.oauth && typeof config.oauth === 'object' ? config.oauth : null
        setMcpForm({
          mode: 'edit', originalName: server.name, error: null,
          fields: {
            name: server.name,
            transport: server.transport === 'streamable-http' ? 'streamable-http' : 'stdio',
            command: typeof config.command === 'string' ? config.command : '',
            argsText: Array.isArray(config.args) ? config.args.join('\n') : '',
            envText: envToText(config.env),
            cwd: typeof config.cwd === 'string' ? config.cwd : '',
            url: typeof config.url === 'string' ? config.url : '',
            headersText: headersToText(config.headers),
            enabled: config.enabled !== false,
            oauthEnabled: oauth !== null,
            oauthCredentialKey: oauth && typeof oauth.credentialKey === 'string' ? oauth.credentialKey : '',
            oauthClientId: oauth && typeof oauth.clientId === 'string' ? oauth.clientId : '',
            oauthScope: oauth && typeof oauth.scope === 'string' ? oauth.scope : '',
          },
        })
      }

      const submitMcp = async () => {
        if (mcpForm === null || savingMcp) return
        const f = mcpForm.fields
        let envLines, headerLines
        try {
          if (f.transport === 'stdio') {
            envLines = parseKeyLines(f.envText, '=')
          } else {
            headerLines = parseKeyLines(f.headersText, ':')
          }
        } catch (error) {
          const invalid = error.message === String(error.message) ? error.message : ''
          setMcpForm(prev => prev === null ? prev : ({ ...prev, error: f.transport === 'stdio' ? t('mcp.form.invalidEnv', { line: invalid }) : t('mcp.form.invalidHeader', { line: invalid }) }))
          return
        }
        const payload = {
          name: f.name.trim(),
          originalName: mcpForm.mode === 'edit' ? mcpForm.originalName : undefined,
          transport: f.transport,
          enabled: f.enabled,
        }
        if (f.transport === 'stdio') {
          payload.command = f.command
          payload.args = parseArgsLines(f.argsText)
          payload.env = envLines
          if (f.cwd.trim() !== '') payload.cwd = f.cwd.trim()
        } else {
          payload.url = f.url
          payload.headers = headerLines
          payload.oauth = f.oauthEnabled === true
          if (f.oauthEnabled) {
            if (f.oauthCredentialKey.trim() !== '') payload.oauthCredentialKey = f.oauthCredentialKey.trim()
            if (f.oauthClientId.trim() !== '') payload.oauthClientId = f.oauthClientId.trim()
            if (f.oauthScope.trim() !== '') payload.oauthScope = f.oauthScope.trim()
          }
        }
        setSavingMcp(true)
        setMcpForm(prev => prev === null ? prev : ({ ...prev, error: null }))
        try {
          const result = await apiRequest('/mcp/save', payload)
          setMcpForm(null)
          ok(t('mcp.saved', { name: result.name }))
          refresh()
        } catch (error) {
          setMcpForm(prev => prev === null ? prev : ({ ...prev, error: error.message }))
        } finally {
          setSavingMcp(false)
        }
      }

      const toggleServer = async (server) => {
        if (toggling !== '') return
        setToggling(server.name)
        try {
          await apiRequest('/mcp/enable', { name: server.name, enabled: !server.enabled })
          ok(t(server.enabled ? 'mcp.toggledOff' : 'mcp.toggledOn', { name: server.name }))
          refresh()
        } catch (error) { fail(error) } finally { setToggling('') }
      }

      const probeServer = async (server) => {
        setProbes(prev => ({ ...prev, [server.name]: { status: 'running' } }))
        try {
          const result = await apiRequest('/mcp/probe', { name: server.name })
          if (!mounted.current) return
          setProbes(prev => ({ ...prev, [server.name]: { status: 'done', result } }))
        } catch (error) {
          if (!mounted.current) return
          setProbes(prev => ({ ...prev, [server.name]: { status: 'error', message: error.message } }))
        }
      }

      const restartServer = async (server) => {
        if (restarting !== '') return
        setRestarting(server.name)
        try {
          await apiRequest('/mcp/restart', { name: server.name })
          ok(t('mcp.restarted', { name: server.name }))
          refresh()
        } catch (error) { fail(error) } finally { setRestarting('') }
      }

      const setServerAuthorization = (name, attempt) => {
        setSnapshot(prev => prev === null ? prev : ({
          ...prev,
          mcp: {
            ...prev.mcp,
            servers: prev.mcp.servers.map(server => server.name === name ? { ...server, authorization: attempt } : server),
          },
        }))
      }

      const startAuth = async (server) => {
        if (authBusy !== '') return
        setAuthBusy(server.name)
        try {
          const attempt = await apiRequest('/mcp/authorize', { name: server.name })
          setServerAuthorization(server.name, attempt)
          ok(t('auth.started'))
          refresh()
        } catch (error) {
          fail(error)
        } finally {
          setAuthBusy('')
        }
      }

      const cancelAuth = async (server) => {
        if (authBusy !== '' || !server.authorization) return
        setAuthBusy(server.name)
        try {
          await apiRequest('/mcp/authorize/cancel', { name: server.name, attemptId: server.authorization.id })
          setServerAuthorization(server.name, { ...server.authorization, phase: 'cancelled' })
          ok(t('auth.cancelled'))
          refresh()
        } catch (error) {
          fail(error)
        } finally {
          setAuthBusy('')
        }
      }

      const renderAuthBlock = (server) => {
        const attempt = server.authorization
        if (attempt === null || attempt === undefined) {
          const statusState = server.status && server.status.state
          const waiting = statusState === 'waiting-authorization'
          const connected = statusState === 'connected'
          const hint = waiting ? t('auth.waitingHint') : connected ? t('auth.authorizedHint') : t('auth.configuredHint')
          return h('div', { className: 'dsh-msm-auth' },
            h('div', { className: 'dsh-msm-authMain' },
              h(Badge, null, 'OAuth'),
              h('span', { className: 'dsh-msm-authText' }, hint)),
            h('div', { className: 'dsh-msm-authActions' },
              h(Btn, { small: true, tone: 'accent', disabled: authBusy !== '', onClick: () => startAuth(server) },
                waiting ? t('auth.action') : t('auth.reauthorize'))),
          )
        }
        const active = isAuthActive(attempt)
        return h('div', { className: 'dsh-msm-auth' },
          h('div', { className: 'dsh-msm-authMain' },
            h(Badge, null, 'OAuth'),
            h('span', { className: 'dsh-msm-authText' }, authPhaseText(t, attempt)),
            attempt.lastError ? h('span', { className: 'dsh-msm-authError' }, attempt.lastError) : null),
          h('div', { className: 'dsh-msm-authActions' },
            active && attempt.authorizationUrl
              ? h('a', { className: 'dsh-msm-link', href: attempt.authorizationUrl, target: '_blank', rel: 'noopener noreferrer' }, t('auth.open'))
              : null,
            active
              ? h(Btn, { small: true, disabled: authBusy !== '', onClick: () => cancelAuth(server) }, t('auth.cancel'))
              : h(Btn, { small: true, tone: 'accent', disabled: authBusy !== '', onClick: () => startAuth(server) },
                  attempt.phase === 'authorized' ? t('auth.reauthorize') : t('auth.action'))),
        )
      }

      const probeLine = (server) => {
        const probe = probes[server.name]
        if (!probe) return null
        let text
        let tone = 'info'
        if (probe.status === 'running') text = t('mcp.testing')
        else if (probe.status === 'error') { text = t('mcp.probeError', { message: probe.message }); tone = 'error' }
        else {
          const r = probe.result
          if (r.ok) {
            text = t(r.truncated ? 'mcp.probePassedTruncated' : 'mcp.probePassed', { tools: r.toolNames.length, ms: r.durationMs })
            if (r.closeConfirmed === false) text += t('mcp.probeCleanup')
            tone = 'ok'
          } else {
            text = t('mcp.probeFailed', { message: r.message })
            if (r.closeConfirmed === false) text += t('mcp.probeCleanup')
            tone = 'error'
          }
        }
        const toolTitle = probe.status === 'done' && probe.result.ok ? probe.result.toolNames.join(', ') : undefined
        return h('div', { className: 'dsh-msm-probe dsh-msm-probe' + tone, role: 'status', title: toolTitle }, text)
      }

      // -- Skill handlers ---------------------------------------------------
      const loadSkillData = async (name, options = {}) => {
        const requestId = ++skillRequest.current
        setSkillDetail(prev => prev && prev.name === name && prev.data ? prev : { name, loading: true, data: null, error: null })
        try {
          const data = await apiRequest('/skill/get', { name, cwd: cwd === '' ? undefined : cwd })
          if (requestId !== skillRequest.current) return null
          setSkillDetail({ name, loading: false, data, error: null })
          return data
        } catch (error) {
          if (requestId !== skillRequest.current) return null
          setSkillDetail({ name, loading: false, data: null, error: error.message })
          return null
        }
      }

      const toggleSkillDetail = (skill) => {
        if (skillDetail && skillDetail.name === skill.name) {
          skillRequest.current += 1
          setSkillDetail(null)
          setSkillForm(null)
          return
        }
        setSkillForm(null)
        void loadSkillData(skill.name)
      }

      const editSkill = async (skill) => {
        clearNotice()
        setSkillForm(null)
        const data = skillDetail && skillDetail.name === skill.name && skillDetail.data ? skillDetail.data : await loadSkillData(skill.name)
        if (data === null) return
        setSkillForm({
          mode: 'edit', originalName: skill.name, error: null,
          fields: {
            name: skill.name, description: data.description || '', whenToUse: data.whenToUse || '', body: data.body || '',
            modelInvocable: data.modelInvocable !== false, userInvocable: data.userInvocable !== false, scope: 'user',
          },
        })
      }

      const openNewSkill = () => {
        clearNotice()
        setSkillDetail(null)
        setSkillForm({
          mode: 'new', originalName: null, error: null,
          fields: { name: '', description: '', whenToUse: '', body: '', modelInvocable: true, userInvocable: true, scope: cwd === '' ? 'user' : 'project' },
        })
      }

      const submitSkill = async () => {
        if (skillForm === null || savingSkill) return
        const f = skillForm.fields
        const payload = {
          name: f.name.trim(),
          description: f.description,
          whenToUse: f.whenToUse,
          body: f.body,
          modelInvocable: f.modelInvocable,
          userInvocable: f.userInvocable,
          cwd: cwd === '' ? undefined : cwd,
        }
        if (skillForm.mode === 'edit') {
          payload.originalName = skillForm.originalName
        } else {
          payload.scope = f.scope
        }
        setSavingSkill(true)
        setSkillForm(prev => prev === null ? prev : ({ ...prev, error: null }))
        try {
          const result = await apiRequest('/skill/save', payload)
          setSkillForm(null)
          setSkillDetail(null)
          ok(t(result.created ? 'skills.created' : 'skills.saved', { name: result.name }))
          refresh()
        } catch (error) {
          setSkillForm(prev => prev === null ? prev : ({ ...prev, error: error.message }))
        } finally {
          setSavingSkill(false)
        }
      }

      const setSlashVisible = async (skill, visible) => {
        if (slashBusy !== '') return
        setSlashBusy(skill.name)
        try {
          const result = await apiRequest('/skill/slash', { name: skill.name, visible, cwd: cwd === '' ? undefined : cwd })
          setSnapshot(prev => {
            if (prev === null) return prev
            const skills = prev.skills.skills.map(item => item.name === skill.name
              ? { ...item, slashVisible: result.visible, ...(item.editable ? { userInvocable: result.visible } : {}) }
              : item)
            return { ...prev, skills: { ...prev.skills, skills } }
          })
          ok(t(result.visible ? 'skills.slashShown' : 'skills.slashHidden', { name: skill.name }))
          refresh()
        } catch (error) {
          fail(error)
        } finally {
          setSlashBusy('')
        }
      }

      const setSlashMenu = async (enabled) => {
        if (slashMasterBusy) return
        setSlashMasterBusy(true)
        try {
          const result = await apiRequest('/skill/slash-master', { enabled })
          setSnapshot(prev => prev === null ? prev : ({
            ...prev,
            skills: { ...prev.skills, slashMenuEnabled: result.enabled },
          }))
          ok(t(result.enabled ? 'skills.masterShown' : 'skills.masterHidden'))
          refresh()
        } catch (error) {
          fail(error)
        } finally {
          setSlashMasterBusy(false)
        }
      }

      const askDeleteSkill = (skill) => {
        clearNotice()
        setConfirm({
          kind: 'skill', name: skill.name,
          title: t('skills.deleteConfirmTitle'),
          body: t('skills.deleteConfirmBody', { name: skill.name }),
        })
      }

      const runConfirm = async () => {
        if (confirm === null) return
        const target = confirm
        setConfirm(null)
        try {
          if (target.kind === 'mcp') {
            await apiRequest('/mcp/remove', { name: target.name })
            setMcpForm(prev => prev && prev.originalName === target.name ? null : prev)
            ok(t('mcp.removed', { name: target.name }))
          } else {
            await apiRequest('/skill/delete', { name: target.name, cwd: cwd === '' ? undefined : cwd })
            if (skillDetail && skillDetail.name === target.name) setSkillDetail(null)
            if (skillForm && skillForm.originalName === target.name) setSkillForm(null)
            ok(t('skills.deleted', { name: target.name }))
          }
          refresh()
        } catch (error) { fail(error) }
      }

      // -- Render helpers ---------------------------------------------------
      const renderNotice = () => {
        if (notice === null) return null
        return h('div', { className: 'dsh-msm-notice dsh-msm-notice' + notice.kind, role: notice.kind === 'error' ? 'alert' : 'status' },
          h('span', { className: 'dsh-msm-noticeText' }, notice.text),
          h('button', { type: 'button', className: 'dsh-msm-iconButton', 'aria-label': t('common.close'), onClick: clearNotice }, '×'),
        )
      }

      const renderConfirm = () => {
        if (confirm === null) return null
        return h('div', { className: 'dsh-msm-confirm', role: 'alertdialog', 'aria-label': confirm.title },
          h('div', { className: 'dsh-msm-confirmMain' },
            h('strong', null, confirm.title),
            h('span', null, confirm.body)),
          h('div', { className: 'dsh-msm-confirmActions' },
            h(Btn, { onClick: () => setConfirm(null) }, t('common.cancel')),
            h(Btn, { tone: 'danger', onClick: runConfirm }, t('common.delete')),
          ),
        )
      }

      const renderMcp = () => {
        const mcp = snapshot.mcp
        const servers = mcp.servers || []
        return h('section', { className: 'dsh-msm-section', 'aria-label': t('tabs.mcp') },
          h('div', { className: 'dsh-msm-headingRow' },
            h('h3', { className: 'dsh-msm-heading' }, t('mcp.heading'),
              h('span', { className: 'dsh-msm-count' }, t('mcp.count', { count: servers.length }))),
            h('div', { className: 'dsh-msm-actions' },
              h(Btn, { onClick: refresh }, t('common.refresh')),
              h(Btn, { tone: 'accent', onClick: openNewServer, disabled: savingMcp }, t('mcp.add')),
            ),
          ),
          mcp.error ? h('div', { className: 'dsh-msm-alert dsh-msm-alertWarn', role: 'status' }, mcp.error) : null,
          mcpForm ? h(McpServerForm, { t, form: mcpForm, setForm: setMcpForm, saving: savingMcp, onSubmit: submitMcp, onCancel: () => setMcpForm(null) }) : null,
          servers.length === 0 && !mcp.error
            ? h('div', { className: 'dsh-msm-empty' }, t('mcp.empty'))
            : h('ul', { className: 'dsh-msm-list dsh-msm-card' },
                servers.map(server => {
                  const status = statusText(t, server.status)
                  const tone = statusTone(server.status)
                  const probe = probes[server.name]
                  const probeRunning = probe !== undefined && probe.status === 'running'
                  const rowActions = []
                  if (server.configured) {
                    rowActions.push(h(Switch, { key: 'switch', checked: server.enabled, disabled: toggling !== '', label: server.name, onChange: () => toggleServer(server) }))
                    rowActions.push(h(Btn, { key: 'edit', small: true, onClick: () => openEditServer(server), disabled: savingMcp }, t('common.edit')))
                  }
                  rowActions.push(h(Btn, { key: 'probe', small: true, onClick: () => probeServer(server), disabled: probeRunning }, probeRunning ? t('mcp.testing') : t('mcp.test')))
                  rowActions.push(h(Btn, { key: 'restart', small: true, onClick: () => restartServer(server), disabled: restarting !== '' }, restarting === server.name ? t('mcp.restarting') : t('mcp.restart')))
                  if (server.configured) {
                    rowActions.push(h(Btn, { key: 'delete', small: true, tone: 'danger', onClick: () => setConfirm({ kind: 'mcp', name: server.name, title: t('mcp.deleteConfirmTitle'), body: t('mcp.deleteConfirmBody', { name: server.name }) }) }, t('common.delete')))
                  }
                  return h('li', { key: server.name, className: 'dsh-msm-item' },
                    h('div', { className: 'dsh-msm-row' },
                      h('span', { className: 'dsh-msm-dot dsh-msm-dot' + tone, title: status, 'aria-hidden': 'true' }),
                      h('div', { className: 'dsh-msm-main' },
                        h('div', { className: 'dsh-msm-titleRow' },
                          h('span', { className: 'dsh-msm-name' }, server.name),
                          h(Badge, null, server.configured ? (server.transport === 'streamable-http' ? 'streamable-http' : server.transport || 'stdio') : t('mcp.registered')),
                          server.configured && !server.enabled ? h(Badge, { tone: 'idle' }, t('mcp.status.disabled')) : null,
                        ),
                        h('div', { className: 'dsh-msm-desc', title: status }, status),
                        server.target ? h('div', { className: 'dsh-msm-target', title: server.target }, server.target) : null,
                        h('div', { className: 'dsh-msm-badges dsh-msm-badgesEmpty', 'aria-hidden': 'true' }),
                      ),
                      h('div', { className: 'dsh-msm-rowActions' }, rowActions),
                    ),
                    server.configured && server.config && server.config.oauth ? renderAuthBlock(server) : null,
                    probeLine(server),
                  )
                }),
              ),
        )
      }

      const renderSkillDetail = (skill) => {
        const detail = skillDetail
        if (detail === null || detail.name !== skill.name) return null
        if (detail.loading) return h('div', { className: 'dsh-msm-detail dsh-msm-muted', role: 'status' }, t('common.loading'))
        if (detail.error) {
          return h('div', { className: 'dsh-msm-detail' },
            h('div', { className: 'dsh-msm-alert dsh-msm-alertError', role: 'alert' }, t('skills.loadDetailFailed', { message: detail.error })),
            h('div', { className: 'dsh-msm-formActions' }, h(Btn, { small: true, onClick: () => loadSkillData(skill.name) }, t('common.retry'))),
          )
        }
        const data = detail.data
        return h('div', { className: 'dsh-msm-detail' },
          h('div', { className: 'dsh-msm-metaGrid' },
            data.path ? h('div', { className: 'dsh-msm-meta' }, h('span', { className: 'dsh-msm-metaLabel' }, t('skills.detailPath')), h('span', { className: 'dsh-msm-metaValue' }, data.path)) : null,
            h('div', { className: 'dsh-msm-meta' }, h('span', { className: 'dsh-msm-metaLabel' }, t('skills.detailSource')), h('span', { className: 'dsh-msm-metaValue' }, sourceLabel(t, data.source) + ' · ' + data.provider)),
          ),
          data.whenToUse ? h('div', { className: 'dsh-msm-whenToUse' }, h('span', { className: 'dsh-msm-metaLabel' }, t('skills.whenToUse') + ': '), data.whenToUse) : null,
          data.editable === false ? h('div', { className: 'dsh-msm-readonlyNote' }, t('skills.readOnlyNote')) : null,
          h('div', { className: 'dsh-msm-detailHeading' }, t('skills.detailBody')),
          h('pre', { className: 'dsh-msm-pre' }, data.body || t('skills.emptyBody')),
          h('div', { className: 'dsh-msm-formActions' },
            data.editable ? h(Btn, { small: true, tone: 'accent', onClick: () => editSkill(skill) }, t('common.edit')) : null,
            h(Btn, { small: true, onClick: () => { skillRequest.current += 1; setSkillDetail(null); setSkillForm(null) } }, t('common.close')),
          ),
        )
      }

      const renderSkills = () => {
        const state = snapshot.skills
        const all = state.skills || []
        const slashMenuEnabled = state.slashMenuEnabled !== false
        const scopes = state.scopes || []
        const q = skillQuery.trim().toLowerCase()
        const filtered = q === ''
          ? all
          : all.filter(skill => (skill.name + '\n' + skill.description + '\n' + (skill.whenToUse || '')).toLowerCase().includes(q))
        const workspaceScopes = scopes.filter(scope => typeof scope.cwd === 'string' && scope.cwd !== '')
        return h('section', { className: 'dsh-msm-section', 'aria-label': t('tabs.skills') },
          h('div', { className: 'dsh-msm-headingRow' },
            h('h3', { className: 'dsh-msm-heading' }, t('skills.heading'),
              h('span', { className: 'dsh-msm-count' }, t('skills.count', { count: all.length }))),
            h('div', { className: 'dsh-msm-actions' },
              h(Btn, { onClick: refresh }, t('common.refresh')),
              h(Btn, { tone: 'accent', onClick: openNewSkill, disabled: savingSkill }, t('skills.add')),
            ),
          ),
          state.error ? h('div', { className: 'dsh-msm-alert dsh-msm-alertWarn', role: 'status' }, state.error) : null,
          h('div', { className: 'dsh-msm-toolbar' },
            h('label', { className: 'dsh-msm-toolbarField' },
              h('span', { className: 'dsh-msm-fieldLabel' }, t('skills.scope')),
              h('select', { className: 'dsh-msm-select dsh-msm-selectCompact', value: cwd,
                onChange: (event) => { setCwd(event.target.value); setSkillDetail(null); setSkillForm(null); setConfirm(null); setMcpForm(null); clearNotice() } },
                h('option', { value: '' }, t('skills.scopeUser')),
                workspaceScopes.map(scope => h('option', { key: scope.id, value: scope.cwd }, scope.title && scope.title !== scope.cwd ? scope.title + ' — ' + scope.cwd : scope.cwd)),
              ),
            ),
            h('label', { className: 'dsh-msm-toolbarField dsh-msm-toolbarSearch' },
              h('span', { className: 'dsh-msm-fieldLabel' }, t('skills.search')),
              h('input', { className: 'dsh-msm-input dsh-msm-selectCompact', type: 'search', value: skillQuery,
                placeholder: t('skills.search'), onChange: (event) => setSkillQuery(event.target.value) }),
            ),
          ),
          h('div', { className: 'dsh-msm-masterRow' },
            h('div', { className: 'dsh-msm-masterMain' },
              h('span', { className: 'dsh-msm-masterLabel' }, t('skills.masterLabel')),
              h('span', { className: 'dsh-msm-masterState' }, slashMenuEnabled ? t('skills.masterOn') : t('skills.masterOff'))),
            h(Switch, {
              checked: slashMenuEnabled, disabled: slashMasterBusy,
              label: t('skills.masterToggle'),
              onChange: (next) => { void setSlashMenu(next) },
            }),
          ),
          h('div', { className: 'dsh-msm-hint' }, t('skills.masterHint')),
          h('div', { className: 'dsh-msm-hint' }, t('skills.readOnlyTip')),
          h('div', { className: 'dsh-msm-hint' }, t('skills.slashHint')),
          skillForm && skillForm.mode === 'new'
            ? h(SkillForm, { t, form: skillForm, setForm: setSkillForm, saving: savingSkill, onSubmit: submitSkill, onCancel: () => setSkillForm(null), canProject: cwd !== '' })
            : null,
          all.length === 0 && !state.error
            ? h('div', { className: 'dsh-msm-empty' }, t('skills.empty'))
            : filtered.length === 0
              ? h('div', { className: 'dsh-msm-empty' }, t('skills.searchEmpty'))
              : h('ul', { className: 'dsh-msm-list dsh-msm-card' },
                  filtered.map(skill => {
                    const opened = skillDetail !== null && skillDetail.name === skill.name
                    const isEditing = skillForm !== null && skillForm.mode === 'edit' && skillForm.originalName === skill.name
                    const slashShown = slashMenuEnabled && skill.slashVisible !== false
                    const slashDisabled = !slashMenuEnabled || slashBusy !== '' || (skill.userInvocable === false && !skill.editable)
                    const slashTitle = !slashMenuEnabled ? t('skills.masterOff') : slashDisabled ? t('skills.slashDisabledTip') : t('skills.slashHint')
                    return h('li', { key: skill.name, className: 'dsh-msm-item' },
                      h('div', { className: 'dsh-msm-row' },
                        h('div', { className: 'dsh-msm-main' },
                          h('div', { className: 'dsh-msm-titleRow' },
                            h('button', { type: 'button', className: 'dsh-msm-nameButton', 'aria-expanded': opened,
                              onClick: () => toggleSkillDetail(skill) }, skill.name),
                            h(Badge, null, sourceLabel(t, skill.source)),
                            !skill.modelInvocable ? h(Badge, { tone: 'warn' }, t('skills.modelOff')) : null,
                            !skill.userInvocable ? h(Badge, { tone: 'warn', title: t('skills.userOffHint') }, t('skills.userOff')) : null,
                            skill.editable === false ? h(Badge, { tone: 'idle' }, t('common.readOnly')) : null,
                          ),
                          h('div', { className: 'dsh-msm-desc' }, skill.description || t('common.noDescription')),
                        ),
                        h('div', { className: 'dsh-msm-rowActions' },
                          h('span', {
                            className: 'dsh-msm-slashToggle',
                            title: slashTitle,
                          },
                          h(Switch, {
                            checked: slashShown, disabled: slashDisabled,
                            label: t('skills.slashLabel') + ' — ' + skill.name,
                            onChange: (next) => { void setSlashVisible(skill, next) },
                          }),
                          h('span', { className: 'dsh-msm-slashLabel' }, t('skills.slashLabel'))),
                          h(Btn, { small: true, onClick: () => toggleSkillDetail(skill) }, opened ? t('common.close') : t('common.view')),
                          skill.editable ? h(Btn, { small: true, onClick: () => editSkill(skill), disabled: savingSkill }, t('common.edit')) : null,
                          skill.editable ? h(Btn, { small: true, tone: 'danger', disabled: savingSkill, onClick: () => askDeleteSkill(skill) }, t('common.delete')) : null,
                        ),
                      ),
                      opened ? renderSkillDetail(skill) : null,
                      isEditing ? h(SkillForm, { t, form: skillForm, setForm: setSkillForm, saving: savingSkill, onSubmit: submitSkill, onCancel: () => setSkillForm(null), canProject: false }) : null,
                    )
                  }),
                ),
        )
      }

      // -- Root -------------------------------------------------------------
      // The header and tab bar stay outside the scrollable content region:
      // scrolling a long server or skill list can never hide the tab switcher.
      const topChildren = []
      topChildren.push(h('header', { key: 'header', className: 'dsh-msm-pageHeader' },
        h('h1', { className: 'dsh-msm-pageTitle' }, t('title')),
        h('p', { className: 'dsh-msm-lead' }, t('lead'))))
      const scrollChildren = []
      if (snapshot === null && loadError !== null) {
        scrollChildren.push(h('div', { key: 'loadErr', className: 'dsh-msm-alert dsh-msm-alertError', role: 'alert' }, t('common.loadFailed', { message: loadError })))
        scrollChildren.push(h('div', { key: 'loadErrAction' }, h(Btn, { onClick: refresh }, t('common.retry'))))
      } else if (snapshot === null) {
        scrollChildren.push(h('div', { key: 'loading', className: 'dsh-msm-empty', role: 'status' }, t('common.loading')))
      } else {
        topChildren.push(h('div', { key: 'tabs', className: 'dsh-msm-tabs', role: 'tablist' },
          [
            { id: 'mcp', label: t('tabs.mcp') },
            { id: 'skills', label: t('tabs.skills') },
          ].map(item => h('button', {
            key: item.id, type: 'button', role: 'tab', 'aria-selected': tab === item.id ? 'true' : 'false',
            className: 'dsh-msm-tab' + (tab === item.id ? ' dsh-msm-tabActive' : ''),
            onClick: () => { setTab(item.id); clearNotice(); setConfirm(null) },
          }, item.label)),
        ))
        if (loadError !== null) scrollChildren.push(h('div', { key: 'pollErr', className: 'dsh-msm-alert dsh-msm-alertWarn', role: 'status' }, t('common.loadFailed', { message: loadError })))
        scrollChildren.push(h('div', { key: 'notice' }, renderNotice()))
        scrollChildren.push(h('div', { key: 'confirm' }, renderConfirm()))
        scrollChildren.push(h('div', { key: 'body', role: 'tabpanel' }, tab === 'mcp' ? renderMcp() : renderSkills()))
      }
      return h('div', { className: 'dsh-msm-page', 'data-mcp-skill-manager': '' },
        h('style', { key: 'style' }, CSS),
        h('div', { className: 'dsh-msm-pageInner dsh-msm-root' },
          topChildren,
          h('div', { key: 'scroll', className: 'dsh-msm-scroll', ref: scrollRef }, scrollChildren)))
    }

    // -----------------------------------------------------------------------
    // Styles. Only theme tokens are used for colors so both themes stay legible.
    // -----------------------------------------------------------------------
    const CSS = [
      '.dsh-msm-root{display:flex;flex-direction:column;gap:14px;color:var(--dsw-alias-label-primary);font-size:14px;line-height:20px;min-width:0}',
      '.dsh-msm-page{box-sizing:border-box;height:100%;min-height:0;overflow:hidden;padding:0 clamp(24px,4vw,48px);display:flex;justify-content:center;color:var(--dsw-alias-label-primary)}',
      '.dsh-msm-pageInner{width:100%;max-width:960px;padding-top:28px;flex:1 1 auto;min-height:0;box-sizing:border-box}',
      '.dsh-msm-pageInner > .dsh-msm-pageHeader, .dsh-msm-pageInner > .dsh-msm-tabs{flex:none}',
      '.dsh-msm-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:14px;padding:2px 4px 48px 0;box-sizing:border-box;overscroll-behavior:contain;scrollbar-gutter:stable}',
      '.dsh-msm-pageHeader{display:flex;flex-direction:column;gap:6px}',
      '.dsh-msm-pageTitle{margin:0;font-size:20px;font-weight:500;line-height:28px}',
      '.dsh-msm-lead{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px}',
      '.dsh-msm-tabs{display:flex;gap:4px;border-bottom:1px solid var(--dsw-alias-border-l1);overflow-x:auto;overflow-y:hidden}',
      '.dsh-msm-tab{appearance:none;border:0;border-bottom:2px solid transparent;background:none;padding:8px 10px;margin-bottom:-1px;color:var(--dsw-alias-label-secondary);font:inherit;font-weight:500;cursor:pointer;white-space:nowrap}',
      '.dsh-msm-tab:hover{color:var(--dsw-alias-label-primary)}',
      '.dsh-msm-tabActive{color:var(--dsw-alias-label-primary);border-bottom-color:var(--dsw-alias-brand-primary)}',
      '.dsh-msm-tab:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dsh-msm-section{display:flex;flex-direction:column;gap:12px;min-width:0}',
      '.dsh-msm-headingRow{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}',
      '.dsh-msm-heading{margin:0;font-size:14px;font-weight:500;line-height:20px;color:var(--dsw-alias-label-secondary);display:flex;align-items:baseline;gap:8px}',
      '.dsh-msm-count{font-size:12px;font-weight:400;color:var(--dsw-alias-label-secondary)}',
      '.dsh-msm-actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;min-width:0;margin-inline-start:auto}',
      '.dsh-msm-card{border:0.5px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);padding:4px 14px}',
      '.dsh-msm-list{display:flex;flex-direction:column;margin:0;list-style:none;width:100%;box-sizing:border-box}',
      '.dsh-msm-item{padding:0;min-width:0}',
      '.dsh-msm-item + .dsh-msm-item{border-top:0.5px solid var(--dsw-alias-border-l1)}',
      '.dsh-msm-row{display:flex;align-items:flex-start;gap:12px;padding:10px 0;min-width:0}',
      '.dsh-msm-main{display:flex;flex:1;flex-direction:column;gap:3px;min-width:0}',
      '.dsh-msm-titleRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}',
      '.dsh-msm-name{font-size:14px;font-weight:500;line-height:20px;overflow-wrap:anywhere}',
      '.dsh-msm-nameButton{appearance:none;border:0;background:none;padding:0;font:inherit;font-weight:500;color:var(--dsw-alias-label-primary);cursor:pointer;text-align:start;overflow-wrap:anywhere}',
      '.dsh-msm-nameButton:hover{color:var(--dsw-alias-brand-primary)}',
      '.dsh-msm-nameButton:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dsh-msm-desc{color:var(--dsw-alias-label-secondary);font-size:13px;line-height:18px;overflow-wrap:anywhere}',
      '.dsh-msm-target{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}',
      '.dsh-msm-badges{display:flex;gap:6px;flex-wrap:wrap;margin-top:2px}',
      '.dsh-msm-badgesEmpty{display:none}',
      '.dsh-msm-badge{display:inline-flex;align-items:center;border-radius:999px;padding:0 8px;height:18px;font-size:11px;line-height:18px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.dsh-msm-badgewarn{color:var(--dsw-alias-state-warn-primary)}',
      '.dsh-msm-badgeidle{color:var(--dsw-alias-label-secondary)}',
      '.dsh-msm-dot{flex:none;width:8px;height:8px;border-radius:50%;margin-top:6px;background:var(--dsw-alias-state-idle-primary)}',
      '.dsh-msm-dotok{background:var(--dsw-alias-state-success-primary)}',
      '.dsh-msm-dotwarn{background:var(--dsw-alias-state-warn-primary)}',
      '.dsh-msm-doterror{background:var(--dsw-alias-state-error-primary)}',
      '.dsh-msm-dotidle{background:var(--dsw-alias-state-idle-primary)}',
      '.dsh-msm-rowActions{display:flex;flex:none;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:6px;max-width:55%}',
      '.dsh-msm-btn{appearance:none;display:inline-flex;align-items:center;justify-content:center;min-height:28px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:18px;cursor:pointer;white-space:nowrap}',
      '.dsh-msm-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-msm-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dsh-msm-btn:disabled{opacity:.55;cursor:default}',
      '.dsh-msm-btnSmall{min-height:24px;padding:0 8px;font-size:12px}',
      '.dsh-msm-btnAccent{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:500}',
      '.dsh-msm-btnDanger{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '.dsh-msm-switch{appearance:none;box-sizing:border-box;display:inline-flex;align-items:center;width:34px;height:20px;padding:2px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);cursor:pointer;flex:none}',
      '.dsh-msm-switchOn{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);justify-content:flex-end}',
      '.dsh-msm-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dsh-msm-switch:disabled{opacity:.55;cursor:default}',
      '.dsh-msm-switchKnob{display:block;width:14px;height:14px;border-radius:50%;background:var(--dsw-alias-bg-base)}',
      '.dsh-msm-slashToggle{display:inline-flex;align-items:center;gap:6px;margin-inline-end:2px;color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.dsh-msm-slashLabel{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}',
      '.dsh-msm-probe{padding:0 0 10px 20px;font-size:12px;line-height:18px;overflow-wrap:anywhere}',
      '.dsh-msm-probeinfo{color:var(--dsw-alias-label-secondary)}',
      '.dsh-msm-auth{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:0 0 10px 20px;padding:8px 10px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);font-size:12.5px;line-height:18px}',
      '.dsh-msm-authMain{display:flex;flex:1;flex-wrap:wrap;align-items:center;gap:6px 8px;min-width:200px}',
      '.dsh-msm-authText{overflow-wrap:anywhere}',
      '.dsh-msm-authError{color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere}',
      '.dsh-msm-authActions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
      '.dsh-msm-link{color:var(--dsw-alias-brand-primary);text-decoration:underline;font-size:12.5px;white-space:nowrap}',
      '.dsh-msm-link:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dsh-msm-probeok{color:var(--dsw-alias-state-success-primary)}',
      '.dsh-msm-probeerror{color:var(--dsw-alias-state-error-primary)}',
      '.dsh-msm-alert{border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px;padding:8px 10px;font-size:12.5px;line-height:18px;overflow-wrap:anywhere}',
      '.dsh-msm-alertWarn{border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}',
      '.dsh-msm-alertError{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '.dsh-msm-notice{display:flex;align-items:flex-start;gap:8px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px;padding:6px 10px;font-size:12.5px;line-height:18px}',
      '.dsh-msm-noticeok{border-color:var(--dsw-alias-state-success-primary)}',
      '.dsh-msm-noticeerror{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '.dsh-msm-noticeText{flex:1;min-width:0;overflow-wrap:anywhere}',
      '.dsh-msm-iconButton{appearance:none;border:0;background:none;color:inherit;cursor:pointer;font-size:16px;line-height:18px;padding:0 2px}',
      '.dsh-msm-iconButton:focus-visible{outline:2px solid var(--dsw-alias-brand-primary)}',
      '.dsh-msm-confirm{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;border:0.5px solid var(--dsw-alias-state-error-primary);border-radius:10px;padding:10px 12px}',
      '.dsh-msm-confirmMain{display:flex;flex:1;flex-direction:column;gap:2px;min-width:200px;font-size:13px;line-height:18px}',
      '.dsh-msm-confirmActions{display:flex;gap:8px}',
      '.dsh-msm-empty{color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px;padding:10px 0}',
      '.dsh-msm-formCard{border:0.5px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);padding:14px;display:flex;flex-direction:column;gap:8px}',
      '.dsh-msm-formTitle{margin:0;font-size:14px;font-weight:500;line-height:20px}',
      '.dsh-msm-formGrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}',
      '.dsh-msm-field{display:flex;flex-direction:column;gap:4px;min-width:0}',
      '.dsh-msm-fieldWide{grid-column:1/-1}',
      '.dsh-msm-fieldLabel{font-size:12.5px;font-weight:500;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-msm-hint{font-size:11.5px;line-height:16px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}',
      '.dsh-msm-input,.dsh-msm-select,.dsh-msm-textarea{box-sizing:border-box;width:100%;min-width:0;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;padding:6px 8px}',
      '.dsh-msm-input:focus,.dsh-msm-select:focus,.dsh-msm-textarea:focus{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px}',
      '.dsh-msm-input:disabled,.dsh-msm-select:disabled,.dsh-msm-textarea:disabled{opacity:.6}',
      '.dsh-msm-selectCompact{min-width:150px}',
      '.dsh-msm-textarea{resize:vertical;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12.5px}',
      '.dsh-msm-checks{display:flex;flex-direction:column;gap:6px;grid-column:1/-1}',
      '.dsh-msm-check{display:flex;align-items:center;gap:8px;font-size:13px;line-height:20px;cursor:pointer}',
      '.dsh-msm-check input{accent-color:var(--dsw-alias-brand-primary);margin:0}',
      '.dsh-msm-fieldset{border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px;margin:0;padding:8px 10px 10px;display:flex;flex-direction:column;gap:6px;min-width:0}',
      '.dsh-msm-fieldset legend{padding:0 4px}',
      '.dsh-msm-formActions{display:flex;justify-content:flex-end;align-items:center;flex-wrap:wrap;gap:8px;margin-top:6px}',
      '.dsh-msm-toolbar{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}',
      '.dsh-msm-toolbarField{display:flex;flex-direction:column;gap:4px;min-width:160px}',
      '.dsh-msm-masterRow{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:8px 10px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}',
      '.dsh-msm-masterMain{display:flex;flex:1;flex-direction:column;gap:2px;min-width:200px}',
      '.dsh-msm-masterLabel{font-size:13px;font-weight:500;line-height:18px}',
      '.dsh-msm-masterState{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-msm-toolbarSearch{flex:1;min-width:180px}',
      '.dsh-msm-detail{margin:2px 0 12px 20px;padding:10px 12px;border-left:2px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);border-radius:0 8px 8px 0;display:flex;flex-direction:column;gap:8px;min-width:0}',
      '.dsh-msm-muted{color:var(--dsw-alias-label-secondary);font-size:13px}',
      '.dsh-msm-metaGrid{display:flex;flex-direction:column;gap:3px}',
      '.dsh-msm-meta{display:flex;gap:8px;font-size:12px;line-height:18px;min-width:0}',
      '.dsh-msm-metaLabel{flex:none;color:var(--dsw-alias-label-secondary)}',
      '.dsh-msm-metaValue{min-width:0;overflow-wrap:anywhere;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}',
      '.dsh-msm-whenToUse{font-size:12.5px;line-height:18px;overflow-wrap:anywhere}',
      '.dsh-msm-readonlyNote{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-msm-detailHeading{font-size:12.5px;font-weight:500;color:var(--dsw-alias-label-secondary)}',
      '.dsh-msm-pre{white-space:pre-wrap;word-break:break-word;margin:0;max-height:360px;overflow:auto;background:var(--dsw-alias-bg-base);border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px;padding:10px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12.5px;line-height:19px}',
      '@media (max-width:640px){.dsh-msm-formGrid{grid-template-columns:1fr}.dsh-msm-row{flex-wrap:wrap}.dsh-msm-rowActions{max-width:100%;margin-inline-start:20px}.dsh-msm-detail{margin-inline-start:0}.dsh-msm-toolbarField{flex:1 1 100%}}',
    ].join('')

    // -----------------------------------------------------------------------
    // Sidebar panel icon: a currentColor outline wrench at the sidebar's
    // requested edge, using the same 1px non-scaling stroke and round joins
    // as the Plugins and scheduled-task sidebar glyphs. The blue gradient SVG
    // (icon.svg) is the plugin icon only.
    // -----------------------------------------------------------------------
    const WRENCH_PATH = 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z'

    function ManagerPanelIcon(props) {
      const size = typeof props.size === 'number' ? props.size : 16
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        style: { display: 'block' },
      }, h('path', { vectorEffect: 'non-scaling-stroke', d: WRENCH_PATH }))
    }

    // -----------------------------------------------------------------------
    // Client plugin entry
    // -----------------------------------------------------------------------
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }), 'mcp-skill-manager: dictionaries')
        // The page is a global panel selected from the sidebar entry. Both use
        // the same id, so clicking the icon selects this main panel.
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'mcp-skill-manager',
          locale: NS,
        }, McpSkillsManager))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'mcp-skill-manager',
          order: 20,
          label: () => t('title'),
          locale: NS,
        }, ManagerPanelIcon))
      },
    }
  },
})
