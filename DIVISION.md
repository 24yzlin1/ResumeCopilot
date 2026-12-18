# 简历优化与模拟面试助手｜交互优先 TODO 清单 (A–F)

> `[x]` 已完成，`[ ]` 待做；演示路径上的空按钮优先于任何测试 / 文档
> 当前配置规则：`.env` 提供默认值，设置页保存的字段写入 `data/config.json` 作为覆盖，重置后回到 `.env`

## 0. 已完成基线

- [x] 单档案后端 `GET/PUT /api/profile`，数据在 `data/profile.json`
- [x] 默认用户名由后端 LocalSend 中文别名算法生成并持久化
- [x] shadcn `Avatar.Root + Avatar.Fallback` 头像框，已接入聊天 / 档案 / 面试
- [x] 页面壳 `Page.*`、`Panel.*`、共享 `Composer`
- [x] 面试过程页骨架：摄像头在上、对话在下、只有结束、无暂停
- [x] 设置页可读写配置；`.env` 为默认，`data/config.json` 为覆盖
- [x] 删除记忆页、Card、MessageScroller、旧多档案 CRUD
- [x] `.env.example`、`README.md` 第一版、`DIVISION.md`
- [x] 全仓库禁止 Card / MessageScroller / ScrollArea；`src/lib/**` 不手写文件，`ui/**` 只允许 shadcn 安装

## 1. 硬规则

- [ ] 演示路径上不允许假按钮、空函数、TODO 占位
- [ ] 页面保持 `max-w-*` + `mx-auto`，滚动只用原生 `overflow-y-auto`
- [ ] 界面中文；代码注释英文；后端异常英文，经 `errors.ts` 映射成中文
- [ ] 不用 Badge 堆状态；状态用按钮变体、图标或纯文本
- [ ] 面试全程无暂停 / 恢复
- [ ] 一个文件只有一个 owner，其他人只调用、不 fork

## 2. 面试过程页头部 (新增)

位置：`InterviewDetail.svelte` 的 `Page.Header`，在「结束面试」左侧

- [ ] 「播放题目」图标按钮：朗读当前题，再次点击停止
- [ ] 「语音模式」图标按钮：切换 STT，关闭时恢复键盘输入
- [ ] 激活态 `variant="default"`(primary 视觉)，关闭态 `variant="secondary"`
- [ ] 尺寸 `icon-sm`，无可见文字，只保留 `aria-label` / `title`
- [ ] 播放状态与真实 TTS 一致，语音状态与真实 STT 一致
- [ ] 切页 / 结束面试时停止朗读与识别

Owner：E (按钮与状态)、D (Composer 语音模式绑定)、C (当前题目文本)

## 3. 共享文件 owner

| 文件                                                                                                        | Owner | 规则                              |
| ----------------------------------------------------------------------------------------------------------- | ----- | --------------------------------- |
| `src/routes.ts`、`src/App.svelte`、`src/layout/**`                                                          | A     | 其他人不改                        |
| `src/common/components/page/**`、`panel/**`                                                                 | A     | 只引用                            |
| `src/common/components/Composer.svelte`                                                                     | D     | E 复用，不另写                    |
| `src/common/components/FileCard.svelte`                                                                     | D     | 统一文件卡片，其他人只引用        |
| `src/common/api/endpoints.ts`、`rest-client.ts`                                                             | A     | 新路径找 A                        |
| `shared/profile.ts`、`shared/config.ts`、`shared/alias-generator.ts`、`shared/response.ts`、`shared/sse.ts` | A     | 合同文件                          |
| `shared/chat.ts`、`shared/memory.ts`                                                                        | B     | D 只消费                          |
| `shared/interview.ts`                                                                                       | C     | E 只消费                          |
| `server/routes/index.ts`、`server/mastra/index.ts`                                                          | A     | B/C 提交模块，A 注册              |
| `server/sse.ts`                                                                                             | B     | C 只调用                          |
| `src/common/errors.ts`                                                                                      | D     | 新错误码找 D                      |
| `src/common/stores/profile.svelte.ts`                                                                       | A     | 所有人只读 `profileStore.profile` |
| `src/lib/components/ui/**`                                                                                  | 冻结  | 只允许 shadcn 安装，不手写、不改  |

