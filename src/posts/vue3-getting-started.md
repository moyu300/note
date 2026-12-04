---
title: Vue 3 入门指南
date: 2026-05-03
description: 从响应式数据、模板语法到组件通信与组合式 API，梳理 Vue 3 的核心用法。
---

## 为什么是 Vue 3

Vue 3 用组合式 API（Composition API）重写了响应式系统，配合 `<script setup>` 和 TypeScript，类型推导更准确，代码组织也更灵活。新项目建议直接使用 Vue 3。

## 创建项目

```bash
npm create vite@latest my-app -- --template vue-ts
cd my-app
npm install
npm run dev
```

## 单文件组件

一个 `.vue` 文件通常由三部分组成：

```vue
<script setup lang="ts">
import { ref } from 'vue'

const count = ref(0)
</script>

<template>
  <button @click="count++">点了 {{ count }} 次</button>
</template>

<style scoped>
button {
  color: #c4623c;
}
</style>
```

- `<script setup>`：编译时语法糖，顶层变量和函数可以直接在模板中使用
- `<template>`：声明式模板，支持插值和指令
- `<style scoped>`：局部样式，只作用于当前组件

## 响应式数据

| API | 适用场景 |
| --- | --- |
| `ref()` | 基本类型和任意值，通过 `.value` 读写 |
| `reactive()` | 对象和数组，直接访问属性 |

```typescript
import { ref, reactive } from 'vue'

const count = ref(0)
count.value++

const user = reactive({ name: '张三', age: 18 })
user.age++
```

注意：在模板里使用 `ref` 不需要写 `.value`，Vue 会自动解包。

## 模板语法

```vue
<template>
  <p>{{ message }}</p>

  <img :src="avatar" :alt="name" />

  <p v-if="count > 0">count 是正数</p>
  <p v-else>count 不大于 0</p>

  <ul>
    <li v-for="item in list" :key="item.id">{{ item.name }}</li>
  </ul>

  <button @click="increment">增加</button>
  <input v-model="message" />
</template>
```

常用指令：

- `v-bind`（缩写 `:`）绑定属性
- `v-on`（缩写 `@`）绑定事件
- `v-if` / `v-else` 条件渲染
- `v-for` 列表渲染，记得给 `:key` 一个稳定且唯一的值
- `v-model` 双向绑定表单

## 计算属性与侦听器

```typescript
import { ref, computed, watch } from 'vue'

const firstName = ref('三')
const lastName = ref('张')

const fullName = computed(() => `${lastName.value}${firstName.value}`)

watch(fullName, (newVal, oldVal) => {
  console.log(`姓名从 ${oldVal} 变为 ${newVal}`)
})
```

- `computed`：有缓存，依赖不变就不会重新计算
- `watch`：依赖变化时执行副作用，适合发请求、写日志等场景

## 组件通信

父组件传数据用 `props`，子组件通知父组件用 `emit`：

```vue
<!-- ChildButton.vue -->
<script setup lang="ts">
defineProps<{ label: string }>()

const emit = defineEmits<{
  (e: 'confirm'): void
}>()
</script>

<template>
  <button @click="emit('confirm')">{{ label }}</button>
</template>
```

```vue
<!-- Parent.vue -->
<script setup lang="ts">
import ChildButton from './ChildButton.vue'

function handleConfirm() {
  console.log('子组件点击了确认')
}
</script>

<template>
  <ChildButton label="提交" @confirm="handleConfirm" />
</template>
```

## 生命周期

常用的生命周期钩子在组合式 API 里都是函数：

```typescript
import { onMounted, onUnmounted } from 'vue'

onMounted(() => {
  console.log('组件已挂载')
})

onUnmounted(() => {
  console.log('组件即将卸载')
})
```

`onMounted` 适合初始化数据、启动定时器；`onUnmounted` 里记得清理定时器、事件监听等资源。

## 组合式函数

把可复用的逻辑抽成普通函数，是组合式 API 最有价值的地方：

```typescript
// useCounter.ts
import { ref } from 'vue'

export function useCounter(initial = 0) {
  const count = ref(initial)

  function increment() {
    count.value++
  }

  return { count, increment }
}
```

在组件里直接使用：

```vue
<script setup lang="ts">
import { useCounter } from './useCounter'

const { count, increment } = useCounter(10)
</script>

<template>
  <button @click="increment">{{ count }}</button>
</template>
```

逻辑和 UI 解耦后，测试和复用都会更容易。

## 下一步学什么

- **Vue Router**：管理多页面路由，本项目就在使用
- **Pinia**：Vue 官方推荐的状态管理方案
- **Vite**：开发与构建工具，本项目基于它运行

## 小结

Vue 3 的核心是**数据驱动视图**：用 `ref` / `reactive` 定义状态，模板声明式地绑定状态，状态变化时 DOM 自动更新。再配合组合式 API 把逻辑拆成可复用的函数，项目会更好维护。
