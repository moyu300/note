---
title: JUC
date: 2026-12-18
description: Java 并发编程核心：线程、锁、无锁、ThreadLocal、线程池与并发集合。
---

## 进程与线程

### 基本概念

- 进程是系统**资源分配的基本单位**，线程是**独立调度的基本单位**
- 一个进程可以包含多个线程，线程共享进程的堆和方法区，各自拥有虚拟机栈、程序计数器和本地方法栈

并发与并行：

- 并发：多个任务在同一个时间段内交替执行，单核也可以并发
- 并行：多个任务在同一时刻同时执行，需要多核支持

同步与异步：

- 同步：调用后等待结果返回，才能继续往下执行
- 异步：调用后立刻返回，结果通过回调、`Future` 等方式获取

### 线程状态

Java 线程有 6 种状态（`Thread.State`）：

| 状态 | 说明 |
| --- | --- |
| NEW | 已创建，还没调用 `start()` |
| RUNNABLE | 可运行：包括操作系统层面的就绪和运行中 |
| BLOCKED | 等待进入 `synchronized` 同步块或同步方法 |
| WAITING | 无限期等待：`wait()`、`join()`、`LockSupport.park()` |
| TIMED_WAITING | 限时等待：`sleep(n)`、`wait(n)`、`join(n)` |
| TERMINATED | 线程执行结束 |

`start()` 只能调用一次，重复调用会抛 `IllegalThreadStateException`。

## 创建线程

### Thread

继承 `Thread` 并重写 `run()`：

```java
class MyThread extends Thread {
    @Override
    public void run() {
        System.out.println(Thread.currentThread().getName());
    }
}

new MyThread().start();
```

- 启动线程必须调用 `start()`：它会让 JVM 注册线程并最终执行 `run()`
- 直接调用 `run()` 只是普通方法调用，仍然在当前线程执行

### Runnable

实现 `Runnable`，再交给 `Thread` 执行：

```java
Runnable task = () -> System.out.println(Thread.currentThread().getName());
new Thread(task, "t1").start();
```

`Thread` 本身也实现了 `Runnable`，内部持有一个 `target` 字段，默认的 `run()` 就是调用 `target.run()`。

相比继承 `Thread`，实现 `Runnable` 可以继续继承其他类，同一个任务对象也能被多个线程共享，更适合多线程协作，也是线程池接受的任务形式。

### Callable + FutureTask

需要返回值或抛出异常时用 `Callable`：

```java
Callable<String> callable = () -> "hello";
FutureTask<String> task = new FutureTask<>(callable);

new Thread(task).start();
String result = task.get(); // 阻塞等待结果，可能抛 ExecutionException
```

- `Callable#call()` 可以有返回值、可以抛受检异常，而 `Runnable#run()` 不行
- `Thread` 只能接收 `Runnable`，所以用 `FutureTask` 把 `Callable` 包装起来
- `FutureTask` 同时实现了 `Runnable` 和 `Future`，`get()` 会阻塞直到任务完成

### 三种方式对比

| 方式 | 返回值 | 特点 |
| --- | --- | --- |
| 继承 Thread | 无 | 写法简单，但占用了继承位 |
| 实现 Runnable | 无 | 任务与线程解耦，推荐 |
| Callable + FutureTask | 有 | 能拿结果、能抛异常，`get()` 会阻塞 |

## 线程常用方法

| 方法 | 说明 |
| --- | --- |
| `start()` | 启动新线程，JVM 调用其 `run()` |
| `run()` | 线程执行体，直接调用不会创建新线程 |
| `currentThread()` | 获取当前正在执行的线程对象 |
| `sleep(long)` | 让当前线程休眠指定毫秒，**不释放锁** |
| `yield()` | 提示调度器让出 CPU，可能被忽略 |
| `join()` / `join(long)` | 等待该线程结束，或最多等待指定毫秒 |
| `interrupt()` | 设置中断标志；阻塞中的线程会抛 `InterruptedException` 并清除标志 |
| `isInterrupted()` | 判断中断标志，不清除 |
| `Thread.interrupted()` | 静态方法，判断并清除当前线程的中断标志 |
| `setDaemon(boolean)` | 设为守护线程，必须在 `start()` 前调用 |
| `setName(String)` / `getName()` | 设置或获取线程名 |
| `setPriority(int)` / `getPriority()` | 1~10，默认 5，只是给调度器的提示 |