## 4. A — 全局 / 配置 / 单档案

- [x] 单档案后端与 LocalSend 默认用户名
- [x] 设置页：`.env` 默认 + `config.json` 覆盖 + 重置
- [x] 设置页：Panel 标题外置、识别语言用 Select、默认模型 `deepseek-chat`
- [x] 删除旧多档案 `profiles.json`、`/api/profiles` CRUD、客户端 helpers
- [x] `.env.example`、README 第一版
- [x] 档案页加载失败整页 Empty + 刷新，不弹 toast、无重试态
- [x] 档案页 Page.Header「编辑」+ Sheet (用户名 / 目标岗位 / 简历版本 / 自定义信息)
- [x] 档案页整体加载骨架 (顶部个人信息 + 文件列表)；自定义信息展示在个人信息右侧并写入 prompt / `read_profile` 供 AI 读取
- [x] 上传文件：multipart、脱敏元数据、`data/uploads/`
- [x] 文件列表：并入 `ProfileInfo.svelte`，展示「我发给 AI」和「AI 发给我」，复用统一 `FileCard` (按时间分组折叠，默认展示最近分组与最新 4 个)
- [x] 文件下载接口 `GET /api/profile/files/:fileId/download` (聊天文件卡片使用)
- [x] AI 生成文件注册接口，B 调用
- [x] 注册 B 的 memory/chat-stream 路由与 agent
- [x] 注册 C 的 interview workflow
- [ ] 确认 `.env` 修改、设置覆盖、重置三者行为符合预期
- [ ] README 最终版 (README 仍把 stream /answers/ 面试流程标为 TODO，需同步)

**负责文件**
`src/App.svelte`、`src/routes.ts`、`src/layout/**`、`src/common/components/page/**`、`panel/**`、`src/common/stores/profile.svelte.ts`、`src/common/api/profiles.ts`、`config.ts`、`src/pages/profile/**`、`src/pages/settings/**`、`shared/profile.ts`、`shared/config.ts`、`shared/alias-generator.ts`、`shared/response.ts`、`shared/sse.ts`、`server/profile-store.ts`、`server/profile-file-store.ts`、`server/document-parser.ts`、`server/pii-masker.ts`、`server/routes/profiles.ts`、`server/routes/uploads.ts`、`server/routes/files.ts`、`config.ts`、`server/config-store.ts`、`server/index.ts`、`server/routes/index.ts`、`server/mastra/index.ts`、`.env.example`、`README.md`

## 5. B — 简历 Agent + 记忆

- [x] Mastra resume agent + 工具：`read_profile`、`list_files`、`read_file`、`read_resume`、`jd_diff`、`propose_bullet`、`update_resume`、`save_memory`
- [x] Agent 历史文件能力：`list_files` 列出历史上传 / AI 生成文件，`read_file` 按 fileId 读取任意历史文件内容
- [x] `thread = chatId`、`resource = profileId` (文件版：`data/chats/<chatId>.jsonl` + `data/memories.json`)
- [x] `POST /api/chats/:chatId/stream`：`text-delta` / `tool-call` / `tool-result` / `memory-write` / `done` / `error`
- [x] 客户端 `streamChatReply` 完整实现
- [x] 记忆存储 + `GET /api/memories`
- [x] 记忆列表组件 `ProfileMemoryList.svelte` (加载状态为卡片形状骨架屏)
- [x] 将 `ProfileMemoryList` 挂载到档案页 `Profile.svelte` 的记忆 Tab
- [x] `save_memory` 与记忆页读写同一份存储
- [x] Agent 生成文件时注册到 A 的 asset store (`update_resume`)，并通过消息 `files` 字段直接发送给用户
- [x] 对话附件：`fileIds` 透传、用户消息文件落库与文件卡片展示、附件文本注入本轮 instructions (含旧客户端 / 竞态兜底)
- [x] 移除 `POST /api/chats/:chatId/adopt` 与客户端 `adoptChatReply`
- [x] Prompt v1/v2/v3/v4/v5 (v4 支持附件直接回答与 AI 发送文件，v5 支持通过 `list_files` + `read_file` 读取历史文件)
- [x] 附加：`GET /api/chats/:chatId/trace` (含用户输入 / AI 输出 /token)、`GET /api/chats/:chatId/stats` 及客户端 helpers

