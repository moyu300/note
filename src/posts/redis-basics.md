---
title: Redis 入门：数据类型与缓存实践
date: 2026-12-04
description: 从五大数据类型到缓存读写，再到穿透、击穿、雪崩的应对思路。
---

## Redis 是什么

Redis 是一个基于内存的键值数据库，读写通常在微秒到毫秒级，常被用作缓存、会话存储、计数器、排行榜和简单的消息队列。

它有几个关键特点：

- **数据在内存里**：这是快的根本原因，但也意味着内存比磁盘贵
- **支持丰富的数据类型**：不只是字符串，还有 Hash、List、Set、ZSet 等
- **命令执行是单线程的**：单个命令天然具备原子性，不用担心并发写坏一个 key
- **可以持久化**：RDB 快照或 AOF 日志，但缓存场景通常不需要把它当主库

## 快速启动

用 Docker 起一个本地实例最简单：

```bash
docker run -d --name redis -p 6379:6379 redis:7-alpine
docker exec -it redis redis-cli
```

进入 `redis-cli` 后就可以直接敲命令了。生产环境记得设置密码、限制网络访问，不要暴露在公网。

## 五大数据类型

### String：最常用的类型

字符串、数字、JSON 序列化后的对象，都可以存成 String。

```bash
SET user:1:name "张三"
GET user:1:name

INCR article:1:views
SET lock:order:1001 "1" EX 10 NX
```

典型用途：

- 缓存对象（通常存 JSON）
- 计数器：`INCR` / `DECR`
- 分布式锁：`SET key value NX EX seconds`，只有 key 不存在时才设置成功
- 限流：对固定时间窗口的计数

### Hash：存对象的字段

一个 key 下面可以存多个字段，适合只更新对象的部分属性。

```bash
HSET user:1 name "张三" age 18 city "上海"
HGET user:1 name
HGETALL user:1
HINCRBY user:1 age 1
```

相比把整个对象序列化成 String，Hash 可以单独读写字段，适合用户资料、商品属性这类结构。

### List：有序、可重复

底层是双向链表，适合做队列或时间线。

```bash
LPUSH queue:emails "mail-1"
RPOP queue:emails

LRANGE timeline:user:1 0 9
```

常见用途：

- 简单任务队列：`LPUSH` 入队，`BRPOP` 阻塞出队
- 最新动态、评论列表
- 注意：List 不适合按索引频繁随机访问

### Set：无序、不重复

适合去重、标签、交并集运算。

```bash
SADD article:1:tags redis cache
SADD article:2:tags redis java
SMEMBERS article:1:tags
SINTER article:1:tags article:2:tags
```

常见用途：

- 文章标签
- 用户点赞去重
- 共同关注、共同好友（交集）
- 抽奖、随机取元素

### Sorted Set（ZSet）：带分数的有序集合

每个成员带一个分数，按分数排序，是排行榜的标准实现。

```bash
ZADD rank:game 100 user:1
ZADD rank:game 88 user:2
ZINCRBY rank:game 10 user:1
ZREVRANGE rank:game 0 9 WITHSCORES
```

常见用途：

- 排行榜
- 延迟队列（把执行时间当分数）
- 带权重的排序列表

### 几个扩展类型

除了上面五种，Redis 还提供了一些特殊结构，按需了解即可：

| 类型 | 用途 |
| --- | --- |
| Bitmap | 签到、活跃用户统计 |
| HyperLogLog | 基数统计（UV），有误差但极省内存 |
| Stream | 消息流，支持消费组 |
| GEO | 地理位置、附近的人 |

## 缓存场景的日常使用

### Cache-Aside：最常用的读写模式

读请求先查缓存，未命中再查数据库，然后回填缓存：

```java
public Post getPost(Long id) throws JsonProcessingException {
    String key = "post:" + id;

    String cached = redis.opsForValue().get(key);
    if (cached != null) {
        return objectMapper.readValue(cached, Post.class);
    }

    Post post = postRepository.findById(id).orElseThrow();
    redis.opsForValue().set(
        key,
        objectMapper.writeValueAsString(post),
        Duration.ofMinutes(10)
    );
    return post;
}
```

写请求的常见做法是**先更新数据库，再删除缓存**，让下一次读请求重新加载。不要直接改缓存里的值，否则并发写容易产生脏数据。

### Key 的设计

推荐用冒号分层，把业务、对象类型和 ID 表达清楚：

```text
post:123
user:42:profile
rank:game:2026-12
```

好处是可读、方便按前缀排查，也能避免不同业务之间 key 冲突。缓存 key 最好带上版本号，结构变更时可以平滑切换，比如 `post:v2:123`。

### TTL 是缓存的生命线

缓存一定要设置过期时间。没有 TTL 的缓存会一直占用内存，数据也永远不会刷新。

```bash
EXPIRE post:123 600
TTL post:123
```

TTL 不宜完全固定。大量 key 在同一时刻过期，容易引发下面要讲的缓存雪崩，通常会给 TTL 加一点随机偏移。

### 序列化与更新策略

- 存 JSON：可读性好，跨语言方便，但体积比二进制大
- 存二进制：省空间，但调试困难，且要和序列化版本绑定
- 更新策略：删除缓存优先于更新缓存；一致性要求高时，再考虑延迟双删或订阅数据库变更

缓存不是数据库，**最终一致性**通常就够了。与其追求强一致，不如把 TTL 设短一点，接受短暂的不一致。

## 缓存穿透、击穿与雪崩