补充：

- `interrupt()` 不是强制停止线程，而是协作式中断：线程通过检查中断标志或捕获 `InterruptedException` 自行退出
- 守护线程服务于其他线程（例如 GC 线程），所有非守护线程结束后 JVM 会退出
- `sleep()` 不释放锁，而 `wait()` 会释放锁

## synchronized

### 基本用法

```java
// 1. 同步代码块：锁指定对象
synchronized (lock) {
    // 临界区
}

// 2. 实例同步方法：等价于锁 this
public synchronized void a() { }

// 3. 静态同步方法：等价于锁 类名.class
public static synchronized void b() { }
```

- 锁对象在所有线程之间必须是**同一个对象**，建议用专用的 `private static final Object LOCK = new Object()`
- `synchronized` 是可重入的、非公平的锁，同一个线程重复获取不会死锁
- 在实例方法中使用 `this` 作锁，正好锁住当前共享对象；静态成员属于类，所以静态方法锁 `Class` 对象

### Monitor 原理

每个 Java 对象都可以关联一个 Monitor（监视器/管程）。在重量级锁状态下，对象头 Mark Word 中会保存指向 Monitor 的指针。Monitor 主要包含：

- `owner`：当前持有锁的线程
- `EntryList`：竞争锁失败、阻塞等待的线程
- `WaitSet`：调用 `wait()` 后等待的线程
- 重入计数：记录同一线程获取了几次锁

竞争锁的线程会进入 `EntryList` 阻塞等待，持有锁的线程释放锁后唤醒队列中的线程。

### 锁升级

JDK 6 对 `synchronized` 做了优化，锁的状态会随竞争程度升级：

![JUC 锁升级](/note/images/juc-lock-upgrade.webp)

| 锁状态 | 适用场景 | 主要做法 |
| --- | --- | --- |
| 无锁 | 没有多线程竞争 | — |
| 偏向锁 | 只有一个线程反复进入同步块 | Mark Word 记录线程 ID，后续进入无需 CAS |
| 轻量级锁 | 线程交替执行，竞争不激烈 | 栈帧中的锁记录 + CAS 交换 Mark Word，失败则自旋 |
| 重量级锁 | 竞争激烈或自旋超限 | Mark Word 指向 Monitor，未获锁线程阻塞 |

- 锁升级通常是单向的：无锁 → 偏向锁 → 轻量级锁 → 重量级锁
- 偏向锁在 JDK 15 起已经默认禁用并逐步废弃，了解概念即可
- 重量级锁涉及用户态与内核态切换，开销最大

### 锁优化

- **自旋锁 / 自适应自旋**：竞争不激烈时让线程忙等一会儿，避免立刻阻塞；JDK 6 起自旋次数会根据历史成功率动态调整
- **锁消除**：JIT 通过逃逸分析确认锁对象不会逃逸时，会直接去掉同步（例如方法内部的局部 `StringBuffer`）
- **锁粗化**：把多次对同一对象的加锁解锁合并成一次大锁，减少开销

### 活跃性问题

- **死锁**：两个或多个线程互相持有对方需要的锁，且永远等待；发生需要互斥、持有并等待、不可剥夺、循环等待四个条件
- **活锁**：线程没有阻塞，但不断重试、互相退让，始终无法推进；可以通过随机退避解决
- **饥饿**：某些线程长期抢不到锁或 CPU 时间，常见于非公平锁或优先级不均的场景

避免死锁的常用做法：按固定顺序加锁、缩小锁的范围和持有时间、使用 `tryLock` 加超时。

## wait / notify

`wait()`、`notify()`、`notifyAll()` 都是 `Object` 的方法，调用前必须持有该对象的锁，否则会抛 `IllegalMonitorStateException`。

- `wait()`：释放锁并进入 `WaitSet`，被唤醒后重新竞争锁
- `notify()`：唤醒 `WaitSet` 中的一个线程（具体哪个由 JVM 决定），**不会释放当前线程持有的锁**
- `notifyAll()`：唤醒所有等待线程，让它们一起竞争锁

使用要点：