**负责文件**
`server/mastra/agents/**`、`tools/**`、`prompts/**`、`server/routes/chats.ts`、`chat-stream.ts`、`server/sse.ts`、`server/memory-store.ts`、`server/routes/memories.ts`、`shared/chat.ts`、`shared/memory.ts`、`src/common/api/chat-stream.ts`、`chats.ts`、`types.ts`、`memories.ts`、`src/common/stores/profileMemory.svelte.ts`、`src/pages/profile/ProfileMemoryList.svelte`

## 6. C — 面试引擎后端

- [x] `GET/POST /api/interviews`、`GET /api/interviews/:id`、`end` 完整实现
- [x] 单档案 id 写入 InterviewRecord
- [x] 创建时生成第一题
- [x] `POST /answers`：接收回答、四维评分、下一题
- [x] `POST /end`：summary、薄弱点、问答记录
- [x] 评分结构化输出与 Zod schema
- [ ] 面试记忆写回 (`memory-store.saveMemory` 已备，interviews 路由尚未调用)
- [x] 无 paused 状态、无 pause/resume 接口

**负责文件**
`server/routes/interviews.ts`、`server/interview-store.ts`、`shared/interview.ts`、`server/mastra/workflows/**`、`src/common/api/interviews.ts`

## 7. D — 对话主区前端

- [x] 共享 Composer 迁移到 `src/common/components/Composer.svelte`
- [x] 聊天流式回复接入 `streamChatReply`
- [x] 停止、重试
- [x] 移除「采纳为简历修改」按钮与 `/adopt`，改为 AI 直接发送文件卡片
- [x] 上传四态 (上传中 / 解析中 / 已解析 / 失败)；上传与解析中统一用文件图标旋转，文件名始终显示
- [x] 统一文件卡片 `FileCard.svelte`：muted 样式、按文件类型切换图标、下载 / 移除操作
- [x] 对话附件展示：用户发送的文件随消息持久化并显示为文件卡片
- [x] Trace 页真实轮次：用户输入 / AI 输出 / 工具调用折叠展开，token 与耗时 mono 字体，加载状态为骨架屏
- [x] Stats 页真实统计与加载骨架屏
- [x] Composer 增加 `voiceMode` 绑定，供面试页语音模式使用
- [x] 错误码中文映射

**负责文件**
`src/pages/chat/**`、`src/common/components/Composer.svelte`、`src/common/components/FileCard.svelte`、`src/common/stores/conversations.svelte.ts`、`src/common/errors.ts`、`src/common/api/chats.ts`

## 8. E — 面试主区前端 + 媒体

- [x] 过程页结构：摄像头在上、对话在下、共享 Composer、只有结束
- [x] 用户头像使用 shadcn 首字框
- [ ] 面试列表加载真实记录 (`listInterviews` 已备，`Interview.svelte` 仍为空态 TODO)
- [ ] 新建 Sheet 调 `POST /api/interviews` 并跳转 (`createInterview` 已备，`create()` 仍为 TODO)
- [ ] 过程页加载 record、绑定标题、结束动作 (`getInterview` / `submitAnswer` / `endInterview` 已备，`InterviewDetail.svelte` 仍为 TODO)
- [ ] 播放题目图标按钮 + primary/secondary 状态
- [ ] 语音模式图标按钮 + primary/secondary 状态
- [ ] 摄像头预览与切页停 tracks (`InterviewCamera.svelte` 已接入，`src/common/media/camera.ts` 仍为 TODO)
- [ ] STT 文字注入 Composer (Composer 已支持 `voiceMode` / `sttText`，`speech-to-text.ts` 仍为 TODO)
- [ ] TTS 朗读当前题 (`text-to-speech.ts` 仍为 TODO)
- [ ] 复盘：题号头像 Item、四维评分、雷达图
- [ ] 复盘雷达图：无网格、无轴线、无文字、无边框

