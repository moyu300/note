---
title: MySQL 入门：SQL、执行计划、事务与索引
date: 2026-12-04
description: 从核心概念到 EXPLAIN 分析，再到事务与索引的基本原理。
---

## MySQL 核心概念

MySQL 是关系型数据库，数据以「库 → 表 → 行 → 列」的结构组织。日常开发最常打交道的对象有：

- **表（Table）**：数据的容器，有明确的列定义
- **主键（Primary Key）**：唯一标识一行，不能为 NULL
- **唯一索引（Unique）**：保证列值不重复，可以为 NULL
- **外键（Foreign Key）**：约束两张表的引用关系，互联网项目里常用应用层保证，不一定建物理外键
- **索引（Index）**：加速查询的数据结构，后面详细说

### 存储引擎

MySQL 支持多种存储引擎，现在基本只用 InnoDB：

| | InnoDB | MyISAM |
| --- | --- | --- |
| 事务 | 支持 | 不支持 |
| 锁粒度 | 行级锁 | 表级锁 |
| 外键 | 支持 | 不支持 |
| 崩溃恢复 | 支持 | 较弱 |
| 适用场景 | 绝大多数业务 | 只读、历史遗留 |

MySQL 5.5 之后 InnoDB 就是默认引擎，新项目直接用它。

### 常用数据类型

| 类型 | 说明 |
| --- | --- |
| `BIGINT` / `INT` | 整数，主键常用 `BIGINT UNSIGNED` |
| `DECIMAL(10,2)` | 精确小数，金额不要用 `FLOAT` / `DOUBLE` |
| `VARCHAR(n)` | 变长字符串，n 是字符数 |
| `TEXT` | 长文本，不适合频繁检索 |
| `DATETIME` / `TIMESTAMP` | 时间；`TIMESTAMP` 受时区影响，范围更小 |
| `JSON` | MySQL 5.7+ 支持，适合结构不固定的数据 |

字符集统一用 `utf8mb4`，它能完整支持 emoji；`utf8` 在 MySQL 里其实是残缺的三字节实现。

## 常见 SQL 编写

### 建表

```sql
CREATE TABLE posts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  status TINYINT NOT NULL DEFAULT 0,
  views INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 增删改查

```sql
INSERT INTO posts (title, content, status)
VALUES ('MySQL 入门', '正文内容', 1);

SELECT id, title, created_at
FROM posts
WHERE status = 1
ORDER BY created_at DESC
LIMIT 20;

UPDATE posts SET views = views + 1 WHERE id = 1;

DELETE FROM posts WHERE id = 1;
```

### 关联与聚合

```sql
-- 查询文章及其作者
SELECT p.id, p.title, u.name AS author
FROM posts p
INNER JOIN users u ON u.id = p.user_id
WHERE p.status = 1;