- 等待条件必须放在 `while` 循环里检查，防止虚假唤醒或在条件不满足时被唤醒

```java
synchronized (lock) {
    while (!condition) {
        lock.wait();
    }
    // 条件满足，执行逻辑
}
```

- 优先用 `notifyAll()`，避免只唤醒了还不能执行的线程导致其他线程一直等待

`wait()` 与 `sleep()` 的区别：

| | `wait()` | `sleep()` |
| --- | --- | --- |
| 所属 | `Object` 实例方法 | `Thread` 静态方法 |
| 是否释放锁 | 释放 | 不释放 |
| 使用前提 | 必须在 `synchronized` 中 | 任意位置 |
| 唤醒方式 | `notify` / `notifyAll` / 超时 | 超时时间到 |

### 练习：三个线程轮流打印

```java
public class PrintDemo {
    private static final Object LOCK = new Object();
    private static int current = 1;

    public static void main(String[] args) {
        for (int i = 1; i <= 3; i++) {
            int r = i % 3;
            new Thread(() -> {
                synchronized (LOCK) {
                    while (current <= 100) {
                        if (current % 3 != r) {
                            try {
                                LOCK.wait();
                            } catch (InterruptedException e) {
                                Thread.currentThread().interrupt();
                                return;
                            }
                            continue;
                        }
                        System.out.println(Thread.currentThread().getName() + " -> " + current++);
                        LOCK.notifyAll();
                    }
                }
            }, "T" + i).start();
        }
    }
}
```

关键点：三个线程共用同一把锁和同一个 `current`；不满足条件就 `wait()` 让出锁；唤醒后用 `while` 重新检查条件，而不是用 `if` 只判断一次。

## volatile

### 作用

`volatile` 解决的是共享变量的**可见性**和**有序性**问题：

- **可见性**：一个线程修改了 `volatile` 变量，其他线程能立刻看到最新值
- **有序性**：禁止编译器和 CPU 对该变量的读写进行指令重排
- **不保证原子性**：`i++` 仍然是不安全的，需要 `AtomicInteger` 或加锁

JMM 中每个线程有自己的工作内存，共享变量平时在线程本地缓存中读写。`volatile` 强制读写都经过主内存，并通过内存屏障阻止重排。它还建立了 happens-before 关系：对 `volatile` 变量的写，happens-before 后续对它的读。

### 双重检查单例

```java
public class Singleton {
    private static volatile Singleton instance;

    public static Singleton getInstance() {
        if (instance == null) {
            synchronized (Singleton.class) {
                if (instance == null) {
                    instance = new Singleton();
                }
            }
        }
        return instance;
    }
}
```

`new Singleton()` 分为分配内存、初始化对象、引用赋值几步，指令重排可能让其他线程看到一个还没初始化完的对象，`volatile` 禁止了这种重排。

## 无锁：CAS 与原子类

### CAS 原理

CAS（Compare And Swap）包含三个值：内存位置 V、预期值 A、新值 B。只有当 V 等于 A 时，才把 V 更新为 B，否则失败。整套比较和交换由 CPU 指令保证原子性。

- 属于**乐观锁**思想：先不加锁直接尝试更新，失败再自旋重试
- 缺点是竞争激烈时 CPU 空转开销大，且一次只能保证一个变量的原子更新
- 经典问题是 **ABA**：值从 A 变成 B 又变回 A，CAS 无法察觉中间发生过变化

ABA 可以用带版本号的 `AtomicStampedReference` 解决，或使用 `AtomicMarkableReference` 标记是否被修改过。

### Atomic 常用类

```java
AtomicInteger count = new AtomicInteger(0);

count.incrementAndGet();           // ++count
count.getAndIncrement();           // count++
count.addAndGet(10);               // count += 10
count.updateAndGet(x -> x * 2);    // 按函数更新
count.compareAndSet(expect, update);
```

| 类 | 用途 |
| --- | --- |
| `AtomicInteger` / `AtomicLong` / `AtomicBoolean` | 基本类型的原子操作 |
| `AtomicReference<V>` | 对象引用的原子操作 |
| `AtomicStampedReference<V>` | 带版本号，解决 ABA 问题 |
| `LongAdder` / `LongAccumulator` | 分段累加，高并发统计性能优于 `AtomicLong` |

