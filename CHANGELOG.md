# Changelog

## 1.4.0

- Support DeepSeek Harness `0.4.0-rc.1`: update `engines.dsh` from `^0.3.0-rc.5` to `^0.4.0-rc.1`.
- Migrate workspace-scope discovery to the 0.4 workspace environment API: read the default environment's main directory via `workspaceRegistry.environments.mainDirectory(workspace.defaultEnvironmentId)` instead of the removed `Workspace.path`, keeping the old path only as a compatibility fallback.

## 1.3.2

- Remove the stray tiny vertical scrollbar beside the tab bar. `overflow-x:auto` on the tab strip also made the browser compute `overflow-y:auto`; adding `overflow-y:hidden` hides that scrollbar.

## 1.3.1

- Fix the OAuth panel wrongly saying a server still needs authorization after it is already connected. When no attempt is active, the panel now uses the server status: connected → "OAuth 已授权…", waiting-authorization → authorization prompt, other states → neutral configured hint with a Re-authorize action.

## 1.3.0

- Remove the `mcp_manage` and `skill_manage` model-tool registrations from the Host plugin. This is now a UI-only manager: it adds no tool definitions to the model request and costs zero model-context tokens. All management operations stay available from the sidebar page.
- The Host no longer injects `tools`; the unsupported tool schema/description code was removed.

## 1.2.0

- Add a one-click master switch at the top of the skills page: "聊天框 / 技能候选总开关". Turning it off empties the chat composer's `/` skill suggestion list without changing any per-skill switch; turning it back on restores the previous per-skill selection. Model loading is unaffected.
- `skill_manage` gains `slash_menu` with `enabled` (true/false) for the same master switch. `slash_list` reports zero suggestions while the master switch is off.

## 1.1.2

- Fix the read-only skill `/` hide list becoming inactive after a DSH restart: install the filter through an optional `ctx.inject(['sessionSkillCatalog'], ...)` scope so it attaches when the service activates instead of only when it is already live during `apply()`.
- Clarify the user-invocation state: the old "不供用户调用" badge is now "已关闭 / 调用" with a tooltip explaining `user-invocable: false`. The skill hint explains that editable skills persist the switch to SKILL.md while read-only skills use the hide list.

## 1.1.1

- Add privacy-sanitized screenshots of the MCP and skills manager to the README (`docs/screenshots/`). Demo server names, commands, paths and URLs replace real local data; no session or chat content is shown.

## 1.1.0

- Add a per-skill "Chat /" switch controlling whether the skill appears in the chat composer's `/` candidate list. Editable skills save `user-invocable` to SKILL.md; read-only/runtime skills use a per-profile hide list (`<DSH_HOME>/mcp-skill-manager.json`), which only filters the `/` suggestions and does not change model loading or skill content.
- `skill_manage` gains `slash` (set visibility with `visible`) and `slash_list` (inspect the current chat `/` menu names).
- Skill saves, deletes and visibility changes now invalidate the client `/` skill catalog cache immediately.

## 1.0.1

- Fix the MCP / skills tab bar disappearing after scrolling a long list. The page heading and tab bar now stay fixed; only the content area scrolls, and switching tabs resets the content scroll position to the top.

## 1.0.0

- Initial release: sidebar "MCP & skills" main panel and the `mcp_manage` / `skill_manage` tools.
- MCP servers: list, add, edit, enable/disable, remove, restart, probe; live connection status and tool counts; OAuth authorization UI including start, re-authorize, cancel and the browser authorization link.
- Skills: scoped list/search, read, create, edit and delete writable user/project skills; read-only and symlink-escape protection; preset/filesystem-scope skill listing.
