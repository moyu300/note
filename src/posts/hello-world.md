---
title: Hello World
date: 2026-05-01
description:
---

## 为什么写博客

写博客是一个很好的习惯。它可以帮你：

- **整理思路**：把零散的想法写下来，变成系统化的知识
- **分享知识**：帮助那些遇到相同问题的人
- **记录成长**：回顾自己的学习轨迹

> 写作是最好的思考方式 —— 当你把想法写下来时，你才真正理解它。

## 技术选型

这个博客使用以下技术栈：

1. **Vue 3** — 渐进式前端框架
2. **Vite** — 下一代前端构建工具
3. **Markdown** — 轻量级标记语言

### 一段示例代码

```typescript
// 文章加载工具
export function getAllPosts(): PostMeta[] {
  return Object.entries(rawPosts)
    .map(([filepath, raw]) => {
      const { data } = matter(raw)
      return {
        slug: slugify(filepath),
        title: data.title,
        date: data.date,
        description: data.description,
      }
    })
    .sort((a, b) => (b.date > a.date ? 1 : -1))
}
```

## 表格示例

| 功能 | 状态 | 优先级 |
| --- | --- | --- |
| 文章列表 | 已完成 | P0 |
| Markdown 渲染 | 已完成 | P0 |
| 代码高亮 | 已完成 | P1 |
| RSS 订阅 | 待开发 | P2 |

---

欢迎关注我的博客，我会持续更新。
OK啊
