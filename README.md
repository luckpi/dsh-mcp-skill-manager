# MCP 与技能管理器

给 DeepSeek Harness 的**主页侧边栏**增加一个 **「MCP 与技能」** 面板入口（和 Plugins、定时任务并列），打开独立主页面，把 MCP 服务器和本地技能的日常管理放在一起；同时给模型提供 `mcp_manage` 与 `skill_manage` 两个工具，和页面共用同一套 Host 操作。

## 功能

### MCP 服务器

- 列出 `mcp-manager` 里配置的服务器和由插件注册的服务器，显示实时连接状态、工具数、stdio 命令或 HTTP 地址。
- **添加 / 编辑**：支持 `stdio`（命令、参数、环境变量、工作目录）和 `streamable-http`（URL、请求头）；允许重命名服务器。
- **启用 / 停用**、**删除**、**重启**、**测试连接**（独立 probe，不影响正在运行的实例）。
- **OAuth 授权**：为 streamable-http 服务器启用 OAuth（如 `wch-documentation`）。编辑服务器时勾选“启用 OAuth 授权”，保存后点击“开始授权”，再打开“授权页面”在浏览器完成登录（支持动态客户端注册，也可填预注册 Client ID 与 Scope）。可查看授权阶段（启动中 / 等待浏览器 / 交换令牌 / 保存授权 / 授权完成 / 失败）、取消授权；授权完成后连接会自动恢复。OAuth 与 `Authorization` 请求头互斥，凭据由 DSH credentials 提供者保存。
- 修改通过 `configEditor` 写入当前配置档案的 `mcp-manager` 配置并立即生效；无需手动编辑 `cordis.patch.yml`。
- 环境变量 / 请求头每行一条：`KEY=VALUE` 或 `Name: value`，支持 `${credential:REF}` 模板。

### 技能

- 按作用范围（用户与共享 / 各已登记工作区）列出并搜索技能，显示来源、提供者、调用策略、文件路径。
- 查看技能 Markdown 正文；新建、编辑、删除可写技能。
- 可写位置：`~/.dsh/skills`、`~/.agents/skills` 以及工作区的 `.dsh/skills`、`.agents/skills`（项目根按技能提供者规则取最近的 `.git` 目录，通常就是所选工作区）。
- 新建时可选保存到**用户技能目录**（`<DSH_HOME>/skills/<name>/SKILL.md`）或**当前工作区的项目技能目录**（`<cwd>/.dsh/skills/<name>/SKILL.md`）。
- 编辑表单覆盖 `name`、`description`、`whenToUse`、`disable-model-invocation`（“允许模型自动加载”的取反）、`user-invocable` 和正文。
- 内置、插件提供、上游下载、自定义目录以及符号链接到可写目录之外的技能**只读**。
- 技能目录按智能体作用域读取：有活动智能体时用它作为查看作用域，没有时临时租用默认预设的 standing scope，因此 `dsh-doc`、`mrs-*` 等由预设/文件系统提供者注册的技能也能列出和管理。
- 写入后技能提供者会刷新目录；通常不重启即可看到（文件监听有极短延迟）。

### 模型工具

| 工具 | 动作 |
| --- | --- |
| `mcp_manage` | `list`、`save`、`remove`、`enable`、`disable`、`restart`、`probe`、`authorize`、`cancel_authorization`、`sign_out` |
| `skill_manage` | `list`、`get`、`save`、`delete` |

`mcp_manage` 的 `save` 也接受 `oauth`、`oauthCredentialKey`、`oauthClientId`、`oauthScope`；`authorize` 返回需要在浏览器打开的 `authorizationUrl`。

工具与页面调用同一套 `core.js` 操作和校验，返回简明的文本报告。

## 安装与打开

仓库地址：<https://github.com/luckpi/dsh-mcp-skill-manager>

```powershell
git clone https://github.com/luckpi/dsh-mcp-skill-manager.git
```

在 DSH 的插件页用 **Add plugin** 选择克隆后的目录（或以 `install_bundle` 安装该本地目录）。如果下载的是 Release 里的 zip，解压后请选择其中包含 `package.json` 的目录。

安装后在主页**左侧边栏的面板入口**中点击新增的 **MCP 与技能** 图标即可打开主页面。首次打开即读取当前状态；页面每 3 秒静默刷新运行状态（包括 MCP 授权阶段），也可以用「刷新」立即更新。

## 依赖与兼容

- 运行中的 DeepSeek Harness：`0.3.0-rc.5`（`engines.dsh: ^0.3.0-rc.5`）。
- MCP 部分使用现有服务：`mcpManager`、`configEditor`、`webServer`，以及 `@deepseek-ai/dsh-mcp-manager` 配置条目。
- 技能部分使用现有服务：`skills`（文件系统提供者）、`workspaceRegistry`、`agents`（可选，用于活动智能体作用域）、`agentPresets`（无活动智能体时租用默认预设作用域）。
- 不需要额外 npm 依赖，没有构建步骤，Host 与 Client 都是普通 ESM / 懒加载 CJS 工厂。

## 权限与数据

- HTTP API 前缀是 `/api/mcp-skill-manager`，和浏览器页面同源并用现有登录态认证；只允许 `owner` 主体访问。其它 Peer（如 LiveShare 查看者）只读不到也改不了。
- MCP 修改只作用于 `mcp-manager` 的 `servers` 映射；由其它插件或 `@deepseek-ai/dsh-mcp-manager/server` 行注册的服务器只读显示。
- 技能删除会移除整个技能目录（`<name>/SKILL.md` 所在目录）或单个 `<name>.md` 文件，不可恢复。
- 写技能使用临时文件 + 重命名；编辑已有技能会重写其 frontmatter 为本管理器管理的字段（自定义 `metadata` 等字段不会保留），新建文件统一为 `<name>/SKILL.md` 目录形式。
- 仅管理默认的 `DSH_HOME` / `~/.agents` / 工作区技能根；`customSkillDirs` 里的技能只显示、不编辑。

## 限制

- 页面表单未暴露 MCP 条目的高级选项（`startupTimeoutMs`、`reconnect`、`toolLoading`、`oauth.requestTimeoutMs` 等）；直接编辑已有服务器时这些字段会被保留，但新建时只能使用基础字段与 OAuth 基础字段。
- OAuth 仅支持 streamable-http；需要服务器支持 MCP OAuth（动态客户端注册或预注册 Client ID）。纯 Bearer token 仍可通过请求头 + `${credential:REF}` 模板配置。
- 技能视图使用一个活动智能体或默认预设的作用域；同一时刻有多个不同预设的智能体时，视图可能来自其中第一个。自定义 `customSkillDirs` 只显示、不编辑。
- 当前不可自定义技能搜索结果排序或分页；技能数量很多时会一次全部列出。
- 页面文案提供简体中文和英文；其它语言回退英文。
- MCP probe 超时 20 秒、最多读取 50 个工具名；超时可在后续版本做成设置。

## 目录结构

```text
index.js        Host 插件：owner API 路由 + 两个模型工具
core.js         共享操作与校验（MCP 配置读写、probe、技能文件 CRUD）
client.js       侧边栏「MCP 与技能」主面板（React.createElement，无构建）
cordis.patch.yml  Bundle 插入一行 Host + Client 插件
locale/         插件管理器显示的标题与描述
icon.svg        插件图标：用户提供的蓝色渐变扳手 SVG；侧边栏使用单独的 currentColor 轮廓扳手图标
```