原理：内部用 `volatile` 保存 `value`，所有更新通过 CAS 完成。还有 `AtomicIntegerArray`、`AtomicReferenceFieldUpdater` 等，按需了解即可。

`LongAdder` 把热点分散到多个 Cell 上分别累加，最后求和，适合高并发计数；`AtomicLong` 在竞争激烈时 CAS 容易反复失败。

## ThreadLocal

### 用法示例

`ThreadLocal` 为每个线程提供一份独立副本，以空间换时间，避免共享变量加锁：

```java
private static final ThreadLocal<User> CURRENT_USER = new ThreadLocal<>();

CURRENT_USER.set(user);
try {
    User current = CURRENT_USER.get();
    // 使用 current
} finally {
    CURRENT_USER.remove();
}
```

典型场景：保存当前登录用户、数据库连接、事务上下文，或者让 `SimpleDateFormat` 等非线程安全对象每个线程各用一份。

### 原理与内存泄漏

每个 `Thread` 内部持有一个 `ThreadLocalMap`：

- key 是 `ThreadLocal` 对象，使用**弱引用**
- value 是线程保存的值，使用**强引用**
- `ThreadLocal` 本身只是访问 `ThreadLocalMap` 的工具，数据实际存在线程对象里

如果线程长期存活，`ThreadLocal` 的 key 被回收后，value 仍会被线程的 `ThreadLocalMap` 强引用，导致无法回收，形成**内存泄漏**；线程被复用后，下一个任务还可能读到上一个任务留下的值，造成数据串用。所以一定要在 `finally` 中 `remove()`。

`InheritableThreadLocal` 可以在创建子线程时复制父线程的值，但线程池中的线程是复用的，需要跨任务传递时通常要用 `TransmittableThreadLocal` 这类方案。

## 线程池

### 为什么需要线程池

- 复用线程，避免频繁创建和销毁线程的开销
- 控制并发线程数量，防止线程无限增长导致 OOM
- 统一管理任务提交、排队、拒绝和生命周期

### ThreadPoolExecutor 核心参数

| 参数 | 说明 |
| --- | --- |
| `corePoolSize` | 核心线程数，默认常驻 |
| `maximumPoolSize` | 最大线程数 |
| `keepAliveTime` | 非核心线程空闲回收时间 |
| `unit` | 时间单位 |
| `workQueue` | 任务阻塞队列 |
| `threadFactory` | 线程工厂，可自定义线程名 |
| `handler` | 拒绝策略 |

执行流程：

1. 当前线程数 < `corePoolSize`：创建核心线程执行任务
2. 核心线程已满：任务进入 `workQueue` 等待
3. 队列已满且线程数 < `maximumPoolSize`：创建非核心线程执行任务
4. 队列已满且线程数达到最大值：执行拒绝策略

也就是说，只有**队列满了之后**才会继续创建非核心线程。如果使用无界队列，`maximumPoolSize` 永远不会生效。

### 拒绝策略

| 策略 | 行为 |
| --- | --- |
| `AbortPolicy` | 默认策略，抛出 `RejectedExecutionException` |
| `CallerRunsPolicy` | 由提交任务的线程自己执行，形成反压 |
| `DiscardPolicy` | 静默丢弃新任务 |
| `DiscardOldestPolicy` | 丢弃队列中最老的任务，然后重试提交 |

### 为什么不用 Executors

`Executors` 的工厂方法隐藏了线程池参数，容易埋坑：

- `newFixedThreadPool` / `newSingleThreadExecutor`：使用无界 `LinkedBlockingQueue`，任务堆积可能 OOM
- `newCachedThreadPool` / `newScheduledThreadPool`：最大线程数为 `Integer.MAX_VALUE`，线程无限增长可能 OOM

生产环境更推荐手动 `new ThreadPoolExecutor`，使用有界队列、合理的线程数和明确的拒绝策略。

### 使用示例

```java
AtomicInteger seq = new AtomicInteger();
ThreadPoolExecutor pool = new ThreadPoolExecutor(
    4,
    8,
    60, TimeUnit.SECONDS,
    new ArrayBlockingQueue<>(100),
    r -> new Thread(r, "order-pool-" + seq.incrementAndGet()),
    new ThreadPoolExecutor.CallerRunsPolicy()
);

Future<Integer> future = pool.submit(() -> 1 + 1);
System.out.println(future.get());

pool.shutdown();
```

