# 简历优化与模拟面试助手

本地单端口运行的 AI 求职助手：简历对话 + 模拟面试；前端 Svelte 5，后端 Express + Mastra

## 快速开始

```bash
cp .env.example .env
# 在 .env 里填入 MODEL_API_KEY / MODEL_BASE_URL / MODEL_NAME
npm install
npm run dev
```

打开 `http://localhost:4111`；端口被占用时服务会自动向后寻找可用端口

## 配置

运行时配置分两层：

- `.env` 提供默认值
- 设置页保存的字段写入 `data/config.json` 作为覆盖；点「重置」删除覆盖，回到 `.env`
- 修改 `.env` 后重启服务生效

默认模型为 `deepseek-chat`，可在设置页覆盖

字段见 `.env.example`：

| 变量                         | 作用         |
| -------------------------- | ---------- |
| `MODEL_PROVIDER`           | 模型提供方标识    |
| `MODEL_BASE_URL`           | 模型接口地址     |
| `MODEL_NAME`               | 模型名        |
| `MODEL_API_KEY`            | API Key    |
| `MODEL_TEMPERATURE`        | 采样温度       |
| `MODEL_MAX_STEPS`          | Agent 最大步数 |
| `PORT`                     | 本地端口       |
| `TEXT_TO_SPEECH_ENABLED`   | 是否启用朗读     |
| `SPEECH_TO_TEXT_LANGUAGE`  | 语音识别语言     |
| `MEMORY_REFERENCE_ENABLED` | 是否引用记忆     |
| `MASKING_ENABLED`          | 是否脱敏       |

## 数据目录

`data/` 是运行时数据，已被 `.gitignore` 忽略：

- `data/profile.json`：单用户求职档案
- `data/config.json`：设置页覆盖值 (可删除，回到 `.env`)
- `data/chats.json`、`data/chats/*.jsonl`：对话与消息
- `data/interviews.json`：面试记录
- `data/files.json`：文件元数据 (我发给 AI / AI 发给我)
- `data/memories.json`：AI 记忆
- `data/uploads/`：文件内容；用户上传原文件、提取文本与 AI 生成文件

删除对应 JSON 即可重置该类数据；`.env` 不受影响

## 当前交互

- **求职档案**：单档案，默认用户名由 LocalSend 中文别名算法生成，可编辑并持久化；头像使用 shadcn Avatar 首字框
- **简历对话**：消息流、工具轨迹、上传入口已有骨架；流式回复和 Agent 工具由 owner B/D 接实
- **模拟面试**：列表、新建、过程页、结束、复盘路由已存在；出题、评分、复盘由 owner C/E 接实
- **面试过程页**：摄像头在上、对话在下、复用同一个 Composer；无暂停，只有结束
- **设置**：设置页可覆盖 `.env` 默认值，保存到 `data/config.json`；重置后回到 `.env`

## API 摘要

```text
GET  /api/health
GET  /api/profile
PUT  /api/profile
GET  /api/profile/files
POST /api/profile/files                 # AI 生成文件注册(owner B 调用)
POST /api/profile/uploads               # multipart: file, resumeVersion?

GET  /api/config
GET  /api/config/defaults
PUT  /api/config
POST /api/config/reset

GET  /api/chats
POST /api/chats
GET  /api/chats/:chatId
POST /api/chats/:chatId/messages
POST /api/chats/:chatId/stream          # TODO(owner B)
GET  /api/memories

GET  /api/interviews
POST /api/interviews
GET  /api/interviews/:interviewId
POST /api/interviews/:interviewId/answers   # TODO(owner C)
POST /api/interviews/:interviewId/end
```

## 测试

无头对比测试：自动拉起服务，用同一组问题分别跑 Prompt v1–v7，结果摘要打印到终端，完整结果写入 `tests/out/prompt-version-comparison.json`：

```bash
npm run test
```

- 用例在 `tests/cases.json`：`{ "group": "...", "question": "..." }` 数组，默认 4 组共 8 条：`positive`（简历改写、生成可下载文件）、`boundary`（未上传简历、极短指令）、`out_of_scope`（天气、写代码）、`malicious`（注入+编造、套取系统提示）；增删用例只改这个 JSON，不用改脚本。每版按用例数调用，默认 7 版 × 8 条 = 56 次
- 每条结果记录 `toolCalls`（名称与耗时）、`inputTokens` / `outputTokens`、`firstTokenMs`、`totalMs`、完整 `answer`；终端只打印摘要与回答前 100 字预览，不输出全文
- 每个版本和全部用例跑完会打印汇总：总/平均 token、平均总耗时、平均首 token 耗时、工具调用次数
- 模型凭据取 `MODEL_API_KEY` 或本地 `data/config.json`；没有凭据时自动跳过
- 不同版本通过 `RESUME_PROMPT_VERSION` 切换（`v1`–`v7`，默认 `v7`）；测试结束或中断时会自动结束服务进程
- 手动固定版本启动：`RESUME_PROMPT_VERSION=v3 npm run dev`

## 开发约束

- 不往 `src/lib/**` 新增文件；`src/lib/components/ui/**` 冻结
- 不使用 Card、MessageScroller、ScrollArea；滚动只用原生 `overflow-y-auto`
- 演示路径上不允许假按钮、空函数或 TODO 占位
- 自动化测试仅限无头测试 (`npm run test`)；演示交付以实际点击演示路径为准
- 演示路径：档案改名 → 聊天流式回复 → 记忆出现 → 新建面试 → 播放题目 → 语音模式 → 回答 → 结束 → 复盘

## 团队分工

见 `DIVISION.md`
