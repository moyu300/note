---
title: AI Agent 入门：从工具调用到自主循环
date: 2026-12-04
description: 理解 Agent 的模型、工具、循环与记忆，并用一个最小示例跑通工具调用。
---

## Agent 是什么

AI Agent（智能体）可以理解为**会使用工具的大模型**。普通的聊天模型只能根据已有上下文生成文字，而 Agent 多了一个关键能力：它可以在运行过程中决定「调用哪个工具、传什么参数」，拿到结果后继续推理，直到完成任务。

和常见概念的区别：

| | 聊天机器人 | 工作流（Workflow） | Agent |
| --- | --- | --- | --- |
| 下一步由谁决定 | 用户 | 代码预先编排 | 模型 |
| 可预测性 | 高 | 高 | 较低 |
| 适合的任务 | 问答、生成 | 固定流程 | 开放式、多步骤任务 |

Anthropic 对 Agent 的定义很克制：**模型在循环中自主使用工具**。按这个标准，很多被叫作 Agent 的产品其实只是工作流——这并不丢人，固定流程用工作流往往更稳、更便宜。

## 四个组成部分

一个 Agent 通常包含四块：

- **模型（Model）**：负责推理、规划、决定下一步做什么
- **工具（Tools）**：真正执行动作的能力，比如搜索、读文件、调用 API
- **记忆（Memory）**：对话历史、任务状态、外部知识
- **循环（Loop）**：把「模型思考 → 执行动作 → 回传结果」串起来的编排逻辑

其中工具是最关键的边界。模型本身不能执行任何操作，它只能输出一个结构化的「工具调用请求」，由你的代码去执行。

## 核心循环

大多数 Agent 都遵循同一个模式，也就是常说的 ReAct（Reason + Act）：

1. **观察**：读取任务和已有的工具结果
2. **思考**：判断信息是否足够，下一步该做什么
3. **行动**：调用一个或多个工具
4. **回传**：把工具结果交还给模型，进入下一轮

循环在模型不再请求工具时结束。工程上还需要一个硬性的最大轮数，防止模型陷入反复调用。

## 工具调用是怎么发生的

以一次天气查询为例：

1. 你在请求里附带工具定义：工具名、用途说明、参数 JSON Schema
2. 模型判断需要查天气，返回一个 `tool_use` 块，里面包含工具名和参数
3. 你的代码解析参数、执行真实函数
4. 把执行结果包装成 `tool_result`，连同工具调用 ID 一起发回给模型
5. 模型根据结果生成最终回答，或者继续调用下一个工具

注意第 4 步：**工具结果必须带上对应的 `tool_use_id`**，否则模型无法把结果和请求对应起来。

## 最小实现

下面用 TypeScript 和 Anthropic SDK 写一个最小 Agent。示例使用 Claude Opus 5.5，其他模型厂商的 tool use 接口形状大同小异，概念可以直接迁移。

```typescript
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic()

// 1. 定义工具：名称、用途、参数 schema
const tools: Anthropic.Tool[] = [
  {
    name: 'get_weather',
    description: '查询指定城市当前的天气情况',
    input_schema: {
      type: 'object',
      properties: {
        city: {
          type: 'string',
          description: '城市名称，例如 "上海"',
        },
      },
      required: ['city'],
    },
  },
]

// 2. 工具的真实实现（示例返回固定数据）
async function runTool(name: string, input: unknown): Promise<string> {
  if (name === 'get_weather') {
    const { city } = input as { city: string }
    return `${city}：晴，26°C`
  }
  throw new Error(`未知工具：${name}`)
}

const messages: Anthropic.MessageParam[] = [
  { role: 'user', content: '上海和北京今天天气怎么样？' },
]

// 3. 循环：模型请求工具 → 执行工具 → 回传结果 → 直到模型给出最终回答
for (let step = 0; step < 8; step++) {
  const response = await client.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    system: '你是一个会使用工具的助手。需要实时信息时先调用工具。',
    tools,
    messages,
  })

  // 完整的 assistant 内容（包括 thinking 和 tool_use 块）都要追加回历史
  messages.push({ role: 'assistant', content: response.content })

  if (response.stop_reason !== 'tool_use') {
    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('\n')
    console.log(text)
    break
  }

  // 模型可能在同一轮调用多个工具，结果要放在同一条 user 消息里
  const results: Anthropic.ToolResultBlockParam[] = []

  for (const block of response.content) {
    if (block.type !== 'tool_use') continue

    try {
      const output = await runTool(block.name, block.input)
      results.push({
        type: 'tool_result',
        tool_use_id: block.id,
        content: output,
      })
    } catch (error) {
      results.push({
        type: 'tool_result',
        tool_use_id: block.id,
        content: error instanceof Error ? error.message : String(error),
        is_error: true,
      })
    }
  }

  messages.push({ role: 'user', content: results })
}
```

