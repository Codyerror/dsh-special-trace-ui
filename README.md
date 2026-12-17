<p align="center">
  <img src="icon.svg" width="76" alt="DSH Special Trace UI icon">
</p>

<h1 align="center">DSH Special Trace UI</h1>

<p align="center">
  把 DeepSeek Harness 的「轨迹」视图改成可读性更高的<strong>对话气泡流</strong>。<br>
  Trajectory records become chat bubbles — with expanded thinking, folded tool calls, live timers, and a fluid full-width layout.
</p>

<p align="center">
  <a href="https://github.com/Codyerror/dsh-special-trace-ui"><img alt="DSH" src="https://img.shields.io/badge/DSH-0.2.2--rc.2-4d6bfe"></a>
  <img alt="Platform" src="https://img.shields.io/badge/platform-web-3ba55d">
  <img alt="Type" src="https://img.shields.io/badge/type-client%20plugin-6b4cf6">
</p>

![轨迹对话流 — 深色主题](docs/screenshots/dark-zh.png)

## 特性

- **对话气泡流**：`system` / `user` / `assistant` 记录渲染为对应角色气泡，保留序号、时间、生命周期状态与耗时徽标。
- **思考默认展开**：推理内容直接可读，仍可点击折叠。
- **工具调用默认折叠**：助手消息里的 `🔧 工具调用 (n)` 以折叠区呈现，点击后显示工具名与参数摘要。
- **上下文 / 工具折叠区**：`上下文 (n)` 与 `工具 (n)` 默认收起，展开后复用完整的 Markdown、代码高亮、JSON Tree、工具输出与附件渲染。
- **动态计时**：运行中的气泡每 500 ms 更新耗时，完成后冻结；支持 `12.3s`、`1m 02s` 格式。
- **自适应全宽气泡**：气泡铺满会话区，左右共留 100 px；打开侧边栏或缩窄窗口时自动收窄。
- **完整的轨迹体验**：保留搜索、历史分页加载、跨视图 `openView('trajectory', callId)` 定位与气泡内工具折叠展开。
- **自动跟随底部**：处于底部时跟随新记录；向上滚动后暂停跟随，并显示「回到最新」。
- **主题令牌**：全部颜色通过 `--dsw-alias-*` / `--shiki-*` 令牌解析，支持深色与亮色主题。

## 更多预览

| 亮色主题 | 窄窗口 / 侧边栏展开 |
| --- | --- |
| <img src="docs/screenshots/light-en.png" alt="亮色主题下的轨迹对话流"> | <img src="docs/screenshots/narrow-zh.png" alt="较窄宽度下自动收窄的气泡"> |

## 安装

插件是一个 DeepSeek Harness bundle，包含 Host 空壳与 Web Client 产物。

### 本地安装（推荐）

```powershell
git clone https://github.com/Codyerror/dsh-special-trace-ui.git
```

在 DSH Web UI 中打开 **Plugins → Add plugin**，选择克隆下来的目录；或在支持 bundle 安装的入口直接安装该本地目录。

### 从 GitHub 安装

在插件安装入口使用包规格：

```text
github:Codyerror/dsh-special-trace-ui
```

安装完成后刷新页面。插件默认启用；如果顶部看不到「轨迹」标签，请先在设置中开启开发者工具（Developer tools）。

> 停用该 bundle 会卸载替换视图，并恢复 DSH 原生的轨迹账本。

## 使用

1. 打开任意会话并发送一条消息。
2. 选择「轨迹」标签。
3. 气泡默认滚动到最新记录；展开「思考」查看推理，展开「工具调用」「上下文」「工具」查看折叠记录。
4. 使用顶部搜索框筛选记录；向上滚动后可通过「回到最新」跳回底部。
5. 从其他视图定位工具调用时，会进入本视图并自动展开对应气泡的工具折叠区。

## 开发

```powershell
npm install
npm run build       # esbuild -> client.js
npm run typecheck   # tsc --noEmit
npm run smoke       # 加载 client.js 并渲染代表性轨迹快照
```

构建由 [build.mjs](build.mjs) 完成，产物为宿主 ModuleLoader 格式：

```js
window.__ModuleLoader__.load({
  id: '@local/trajectory-chat',
  factory: (require) => { /* ... */ return module.exports; },
})
```

仅平台模块（`react`、`react/jsx-runtime`、`@tanstack/react-virtual` 等）作为 external，其余依赖全部内联，因此插件不依赖宿主私有源码包。

### 目录

```text
.
├─ src/
│  ├─ index.ts                 # Client 插件入口：视图注册、locale、样式、原生日志去重
│  ├─ TrajectoryChatView.tsx   # 视图根：历史分页、搜索、折叠状态、inspect 定位
│  ├─ styles.ts                # 插件自有样式（tc-/tcc-/tcm-/tcj- 前缀）
│  ├─ ui/
│  │  ├─ bubbles.ts            # TrajectoryTurnModel[] -> ChatBubbleModel[]
│  │  ├─ ChatStream.tsx        # 虚拟滚动消息流与自动跟随
│  │  ├─ ChatBubble.tsx        # 气泡头/体/脚、计时器
│  │  ├─ FoldGroup.tsx         # 上下文/工具折叠区
│  │  ├─ CellContent.tsx       # 记录内容渲染（思考、工具、系统提示词、diff）
│  │  └─ ...
│  ├─ md/                      # 自包含 Markdown / 代码高亮 / JSON Tree 原语
│  └─ dsh/                     # 从宿主轨迹模块适配的 layout/record/contract 子集
├─ scripts/smoke.mjs           # 产物冒烟测试
├─ docs/                       # 详情页文档与 README 截图
├─ client.js                   # 构建产物（已提交，便于直接安装）
├─ index.js                    # Host 端空 apply
├─ cordis.patch.yml            # bundle patch
└─ package.json
```

### 实现要点

- 视图保持 `conversation.view` 的 id 为 `trajectory`，因此 `openView('trajectory', callId)`、持久化视图偏好与开发者工具显隐逻辑继续成立。
- 宿主通过 list slot 的 `priority` 实现同 id shadowing；本插件以 `priority: -1` 提供替换视图。
- 当前 DSH 版本的标签列表读取原始注册表，因此插件激活期间会把内置 `trajectory` 注册在标签列表中的 id 暂时置空，避免出现两个「轨迹」标签；插件卸载时恢复原值。
- 轨迹快照仍由宿主的 `trajectory` target 与 `useTrajectory` hook 提供；本插件只替换展示层。

## 兼容性

- 面向 DeepSeek Harness Web Client `0.2.2-rc.2` 的 Slot / Conversation 契约。
- 若后续 DSH 调整 `trajectory` 数据契约或 slot 注册行为，需要同步更新 `src/dsh/` 下复制的契约与 `src/index.ts` 的注册逻辑。

## 说明

- 轨迹数据结构与排版契约参考 DeepSeek Harness 的 `ui-trajectory` 模块并做了自包含适配；图标与界面样式为本项目原创。
- 仓库未附带许可证文件；如需对外分发，请先与仓库所有者确认许可方式。