`submit()` 和 `execute()` 的区别：

- `execute(Runnable)` 没有返回值，任务异常会交给线程的 `UncaughtExceptionHandler`
- `submit(...)` 返回 `Future`，任务异常会被保存到 `Future` 中，只有调用 `get()` 时才会以 `ExecutionException` 抛出；如果不调用 `get()`，异常可能被静默吞掉

`shutdown()` 会拒绝新任务并等待已提交任务完成；`shutdownNow()` 会尝试中断正在执行的任务并返回未执行的任务列表。

### 线程数怎么定

- CPU 密集型：`CPU 核数 + 1`
- IO 密集型：`2 * CPU 核数`，或按公式 `CPU 核数 * (1 + 等待时间 / 计算时间)` 估算
- 这些只是经验值，最终要结合压测和监控调整，同时队列一定要设上限

## ReentrantLock 与 AQS

### ReentrantLock

`ReentrantLock` 是 JUC 提供的可重入独占锁，使用方式比 `synchronized` 更灵活，但必须手动释放：

```java
ReentrantLock lock = new ReentrantLock();

lock.lock();
try {
    // 临界区
} finally {
    lock.unlock();
}
```

与 `synchronized` 的对比：

| 特性 | `synchronized` | `ReentrantLock` |
| --- | --- | --- |
| 实现 | JVM 关键字 | JDK API |
| 加锁/释放 | 自动 | 手动，`unlock()` 放在 `finally` |
| 可重入 | 是 | 是 |
| 公平性 | 只能非公平 | 可传参选择公平/非公平 |
| 可中断等待 | 不支持 | `lockInterruptibly()` |
| 超时/尝试获取 | 不支持 | `tryLock()` / `tryLock(timeout)` |
| 条件变量 | 一个等待队列 | 多个 `Condition` |

普通场景 `synchronized` 足够；需要超时、可中断、公平锁或多个条件队列时再用 `ReentrantLock`。

`ReentrantLock` 通过 `newCondition()` 创建条件队列，`await()`、`signal()`、`signalAll()` 分别对应 `wait()`、`notify()`、`notifyAll()`，但同一把锁可以创建多个 `Condition`，实现更精细的唤醒控制。

### AQS 原理

AQS（`AbstractQueuedSynchronizer`）是 JUC 锁和同步器的基础框架，核心是两样东西：

- 一个 `volatile int state` 表示同步状态，通过 CAS 修改
- 一个 FIFO 双向等待队列，获取同步状态失败的线程入队并被 `LockSupport.park()` 阻塞

子类只需要重写 `tryAcquire` / `tryRelease`（独占模式）或 `tryAcquireShared` / `tryReleaseShared`（共享模式），排队、阻塞、唤醒等复杂逻辑由 AQS 完成。

常见实现：

- `ReentrantLock`：`state` 表示重入次数，独占模式
- `ReentrantReadWriteLock`：读锁共享、写锁独占
- `Semaphore`：`state` 表示可用许可数
- `CountDownLatch`：`state` 表示剩余计数

`LockSupport.park()/unpark()` 是 AQS 底层的阻塞/唤醒原语，不需要像 `wait()` 一样必须在 `synchronized` 中调用。

## 并发集合

### BlockingQueue

阻塞队列支持在队列满时阻塞入队、队列空时阻塞出队，是生产者-消费者模型的常用工具。

| 操作 | 抛异常 | 返回特殊值 | 阻塞 | 超时 |
| --- | --- | --- | --- | --- |
| 入队 | `add` | `offer` | `put` | `offer(e, timeout, unit)` |
| 出队 | `remove` | `poll` | `take` | `poll(timeout, unit)` |
| 查看队头 | `element` | `peek` | — | — |

常见实现：

| 实现 | 特点 |
| --- | --- |
| `ArrayBlockingQueue` | 数组实现，有界，创建时必须指定容量 |
| `LinkedBlockingQueue` | 链表实现，默认容量 `Integer.MAX_VALUE`，建议手动指定 |
| `PriorityBlockingQueue` | 优先级堆实现，无界，元素需可比较 |
| `SynchronousQueue` | 不存储元素，`put` 必须等待另一个线程 `take` |
| `DelayQueue` | 延迟队列，元素到期后才能被取出 |