-- 按作者统计文章数
SELECT user_id, COUNT(*) AS post_count
FROM posts
GROUP BY user_id
HAVING post_count > 10;
```

### 编写建议

1. **不要写 `SELECT *`**。只取需要的列，减少网络传输，也更可能用上覆盖索引。
2. **使用参数化查询**，不要拼接 SQL 字符串，防止 SQL 注入。
3. **注意分页深翻页**。`LIMIT 100000, 20` 会先扫描并丢弃前 10 万行，数据量大时用游标分页：
   ```sql
   SELECT id, title FROM posts
   WHERE id > 100000
   ORDER BY id
   LIMIT 20;
   ```
4. **批量写入用一条 INSERT 多个 VALUES**，比循环单条插入快得多。
5. **WHERE 条件里的列尽量保持「干净」**，不要在索引列上做函数运算或隐式类型转换。

## 执行计划：EXPLAIN

在 SQL 前面加 `EXPLAIN`，MySQL 会返回优化器选择的执行计划，而不是真正执行查询：

```sql
EXPLAIN SELECT id, title FROM posts WHERE status = 1 ORDER BY created_at DESC LIMIT 20;
```

重点看这几列：

| 列 | 含义 |
| --- | --- |
| `type` | 访问类型，是判断好坏的核心 |
| `possible_keys` | 可能用到的索引 |
| `key` | 实际使用的索引 |
| `key_len` | 索引使用的字节数，可判断用了联合索引的几列 |
| `rows` | 预估需要扫描的行数 |
| `filtered` | 按条件过滤后剩余行的百分比 |
| `Extra` | 额外信息，比如是否排序、是否覆盖索引 |

### type 的优劣

从好到坏大致是：

```text
system > const > eq_ref > ref > range > index > ALL
```

- `const` / `eq_ref`：主键或唯一索引等值查询，非常快
- `ref`：普通索引等值查询，常见且可接受
- `range`：索引范围扫描，比如 `BETWEEN`、`>`、`IN`
- `index`：扫整个索引树，比全表扫描好一点，但数据量大时要警惕
- `ALL`：全表扫描，大表上出现通常需要优化

### Extra 里的关键信息

- `Using index`：覆盖索引，查询的列都在索引里，不需要回表，是好信号
- `Using where`：用了 WHERE 过滤，不一定是坏事
- `Using index condition`：在索引上做了条件下推
- `Using filesort`：需要额外排序，`ORDER BY` 没利用上索引
- `Using temporary`：使用了临时表，常见于 `GROUP BY`、`DISTINCT` 等

`Using filesort` 和 `Using temporary` 不是绝对要消灭，但出现在大表上就要关注。

### 一个例子

假设有联合索引 `(status, created_at)`，查询：

```sql
EXPLAIN SELECT status, created_at
FROM posts
WHERE status = 1
ORDER BY created_at DESC
LIMIT 20;
```

执行计划会显示 `type = ref`、`key = idx_status_created`、`Extra = Using index`。因为过滤、排序和返回的列都能由这个索引完成，不需要回表，也不需要额外排序。

如果改成 `ORDER BY views DESC`，而 `views` 上没有索引，就可能出现 `Using filesort`。

MySQL 8.0.18+ 还支持 `EXPLAIN ANALYZE`，它会真正执行查询并给出实际耗时，适合对比预估和实际差异。

## 索引基本原理

### 为什么是 B+Tree

InnoDB 的索引底层是 B+Tree：

- 非叶子节点只存键和指针，一个节点能放更多键，树更矮，磁盘 I/O 更少
- 叶子节点按顺序用链表连接，天然支持范围查询和排序
- 数据都在叶子节点，查询路径长度稳定

### 聚簇索引与二级索引

InnoDB 的主键索引是**聚簇索引**：叶子节点直接存整行数据。所以：

- 按主键查最快
- 没有主键时，InnoDB 会选一个唯一非空索引，否则生成隐藏的 `row_id`

二级索引的叶子节点存的是**索引列 + 主键值**。通过二级索引查非索引列时，需要先拿到主键，再回聚簇索引查整行，这个过程叫**回表**。

如果查询需要的列都在二级索引里，就不用回表，这叫**覆盖索引**，对应执行计划里的 `Using index`。

### 联合索引与最左前缀

联合索引 `(a, b, c)` 可以支持：

- `a`
- `a, b`
- `a, b, c`

但不能单独支持 `b` 或 `c`，因为 B+Tree 是先按 a 排序，再按 b，再按 c。这就是**最左前缀原则**。

所以联合索引的列顺序很重要：把等值查询、区分度高的列放前面，范围查询列放后面。

### 索引什么时候会失效

常见情况：

1. 在索引列上做函数运算：`WHERE YEAR(created_at) = 2026`
2. 隐式类型转换：字符串列和数字比较，或反过来
3. 前导模糊匹配：`LIKE '%keyword'`（`LIKE 'keyword%'` 可以用索引）
4. 联合索引不满足最左前缀
5. 区分度太低的列单独建索引，比如性别，优化器可能直接全表扫描
6. `OR` 连接的某个条件没有索引

### 索引不是越多越好

每个索引都会：

- 占磁盘和内存
- 拖慢 INSERT / UPDATE / DELETE，因为要同步维护索引

一般只为高频查询、排序、连接条件建索引，并且尽量用联合索引覆盖多个查询场景，避免重复索引。

## 事务基本原理

### ACID

| 特性 | 含义 | InnoDB 的支撑 |
| --- | --- | --- |
| 原子性（Atomicity） | 事务里的操作要么全成功，要么全失败 | undo log |
| 一致性（Consistency） | 事务前后数据满足约束 | 约束 + 应用逻辑 |
| 隔离性（Isolation） | 并发事务之间互不干扰 | MVCC + 锁 |
| 持久性（Durability） | 提交后的数据不会丢 | redo log |

### 隔离级别

| 隔离级别 | 脏读 | 不可重复读 | 幻读 |
| --- | --- | --- | --- |
| READ UNCOMMITTED | 可能 | 可能 | 可能 |
| READ COMMITTED | 不可能 | 可能 | 可能 |
| REPEATABLE READ | 不可能 | 不可能 | 标准定义下可能 |
| SERIALIZABLE | 不可能 | 不可能 | 不可能 |

InnoDB 默认是 **REPEATABLE READ**。它通过 MVCC 提供一致性读，并通过临键锁（Next-Key Lock）在锁定读场景下尽量避免幻读。

### MVCC 与锁

- **快照读**：普通的 `SELECT` 读取 MVCC 生成的快照，不加锁
- **当前读**：`SELECT ... FOR UPDATE`、`UPDATE`、`DELETE` 读取最新数据，并加锁

MVCC 依赖每行隐藏的事务 ID 和 undo log：根据 Read View 判断当前事务能看到哪个版本的数据。这样读写互不阻塞，是 InnoDB 并发能力的关键。

锁的粒度上，InnoDB 支持行锁、间隙锁和临键锁。行锁只在索引上生效——如果查询条件没走索引，可能退化成锁很多行，这也是「更新条件要命中索引」的原因之一。

### 死锁

两个事务互相等待对方持有的锁时，会形成死锁。InnoDB 会检测并回滚其中一个事务，应用应该捕获死锁错误并重试。

减少死锁的常见做法：

- 事务尽量短
- 按固定顺序访问多张表或多行数据
- 更新时尽量命中索引，缩小锁范围
- 避免在事务里做远程调用、发消息等耗时操作

### 事务示例

```sql
START TRANSACTION;