**负责文件**
`src/pages/interview/**`、`src/common/media/**`

## 9. F — 三人拆分：交互测试 / 报告 / 视频

F 可按实际情况写自动化测试用例；F1/F2/F3 分别负责测试、报告、视频与交付；报告章节也拆给三人，F2 统稿排版

### F1 — 交互测试与问题清单

- [ ] 按演示路径逐个按钮点击：档案改名 → 聊天 → 记忆 → 新建面试 → 播放题目 → 语音模式 → 回答 → 结束 → 复盘
- [ ] 记录每个空按钮、报错、多余文案，开给对应 owner
- [ ] 检查面试 Header 两个图标按钮状态与真实行为一致
- [ ] 写报告「测试与交互验证」章节
- [ ] 截图必须完整窗口；不可用局部截图
- [ ] 按实际情况产出 `tests/harness.mjs`、`results.json`

### F2 — 报告正文与 Word 排版

- [ ] 负责报告「技术方案 / 实现 / 接口 / 分工」章节
- [ ] 收集 A–E 每人 300 字 + 截图 + 数据
- [ ] 截图必须截完整窗口 (含顶栏、侧栏、主区)，不能只截局部
- [ ] 每张图下方用 Word「引用 → 插入题注」生成图号，例如「图 1 面试过程页」
- [ ] 每个表格也用题注生成表号，例如「表 1 接口清单」
- [ ] 正文必须引用图号 / 表号，编号连续
- [ ] 图片和表格宽度不超过版心，保持比例，大小合理
- [ ] 标题使用 Word 内置「标题 1 / 标题 2 / 标题 3」样式，不手动加粗冒充
- [ ] 字体统一：正文宋体小四、1.5 倍行距；标题黑体；英文 / 数字 Times New Roman；代码 Consolas；同级标题字号一致
- [ ] 更新目录和题注域，确认无错号

### F3 — 视频 / PPT / 交付

- [ ] 视频必须有封面：项目名、演示人、日期
- [ ] 时长和流程合理，建议 3–5 分钟：档案 → 聊天 → 面试 → 复盘
- [ ] 视频全程中文字幕，关键操作有字幕说明
- [ ] 录屏包含完整窗口，不裁掉侧栏 / 顶栏
- [ ] 导出 MP4，字幕可开关或硬字幕
- [ ] PPT 与视频、报告内容一致
- [ ] 写报告「演示与交付」章节
- [ ] 打包检查：无真实 Key、无演示数据残留、`.env.example` 齐全
- [ ] 不写自动化测试用例

## 10. 优先级

- [x] P0：A 设置页与配置覆盖、旧多档案清理
- [x] P0：A 档案改名 / 加载错误态
- [x] P0：B 聊天流式回复
- [x] P0：C 出题 / 回答 / 评分 / 结束
- [ ] P0：E 过程页 + 播放题目 + 语音模式 + 结束
- [x] P1：A 上传 (multipart / 脱敏 / 落库)
- [x] P1：A 文件列表 (已并入 `ProfileInfo.svelte`，复用 `FileCard`)
- [x] P1：B 记忆写入 / 展示 (已挂载到 `Profile.svelte`，加载状态骨架屏)
- [x] P1：D 上传四态、Trace、Stats、文件卡片与 AI 直接发送文件
- [ ] P1：E 复盘雷达图与题号列表
- [ ] P2：F 报告、视频、PPT、打包

## 11. 唯一演示路径

```text
档案改名 → 聊天流式回复 → 记忆出现
→ 新建面试 → 播放题目 → 打开语音模式 → 回答
→ 结束面试 → 复盘评分与题目列表
```

这条路径上任何一步是空的，优先修那一步；测试、覆盖率、跑分全部靠后