```java
BlockingQueue<String> queue = new ArrayBlockingQueue<>(10);

// 生产者
queue.put("task");          // 队列满时阻塞
// 消费者
String task = queue.take(); // 队列空时阻塞
```

### ConcurrentHashMap

`HashMap` 不是线程安全的，`Hashtable` 和 `Collections.synchronizedMap` 对整个表加锁，并发性能差。`ConcurrentHashMap` 在保证线程安全的同时尽量减小锁粒度：

- JDK 7：`Segment` 分段锁
- JDK 8+：`Node` 数组 + 链表/红黑树；空桶用 CAS 插入，非空桶用 `synchronized` 锁住桶的头节点，`get` 基本无锁

注意：

- key 和 value 都不能为 `null`
- 提供 `putIfAbsent`、`computeIfAbsent`、`compute`、`merge` 等原子复合操作
- 迭代器是弱一致性的，不会抛 `ConcurrentModificationException`

```java
ConcurrentHashMap<Long, User> cache = new ConcurrentHashMap<>();

User user = cache.computeIfAbsent(id, k -> loadUser(k));
```

`computeIfAbsent` 的回调执行期间会持有对应桶的锁，回调里不要做长时间阻塞操作，也不要递归修改同一个 map。

### CopyOnWriteArrayList

写时复制：读操作直接读取 `volatile` 数组快照，完全无锁；写操作加锁，复制一份新数组修改后再替换引用。

- 适合读多写少、数据量不大的场景，例如监听器列表、配置列表
- 写操作要复制整个数组，频繁写入时性能差、内存占用高
- 迭代器基于创建时的快照，不支持 `remove` 等修改操作

其他并发集合：`ConcurrentLinkedQueue` 是基于 CAS 的无界非阻塞队列，`CopyOnWriteArraySet` 基于 `CopyOnWriteArrayList` 实现，按需使用即可。

## 实践中的坑

1. **`volatile` 不能保证原子性**：`count++` 依然会丢更新，用 `AtomicInteger` 或加锁。
2. **锁对象要唯一**：不要用字符串字面量或范围在 `-128~127` 的 `Integer` 做锁，容易被复用；用专门的 `new Object()`。
3. **`wait()` 要放在 `synchronized` 里，条件用 `while`**：优先 `notifyAll()`，防止丢失唤醒和虚假唤醒。
4. **`ThreadLocal` 在线程池中必须 `remove()`**：否则可能内存泄漏和数据串用。
5. **不要用 `Executors` 的固定/缓存线程池**：无界队列或无限线程容易 OOM，手写有界 `ThreadPoolExecutor`。
6. **`ReentrantLock` 的 `unlock()` 放 `finally`**：多把锁按固定顺序获取，避免死锁。
7. **`submit()` 的任务异常会被 `Future` 吞掉**：任务内部自己处理异常，或者统一保存 `Future` 并调用 `get()`。
8. **不要吞掉 `InterruptedException`**：要么继续向上抛，要么调用 `Thread.currentThread().interrupt()` 恢复中断标记。

## 小结

JUC 的核心是处理**共享可变状态**和**任务调度**：

- 基础：创建线程、线程状态、`start()`/`join()`/`interrupt()` 等方法是理解并发的前提
- 互斥：`synchronized`（JVM 锁升级）、`ReentrantLock`（AQS 排队与 `Condition`）
- 可见性：`volatile` 解决可见性和有序性，但不保证原子性
- 无锁：CAS + 原子类适合简单计数和单变量更新，注意 ABA 和高竞争下的自旋开销
- 隔离：`ThreadLocal` 用空间换时间，线程池里记得 `remove()`
- 池化与容器：`ThreadPoolExecutor` 管线程，`BlockingQueue` 和 `ConcurrentHashMap` 解决协作与共享存储

选型时可以按这个顺序考虑：能不用共享状态就不用（不可变、`ThreadLocal`）→ 简单互斥用 `synchronized` → 需要超时/可中断/多条件用 `ReentrantLock` → 简单计数用原子类 → 协作和缓存用并发集合。