这段代码里有几个容易被忽略的点：

- `stop_reason === 'tool_use'` 时要继续循环，其他值（如 `end_turn`、`max_tokens`）通常意味着本轮结束
- 工具执行失败时，用 `is_error: true` 把错误信息回传，让模型自己决定重试还是换方案，比直接抛异常中断更健壮
- 同一个 assistant 回合可能有多个 `tool_use`，所有结果必须放在同一条 user 消息里，不能拆成多条
- 最大轮数 `8` 是硬性保险，生产环境还可以叠加超时、预算和人工确认

## 工具怎么设计

工具设计得好不好，直接决定 Agent 的可靠性：

1. **名称和描述要具体**。`search_orders` 比 `do_stuff` 好得多，描述里写清楚适用场景和返回内容。
2. **参数尽量少而明确**。必填参数放 `required`，能用枚举就不要让模型自由发挥。
3. **只暴露必要的权限**。查天气的工具不需要文件系统权限。
4. **返回结构化、可读的结果**。模型看到的是文本，过长的返回要做截断或摘要。
5. **执行前做参数校验**。不要假设模型生成的参数一定合法。

## 记忆与上下文

Agent 的「记忆」通常分三层：

- **短期记忆**：当前对话和工具结果，直接放在 messages 里
- **任务状态**：待办事项、已完成的步骤，可以放在系统提示或外部文件里
- **长期记忆**：跨会话的知识，通常存在数据库或向量库中，按需检索

上下文窗口不是无限的。长任务里要主动压缩历史、清理过期的工具结果，或者把中间产物写到外部存储，只把摘要带进下一轮。

## MCP：把工具标准化

每个 Agent 都自己定义一遍工具很麻烦。**MCP（Model Context Protocol）** 的思路是把「模型连接外部工具和数据源」标准化：工具提供方实现一个 MCP server，Agent 这边通过统一协议发现和调用工具，不需要为每个服务写适配。

如果你的 Agent 需要连接数据库、GitHub、文件系统等常见服务，优先看看有没有现成的 MCP server，通常比从零写工具更省事。

## 多 Agent 协作

当单个 Agent 的工具太多、上下文太杂时，可以拆成多个：

- **编排者 + 子 Agent**：主 Agent 负责任务分解，把子任务交给专门的 Agent
- **交接（Handoff）**：当前 Agent 判断该由另一个角色处理，把控制权交出去
- **并行 Worker**：多个 Agent 同时处理独立子任务，最后汇总

但多 Agent 会放大成本和不确定性。能用提示词、工具分层或工作流解决时，先别急着上多 Agent。

## 安全与权限

Agent 能执行真实操作，所以安全边界比聊天应用更严格：

- **最小权限**：只给完成任务所必需的工具和范围
- **危险操作要确认**：删除、支付、发邮件这类动作应要求人工批准
- **把工具结果当不可信输入**：外部网页、文件、API 返回的内容里可能藏着提示词注入
- **沙箱隔离**：执行代码、读写文件尽量在受限环境中进行
- **审计日志**：记录每一次工具调用、参数和结果，方便追查问题

## 评估与调试

Agent 的行为是概率性的，不能靠「试一次感觉还行」来判断。至少要记录：

- 任务成功率
- 工具选择是否正确、参数是否合法
- 平均轮数和 token 消耗
- 失败案例的完整调用链

把关键任务做成固定的评测集，每次改提示词或换模型都跑一遍，比凭感觉调参可靠得多。

## 几个常见坑

1. **没有终止条件**。模型可能反复调用同一个工具，必须有最大轮数和超时。
2. **工具描述太模糊**。模型选错工具，往往不是模型的问题，而是描述写得不够清楚。
3. **把工具结果直接当指令**。工具返回的网页内容、文件内容可能包含恶意指令，要用明确的边界把它们和系统指令隔开。
4. **吞掉工具错误**。把错误原样回传给模型，比静默返回空值更有利于恢复。
5. **上下文无限膨胀**。长任务要压缩历史、裁剪工具输出，否则成本和延迟都会失控。
6. **没有评测**。没有指标的 Agent 优化只是在碰运气。

## 小结

Agent 的核心其实不复杂：**模型在循环中选择并调用工具，直到任务完成**。难点不在循环本身，而在工具设计、上下文管理、安全边界和评估。先用最小的循环跑通一个真实任务，再逐步加上记忆、权限和评测，比一开始就搭一个庞大的多 Agent 系统更靠谱。