这三个概念经常被混在一起，其实触发条件完全不同。

| 问题 | 触发条件 | 后果 | 常见方案 |
| --- | --- | --- | --- |
| 缓存穿透 | 查询的数据在缓存和数据库里都不存在 | 每次请求都打到数据库 | 缓存空值、布隆过滤器、参数校验 |
| 缓存击穿 | 某个热点 key 过期瞬间，大量并发请求涌入 | 单个热点 key 压垮数据库 | 互斥锁重建、逻辑过期、后台刷新 |
| 缓存雪崩 | 大量 key 同时过期，或 Redis 整体不可用 | 数据库整体压力骤增 | TTL 随机化、高可用、降级限流 |

### 缓存穿透

比如有人一直请求 `GET /posts/999999999`，这个 ID 根本不存在。缓存里没有，数据库里也没有，于是每次请求都会查库。恶意请求可以借此打垮数据库。

解决思路：

1. **缓存空值**：数据库查不到时，也往缓存写一个空标记，TTL 设短一些（比如 1～5 分钟）
2. **布隆过滤器**：在缓存前加一层布隆过滤器，快速判断「这个 key 一定不存在」，直接拦截
3. **参数校验和限流**：非法 ID、异常高频请求在入口就挡掉

缓存空值的实现最简单，但要小心：如果后续数据真的创建了，需要主动删除这个空标记。

### 缓存击穿

某个热点 key（比如首页配置、爆款商品）刚好过期，瞬间大量请求同时发现缓存没了，全部去查数据库。

解决思路：

1. **互斥锁重建**：只让一个请求去查库并回填，其他请求等待或重试缓存
2. **逻辑过期**：key 本身不设 TTL，在 value 里存一个过期时间；发现逻辑过期后，异步刷新，旧值继续服务
3. **热点数据永不过期 + 后台定时刷新**：用定时任务保证数据新鲜

互斥锁的伪代码：

```java
String lockKey = "lock:post:" + id;
Boolean locked = redis.opsForValue()
    .setIfAbsent(lockKey, "1", Duration.ofSeconds(10));

if (Boolean.TRUE.equals(locked)) {
    try {
        // 查库并回填缓存
    } finally {
        redis.delete(lockKey);
    }
} else {
    // 稍后重试读取缓存，或返回旧值
}
```

生产环境里，锁的释放要用 Lua 脚本保证「判断值 + 删除」是原子的，或者直接用 Redisson 这类成熟实现，避免误删别人的锁。

### 缓存雪崩

雪崩有两种常见形态：

- **大量 key 同时过期**：比如凌晨批量预热时统一设置了 1 小时 TTL
- **Redis 整体故障**：缓存层直接不可用，所有请求落到数据库

解决思路：

1. **TTL 加随机值**：在基础 TTL 上叠加几十秒到几分钟的随机偏移
2. **Redis 高可用**：主从 + Sentinel，或 Redis Cluster，避免单点故障
3. **降级与限流**：Redis 不可用时，用本地缓存兜底，同时对数据库入口限流
4. **缓存预热**：系统启动或活动开始前提前加载热点数据，避免集中失效

TTL 随机化的例子：

```java
long ttl = 600 + ThreadLocalRandom.current().nextInt(120);
redis.opsForValue().set(key, value, Duration.ofSeconds(ttl));
```

## 过期与淘汰

Redis 的过期键采用两种策略：

- **惰性删除**：访问 key 时才检查是否过期
- **定期删除**：后台周期性地抽样清理过期 key

当内存达到 `maxmemory` 时，会按淘汰策略处理：

| 策略 | 含义 |
| --- | --- |
| `noeviction` | 不淘汰，写入直接报错 |
| `allkeys-lru` | 所有 key 中淘汰最近最少使用的 |
| `volatile-lru` | 只淘汰设置了过期时间的 key |
| `allkeys-lfu` | 所有 key 中淘汰访问频率最低的 |
| `volatile-ttl` | 优先淘汰剩余时间最短的 key |

纯缓存场景常用 `allkeys-lru` 或 `allkeys-lfu`。如果 Redis 里还存了不能丢的数据，就要谨慎使用淘汰策略。

## 实践中的几个坑

1. **生产环境不要用 `KEYS *`**。它会阻塞 Redis，改用 `SCAN` 渐进式遍历。
2. **避免大 key**。一个 key 对应几十万成员的 Set，删除和传输都可能阻塞。拆分成多个 key。
3. **注意热点 key**。单个 key 的访问量过高时，可以在应用层加本地缓存，或拆成多个副本。
4. **批量操作用 Pipeline**。多次网络往返比命令本身更耗时。
5. **设置客户端超时和连接池**。Redis 故障时不能让整个应用一起卡死。
6. **缓存要有降级方案**。Redis 挂了，应用至少能降级查库或返回兜底数据，而不是直接 500。
7. **分布式锁不要自己随手写**。锁的续期、误删、可重入都有坑，优先使用成熟组件。

## 小结

Redis 的核心是**用内存换速度**：用合适的数据类型表达业务结构，用 TTL 控制缓存生命周期，用 Cache-Aside 模式完成读写。

真正难的不是记住命令，而是想清楚缓存失效时会发生什么：

- 查不存在的数据 → 防穿透
- 热点 key 过期 → 防击穿
- 大量 key 同时失效或 Redis 故障 → 防雪崩

把这三件事和 TTL、降级、限流一起设计，缓存才算真正用稳。