UPDATE accounts SET balance = balance - 100 WHERE id = 1;
UPDATE accounts SET balance = balance + 100 WHERE id = 2;

COMMIT;
```

如果中间出错，用 `ROLLBACK` 回滚。

## 实践中的几个坑

1. **金额用 `DECIMAL`**，不要用浮点数。
2. **字符集统一 `utf8mb4`**，避免 emoji 写入失败或乱码。
3. **事务不要开太长**。长事务会持有锁、撑大 undo log，还可能导致主从延迟。
4. **深分页用游标**，不要用大偏移量的 `LIMIT`。
5. **`COUNT(*)` 在 InnoDB 里需要扫描**，大表统计频繁时考虑缓存或计数表。
6. **注意隐式转换**。`WHERE varchar_col = 123` 可能让索引失效。
7. **慢查询先看执行计划**，不要凭感觉加索引。
8. **主键尽量用自增整数**。随机主键（比如 UUID）会导致页分裂和二级索引膨胀。

## 小结

MySQL 的核心可以拆成三块：

- **SQL**：把需求翻译成查询，注意索引列保持干净、避免 `SELECT *`、分页别深翻
- **执行计划**：用 `EXPLAIN` 看 `type`、`key`、`rows`、`Extra`，判断有没有走索引、有没有额外排序
- **原理**：索引是 B+Tree，主键是聚簇索引，二级索引需要回表；事务靠 undo log、redo log、MVCC 和锁共同保证 ACID

把这三块串起来，很多优化问题其实都能从执行计划里找到答案。
