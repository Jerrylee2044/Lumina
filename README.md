# Lumina

> 一体化远程连接、终端与 AI 会话 Agent。

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Platform](https://img.shields.io/badge/platform-Linux%20x64-2f6f9f.svg)
![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Version](https://img.shields.io/badge/version-1.15.0-8b7bff.svg)

**Lumina** 是一款基于 Electron + React 的现代远程工作台，原生支持 **VNC**、**RDP（Windows 远程桌面）**、**SSH 交互式终端** 与 **SFTP 文件传输**，并内置具备观察、规划、执行、验证与审计能力的 **远程会话 Agent**。

- 一个窗口管理所有远程会话：连接管理、多标签、分组标签、快速连接与演示桌面。
- 完整的连接体验：X509Plain/TLS、SSH 隧道与跳板机、主机指纹校验、一键初始化远程桌面、远程资源监控、SFTP、剪贴板同步、截图与录屏。
- 面向真实运维的 Agent：三档权限模式、风险分类、计划审批、高风险二次确认、任务回退、变更方案执行与**辅助变更模式**。
- 面向工程师的界面：深/浅主题、命令面板、可调宽 Agent 面板、Markdown 结果渲染、结构化辅助建议与日志右键复制。

![Lumina 工作台](docs/screenshots/home.png)

## 目录

- [功能亮点](#功能亮点)
- [界面预览](#界面预览)
- [安装与运行](#安装与运行)
- [快速上手](#快速上手)
- [连接与协议](#连接与协议)
- [远程会话 Agent](#远程会话-agent)
- [快捷键](#快捷键)
- [数据与安全](#数据与安全)
- [常见问题](#常见问题)
- [已知限制](#已知限制)
- [开发与测试](#开发与测试)
- [项目结构](#项目结构)
- [文档与贡献](#文档与贡献)
- [许可证](#许可证)

## 功能亮点

### 远程连接

- **VNC**：基于 noVNC 1.7，支持 Raw / CopyRect / RRE / Hextile / Zlib / Tight / TightPNG / ZRLE / JPEG 等编码与常用 RFB 扩展；支持 TigerVNC X509Plain（TLS + 用户名密码，CA 证书链校验）。
- **RDP**：Linux 版内置 `guacd + FreeRDP 2`，Windows 版内置 `agent-rdp（IronRDP）`；支持多标签、缩放、鼠标键盘、剪贴板、特殊按键、截图与录制。
- **SSH 终端**：密码 / 私钥 / ssh-agent / keyboard-interactive 认证，支持跳板机、256 色/真彩色、搜索、录制、多会话同步输入与主机指纹校验。
- **SSH 隧道**：支持系统 OpenSSH 密钥/agent 或应用内 `ssh2` 账号密码，无需提前配置公钥。
- **SFTP 文件浏览**：复用 SSH 凭据，支持目录浏览、上传文件/目录、下载文件/目录与传输进度。
- **一键初始化远程桌面**：通过 SSH 自动检测并安装 TigerVNC 与桌面环境、生成随机 VNC 密码、配置 systemd 自启并保存隧道连接。
- **远程资源监控**：只读 SSH 每 2 秒采集 CPU、内存、根分区磁盘与平均负载，带实时流量曲线。

### 会话与界面

- **多标签会话**：后台标签保持连接，支持断线自动重连；标签可独立关闭与确认。
- **画面控制**：适应窗口 / 1:1 / 远程自适应分辨率 / 25%–400% 缩放，0–9 级画质与压缩预设，仅查看模式。
- **剪贴板、截图与录制**：远程→本机自动同步文本、一键发送本机剪贴板；完整分辨率 PNG 截图；WebM（VP9/VP8）与 asciinema `.cast` 录制。
- **主题与效率**：深色/浅色/跟随系统、5 种强调色、`Ctrl+K` 命令面板、快速连接、内置演示桌面、可折叠右侧面板。

### 远程会话 Agent

- **统一会话工具层**：SSH 命令与系统诊断、SFTP、VNC/RDP 截图与键鼠、RDP UI Automation、本地 OCR 文本定位、批量 GUI 命令。
- **安全可控**：三档权限模式（始终询问 / 必要时询问 / 完全自动）、风险分类器、动作哈希确认绑定、权限规则、JSONL 审计与敏感信息脱敏。
- **自动化与计划**：计划模式与人工审批、任务清单、上下文压缩、任务回退、本地 MCP 服务、帧差门控验证、快决策模型。
- **变更方案**：上传 `.docx` / Markdown / TXT 方案后，可生成执行计划并经人工批准执行；也可切换 **辅助变更模式**，由工程师手动操作、Agent 只读观察并逐步校验。
- **辅助变更体验**：SSH 终端事件驱动增量观察、步骤完成总结、方案命令一致性校验（顺序/缺少/修改偏差自动警告）、异常建议锁定保护与进度自动解锁、固定建议面板与全部记录、多轮对话与 Markdown 结果、日志导出与右键复制。

## 界面预览

| 主界面 | 会话界面 |
| --- | --- |
| ![主界面](docs/screenshots/home.png) | ![会话界面](docs/screenshots/session.png) |

| 新建连接 | 远程资源面板 |
| --- | --- |
| ![新建连接](docs/screenshots/connection.png) | ![远程资源](docs/screenshots/resources.png) |

| SSH 终端 | RDP 远程桌面 |
| --- | --- |
| ![SSH 终端](docs/screenshots/ssh-terminal.png) | ![RDP](docs/screenshots/rdp.png) |

| 设置 | 一键初始化远程桌面 |
| --- | --- |
| ![设置](docs/screenshots/settings.png) | ![初始化向导](docs/screenshots/provision.png) |

## 安装与运行

### 环境要求

- Linux x64（主要开发环境为 Linux Mint 22.3 X11）
- Node.js 20+（推荐 Node 24）与 npm

### 源码运行

```bash
git clone https://github.com/Jerrylee2044/Lumina.git
cd Lumina
npm install
npm run build
npm start
```

开发时可启用 Vite 热更新：

```bash
npm run dev
# 另一个终端：
VITE_DEV_SERVER_URL=http://localhost:5173 npm start
```

### 本地打包与安装

```bash
npm run dist:dir          # 生成 release/linux-unpacked
./scripts/install-local.sh
```

安装后：

- 命令行启动：`lumina`（例如 `lumina 192.168.1.20:5900`）
- 应用菜单：搜索 **Lumina**
- 安装位置：`~/.local/opt/lumina`，启动器：`~/.local/bin/lumina`
- 卸载：`./scripts/uninstall-local.sh`（保留用户配置）

### Debian / Ubuntu 安装包

```bash
npm run dist:deb
sudo dpkg -i release/Lumina-1.15.0-amd64.deb
```

### Windows 安装包

Linux 上可交叉构建 Windows x64 NSIS 安装器：

```bash
npm run dist:win          # 生成 release/Lumina-Setup-1.15.0-x64.exe
```

Windows 版内置 agent-rdp（IronRDP）引擎，无需额外安装 FreeRDP 或 guacd。未配置代码签名证书时系统可能提示 SmartScreen。

### AppImage

```bash
npm run dist              # 生成 release/Lumina-1.15.0-x86_64.AppImage
```

## 快速上手

1. **新建连接**：点击左侧「新建连接」，填写主机、端口、协议、账号与密码，按需保存分组、标签与备注。
2. **连接主机**：在连接卡片点击「连接」或双击；也可在首页快速连接栏输入 `192.168.1.20:5901`、`user@example.com`、`example.com:2`、`ssh://user@host:22` 或 `rdp://host:3389`。
3. **演示体验**：点击侧栏「体验演示桌面」，无需服务器即可体验画面、缩放、截图、录制与剪贴板。
4. **打开 Agent**：会话顶部工具栏点击「会话 Agent」，配置模型后输入任务即可开始；也可上传变更方案使用计划审批或辅助变更。

## 连接与协议

### VNC 与 X509Plain

在连接编辑器中填写主机、端口、用户名、密码与 CA 证书路径，安全模式选择 **X509Plain**：

- 主进程通过 VeNCrypt 0.2 协商 X509Plain，携带 SNI 完成 TLS 握手并校验 CA 证书链（与 TigerVNC `-X509CA` 一致：验证 CA 链，不校验主机名）。
- 支持三种证书信任形式：自签叶证书、CA 直接签发、中间证书链到根证书；同时检查证书有效期。
- 会话信息面板显示协商结果（如 `RFB 3.8 · TLS 1.3`、加密套件与证书 CN）。
- 「测试连接」会完成 TLS 握手验证 CA（不提交凭据）。多次失败后 TigerVNC 可能返回 `Too many security failures`，稍候再试即可。

### SSH 隧道与跳板机

连接编辑器「SSH 隧道」支持：

- **密钥 / ssh-agent**：填写私钥路径，或留空使用系统 `ssh` 与 ssh-agent；
- **账号密码**：使用应用内 `ssh2` 直接建立隧道；
- 目标连接将经本地随机端口转发到远端（例如 `10.0.0.5:5901`）；
- SSH 终端可单独配置跳板机（ProxyJump），终端、SFTP 与资源监控会复用跳板机。

### RDP 远程桌面

新建连接选择 **RDP**，填写主机、端口（默认 3389）、Windows 用户名/密码、可选域、安全模式与证书选项：

- Linux 版：内置 Apache Guacamole `guacd` + FreeRDP 2（`vendor/guacd`），通过本地 WebSocket 代理渲染；
- Windows 版：内置 agent-rdp（IronRDP），通过本机 WebSocket 传输 JPEG 画面、键鼠与剪贴板；
- 支持多标签、缩放、剪贴板同步、Ctrl+Alt+Del / Alt+Tab 等特殊按键、截图与录制；
- RDP 不启用 SFTP 与 Linux 资源监控。

### SSH 终端

新建连接选择 **SSH**：

- 认证方式：账号密码、私钥（含口令）、ssh-agent、keyboard-interactive；
- 首次连接确认主机指纹并保存到 `known_hosts.json`，指纹变化时高亮警告；
- 支持全屏程序（vim/top/htop/tmux）、CJK 宽字符、终端搜索、复制粘贴、字号缩放、清屏、滚动缓冲；
- 工具栏可录制 asciinema `.cast`、导出终端文本、开启多会话同步输入；
- 剪贴板快捷键：`Ctrl+C`（有选区复制，无选区发送 SIGINT）、`Ctrl+V`、`Ctrl+Shift+C/V`、`Shift+Insert`、`Ctrl+Insert`，右键菜单提供复制/粘贴/全选/搜索/清屏。

### SFTP 文件浏览

SSH 会话建立后左侧边栏自动切换到 SFTP 视图：

- 支持主目录、上一级、根目录、刷新、路径显示；
- 上传文件、上传目录、下载文件、递归下载目录，底部显示传输进度；
- 复用 SSH 隧道 / 独立监控账号 / SSH 终端凭据；无 SSH 配置时引导补充；
- 当前版本支持上传覆盖，不包含远端删除、重命名、权限修改、在线编辑与断点续传。

### 远程资源监控

右侧「远程资源」面板每 2 秒通过只读 SSH 采集：

| 指标 | 数据来源 | 说明 |
| --- | --- | --- |
| CPU | `/proc/stat` 差值 | 百分比 + 进度条，≥85% 高亮 |
| 内存 | `/proc/meminfo` | 已用/总量与百分比 |
| 根分区磁盘 | `df -Pk /` | 已用/总量与百分比 |
| 平均负载 | `/proc/loadavg` | 1/5/15 分钟负载 |

可复用 SSH 隧道，或在连接编辑器开启「独立 SSH 监控配置」；快速连接与演示桌面不采集资源。

### 一键初始化远程桌面

通过侧栏「初始化远程桌面」或命令面板打开向导：

1. 填写 SSH 主机、端口、账号、密码与可选 sudo 密码；
2. 选择桌面环境（自动 / XFCE / 沿用已有桌面 / Openbox）、分辨率与显示号；
3. 自动完成系统检测、安装 TigerVNC 与桌面、生成随机 8 位 VNC 密码、写入启动脚本、配置 systemd 自启、验证 RFB 握手并保存连接；
4. VNC 仅监听远端 `127.0.0.1`，通过本地 SSH 隧道访问；完成后可直接「立即连接」。

## 远程会话 Agent

会话工作区内置 **会话 Agent**：主进程负责模型编排与工具执行，模型密钥只保存在主进程加密存储中；所有远程动作经过安全策略、确认绑定与审计。

### 快速开始

1. 打开 **设置 → 会话 Agent**，填写任意 OpenAI 兼容服务地址、模型名称与 API Key；
2. 按需调整最大步数、超时、OCR/UI Automation/视觉输入、默认计划模式、上下文压缩与权限规则；
3. 连接 VNC / RDP / SSH 会话，打开 Agent 面板，输入任务并点击 **开始任务**；
4. 查看步骤计划、工具调用、执行日志与最终结果；任务可随时停止、完成后可重试或查看回退记录。

### 权限模式

| 模式 | 行为 |
| --- | --- |
| **始终询问（默认）** | 只读观察自动执行；所有改变远程状态的动作弹出确认窗口，展示精确命令/路径/坐标与风险等级，确认绑定动作内容哈希。 |
| **必要时询问** | 只读观察与低风险界面操作自动执行；命令执行、文件写入/传输、特殊按键与设置剪贴板按需确认。 |
| **完全自动** | 非高危动作自动执行；高危操作仍由风险分类器硬性拦截。 |

所有模式都会经过风险分类器：递归删除、格式化/分区、关机重启、修改系统安全配置、提权、读取凭据、越界路径等高风险操作默认硬拦截。权限规则格式为 `allow|ask|deny 工具名(参数通配符)`，优先级 `deny > ask > allow`，但无法放行高危操作（上传变更方案并批准计划后的高风险命令会转为逐条人工确认）。

### 计划模式、变更方案与辅助变更

- **计划模式**：仅允许只读操作，完成后通过 `exit_plan_mode` 提交计划，人工批准后才执行；拒绝时可填写修改意见让 Agent 调整。
- **上传变更方案**：支持 `.docx` 与文本方案（Markdown/TXT/JSON/YAML）。上传后进入计划确认流程：Agent 先理解方案并提交逐条命令、路径、风险点与验证方式，人工批准后执行；高风险命令逐条确认。
- **辅助变更模式（Assist Mode）**：工程师按方案手动操作，Agent **严格只读观察**并逐步校验：
  - 红灯红线：禁止任何远程命令、文件访问或桌面输入（运行时白名单硬拦截并记录审计）；
  - 事件驱动协同：SSH 终端输出去控制符规范化，出现新增输出且命令结束后才唤醒模型，只注入增量片段，不再周期轮询整段缓冲；
  - 步骤完成输出【步骤总结】与【下一步提示】，未完成给出缺少项，发现错误给出原因与修复建议；
  - 自动比对实际执行命令与方案步骤命令：行顺序不一致（如 `source env.sh` 被移到 `set -euo pipefail`/`$CHG_*` 之后）、缺少或多出/修改命令会立即生成确定的异常警告并锁定建议面板；
  - 异常/警告建议锁定保护阅读，出现完成或进入下一步时自动解锁切换；支持「全部记录」查看历史，多轮对话与 Markdown 结果保留。
- **任务清单**：`todo_write` 维护 `pending / in_progress / done` 状态，面板与导出日志同步展示。

### 工具能力

- **SSH**：Agent 命令/诊断优先在当前可见的交互式终端执行并实时显示，提供 `ssh_exec`、`ssh_system_status`、`ssh_list_processes`、`observe_terminal` 与 `sftp_*` 文件工具。
- **GUI / RDP Harness**：`ui_snapshot`、`locate_text`、`ui_click`、`ui_fill`、`ui_toggle`、`ui_select`、`ui_expand`、`ui_windows`、`ui_focus_window`、`ui_wait`、`gui_inspect`，以及通用 `gui_screenshot / gui_click / gui_move / gui_scroll / gui_type / gui_key / gui_chord / gui_clipboard_get / gui_clipboard_set`。
- **批量 GUI 命令**：`gui_commands` 支持多行逐行执行与 SSE 流式增量解析，任一行失败会跳过后续行并统一验证。
- **任务回退**：SSH 会话首次写入前建立远端快照与备份，任务结束或取消后可预览并恢复文件、删除新增路径、停止后台进程（缓存目录不纳入自动回退）。
- **本地 MCP 服务**：可选开启，在 `127.0.0.1:8766` 提供 `lumina_sessions / lumina_run_task / lumina_task_status / lumina_observe / lumina_stop`，沿用同一套权限与审计。
- **其他**：帧差门控验证、快决策模型、只读并行、上下文压缩、重复动作拦截、无进展保护与长任务进度提醒。
- **日志**：支持导出 `.log`（脱敏，包含任务/步骤/日志/结果）与导出 JSONL 审计日志；执行日志面板支持右键「复制当前」与「全部复制」。

### 审计与脱敏

- 审计日志写入 `<数据目录>/agent-audit.jsonl`（Linux 默认 `~/.config/lumina/agent-audit.jsonl`）。
- 密码、Token、API Key、Bearer 头、私钥块等敏感信息在日志、审计与模型上下文中统一脱敏。
- Agent 不提升权限、不默认安装远程代理；本地上传/下载路径限制在下载、文档、桌面与临时目录内。

## 快捷键

| 快捷键 | 作用 |
| --- | --- |
| `Ctrl + K` | 命令面板 |
| `Ctrl + N` | 新建连接 |
| `Ctrl + ,` | 打开设置 |
| `Ctrl + /` | 快捷键帮助 |
| `Ctrl + W` | 关闭当前标签页 |
| `F11` / `Ctrl + Shift + F` | 全屏 |
| `Ctrl + Shift + S` | 保存当前会话截图 |
| `Ctrl + Shift + V` | 发送本机剪贴板到远程 |
| `Esc` | 关闭弹窗或退出全屏 |

> 焦点位于远程画面内时，普通按键与 Ctrl 组合键优先发送给远程应用；需要全局快捷键时先点击界面空白处、标题栏或标签栏。

## 数据与安全

配置目录：`~/.config/lumina`（首次启动会自动从旧目录 `~/.config/lumina-vnc` 复制迁移已有配置、连接与审计记录）

- `connections.json`：连接、分组、标签、CA 路径与加密凭据
- `settings.json`：主题、默认会话、重连、Agent 配置等
- `history.json`：最近会话历史（最多 250 条）
- `known_hosts.json`：SSH 主机 SHA256 指纹
- `agent-audit.jsonl`：Agent 审计日志（JSONL）

安全设计：

- 优先使用 Electron `safeStorage`（系统密钥环）加密保存密码；不可用时回退为 `b64:` 基础保护并在界面明确提示。
- 导出的配置/备份 JSON 不包含密码或加密凭据；认证弹窗仅在认证成功后保存凭据。
- 渲染进程禁用 Node 集成、启用上下文隔离，仅通过 `contextBridge` 暴露最小 IPC API。
- 本地 VNC/RDP 代理只监听 `127.0.0.1` 随机端口，不暴露局域网；远端 X509Plain/SSH 认证在主进程完成。
- Agent API Key 加密保存为 `agentApiKeyEnc`，不会返回渲染进程；工具执行前经过风险分类器与权限模式判定。

## 常见问题

**连接 X509Plain 提示证书或 CA 读取失败？**  
确认 CA 为可读的 PEM 绝对路径、证书在有效期内且属于服务器证书信任链（自签叶证书、直接签发 CA 或中间证书链均可）。

**提示 `Too many security failures`？**  
TigerVNC 多次安全失败后会临时拒绝连接，等待几分钟再试，不要连续点击测试或重试。

**右侧没有远程资源数据？**  
实时流量始终显示；CPU/内存/磁盘/负载需要该连接配置 SSH 监控（启用 SSH 隧道会自动复用，或开启独立监控配置）。

**一键初始化失败？**  
确认 SSH 账号可登录且具备 root 或可用的 sudo 权限；APT 系完整支持，dnf/yum 为尽力支持，向导会显示具体失败原因。

**想迁移到其他机器？**  
通过「设置 → 数据与安全 → 导出配置」导出连接与设置（不含密码），在新机器导入后重新输入密码。

**执行日志右键菜单？**  
右击任意日志行选择「复制当前」或「全部复制」；右击日志面板空白区域也可「全部复制」。

## 已知限制

- VNC 客户端不提供 VNC 服务端功能；noVNC 不支持音频与文件传输（文件传输请使用 SFTP）。
- 标准 RFB 剪贴板为 Latin-1，部分服务器上中文等非 Latin-1 字符可能无法正确传输；Extended Clipboard 支持时无此问题。
- 录制输出为 WebM（VP9/VP8），不支持无损/MP4；X509Plain 仅支持 TigerVNC X509Plain 子类型。
- 资源监控面向 Linux 远端，仅统计根分区 `/`；RDP 不启用 SFTP 与 Linux 资源监控。
- Windows 版 RDP 使用 ironrdp 引擎，画面为 JPEG 流，不支持动态远程分辨率；Linux 版 RDP 支持远程自适应分辨率。
- SFTP 不支持远端删除、重命名、权限修改、在线编辑与断点续传；上传同名文件会覆盖。
- 一键初始化需要远端 sudo/root 权限；非 systemd 系统重启后需手动运行 `~/.vnc/lumina-start.sh`。
- Agent 辅助变更模式下只读观察依赖本应用内的 SSH 终端输入通道；在其他终端或脚本中执行时仅能依据终端回显文本判断。

## 开发与测试

> 完整开发指南见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)，版本演进与问题记录见 [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md)。  
> 版本号规则（A.B.C）：A = 新增大功能，B = 现有功能增加新特性，C = 现有功能/特性修复 Bug。

```bash
npm run build              # TypeScript 检查 + Vite 生产构建
npm run test:demo          # 演示流程端到端（26 项）
npm run test:full          # 模拟 VNC：认证/输入/多标签/全屏/导入导出（32 项）
npm run test:reconnect     # 断线自动重连、SSH 错误提示（7 项）
npm run test:x509          # 模拟 X509Plain：SNI/CA/认证失败重试/探测（15 项）
npm run test:monitor       # 模拟 SSH：资源监控采集与面板（9 项）
npm run test:rdp           # RDP 连接表单、凭据保存与连接流程（6 项）
npm run test:rdp-agent     # Windows agent-rdp 引擎：画面/输入/剪贴板（8 项）
npm run test:ssh           # SSH 终端、指纹、SFTP、广播输入与跳板机（14 项）
npm run test:agent-core    # Agent 核心单元：安全策略/工具/回退/上下文/辅助校验等（116 项）
npm run test:agent-ssh     # Agent SSH 适配器与可见控制台执行（14 项）
npm run test:agent         # Agent 端到端：面板/确认/多轮/辅助变更/日志右键（21 项）
npm run test:agent-console # Agent SSH 控制台端到端（5 项）
npm test                   # 十二项串行执行（共 273 项）
```

- `npm run test:provision`：一键初始化远程桌面端到端测试（需要可 SSH 登录的目标）
- `npm run test:packaged`：已安装打包版本冒烟测试（需先运行 `scripts/install-local.sh`）
- 端到端测试使用 Playwright 驱动真实 Electron 窗口，需要图形环境（如 `DISPLAY=:0`）；测试产物写入 `test-artifacts/`（已忽略）。
- `scripts/e2e-real.cjs` 与 `scripts/e2e-provision.cjs` 使用环境变量传入真实目标与凭据，不在仓库保存任何敏感信息。

## 项目结构

```text
Lumina/
├── electron/
│   ├── main.cjs               # 主进程：窗口、IPC、单实例、CLI、数据迁移
│   ├── preload.cjs            # contextBridge 安全 API
│   ├── store.cjs              # 配置/连接/历史存储与凭据加密
│   ├── proxy.cjs              # 本地 TCP ↔ WebSocket 代理
│   ├── vencrypt-bridge.cjs    # X509Plain TLS 卸载与认证桥接
│   ├── ssh.cjs / ssh-forward.cjs / ssh-terminal.cjs
│   ├── sftp.cjs / monitor.cjs / provision.cjs
│   ├── rdp.cjs / rdp-agent.cjs / diagnostics.cjs
│   ├── agent/                 # Agent 运行时、工具、策略、辅助变更、审计、MCP
│   └── demo-server.cjs        # 演示桌面与测试用 RFB 服务
├── src/                       # React 界面、组件、状态与样式
├── scripts/                   # 构建资源、模拟服务、安装脚本与测试
├── vendor/                    # 内置 guacd（Linux）与 agent-rdp（Windows）
├── docs/                      # 开发文档、开发日志与截图
├── build/                     # 应用图标
├── release/                   # 打包产物
└── LICENSE / THIRD-PARTY-NOTICES.md
```

## 文档与贡献

- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)：架构、模块地图、Agent 约定、测试体系、打包发布与调试指南。
- [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md)：版本里程碑、问题根因、实现方案与验证记录。
- 欢迎提交 Issue 或 Pull Request；反馈问题时请附发行版、Electron/Node 版本、连接类型与复现步骤，不要在 Issue 或日志中泄露真实主机、账号、密码、CA 私钥等敏感信息。

## 许可证

本项目基于 [MIT License](LICENSE) 开源。

第三方组件及许可证详见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)：Electron / React / ssh2 / ws / pngjs / Vite / electron-builder（MIT）、noVNC（MPL-2.0）、lucide-react（ISC）、Inter / JetBrains Mono（OFL-1.1）、TypeScript / Playwright（Apache-2.0）等。
