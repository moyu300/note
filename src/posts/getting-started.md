---
title: Vue 3 快速上手
date: 2026-05-03
description: 从零开始学习 Vue 3 的核心概念：响应式数据、组合式 API、组件化开发。
---

## 组合式 API

Vue 3 的 `<script setup>` 语法让组件代码更简洁：

```vue
<script setup lang="ts">
import { ref, computed } from 'vue'

const count = ref(0)
const doubled = computed(() => count.value * 2)

function increment() {
  count.value++
}
</script>

<template>
  <button @click="increment">
    Count: {{ count }}, Doubled: {{ doubled }}
  </button>
</template>
```

## 响应式基础

Vue 3 提供两种核心响应式 API：

- `ref()` — 适用于基本类型和对象
- `reactive()` — 适用于对象类型

### ref 示例

```typescript
import { ref } from 'vue'

const message = ref('Hello')
message.value = 'Hello Vue 3'
```

### reactive 示例

```typescript
import { reactive } from 'vue'

const state = reactive({
  name: 'Vue',
  version: 3,
})
```

## 计算属性和侦听器

```typescript
import { computed, watch } from 'vue'

const fullName = computed(() => `${firstName.value} ${lastName.value}`)

watch(count, (newVal, oldVal) => {
  console.log(`count 从 ${oldVal} 变为 ${newVal}`)
})
```

## 小结

Vue 3 的组合式 API 让逻辑复用变得更容易，TypeScript 支持也更完善。建议新项目直接使用 Vue 3。
