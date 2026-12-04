---
title: Docker 入门：把环境装进容器
date: 2026-12-04
description: 从镜像、容器到 Dockerfile 与 Compose，一篇能跑起来的 Docker 入门笔记。
---

## 为什么需要 Docker

「在我电脑上明明是好的」，大概是开发里最经典的甩锅现场。不一致的操作系统、Node 版本、系统依赖，会让同一份代码在不同机器上表现各异。

Docker 的思路很直接：**把应用和它依赖的运行环境一起打包**，做成一个镜像。无论在哪台机器上，只要装了 Docker，就能以完全相同的环境启动它。

| | 虚拟机 | Docker 容器 |
| --- | --- | --- |
| 隔离粒度 | 虚拟整台机器 | 隔离进程 |
| 操作系统 | 每个 VM 一套完整系统 | 共享宿主机内核 |
| 启动速度 | 分钟级 | 秒级甚至更快 |
| 资源占用 | 高 | 低 |

> 容器不是「轻量虚拟机」，而是被隔离的普通进程。理解这一点，很多行为就顺了。

## 三个核心概念

- **镜像（Image）**：只读模板，包含文件系统、依赖和启动命令，可以理解为「安装包」。
- **容器（Container）**：镜像的运行实例。一个镜像可以启动任意多个容器。
- **仓库（Registry）**：存放和分发镜像的地方，最常用的是 Docker Hub。

三者关系：`Dockerfile` 构建出镜像，镜像推送到仓库，运行时从镜像创建容器。

## 跑起第一个容器

```bash
docker run hello-world
```

这条命令背后发生了三件事：本地找镜像 → 没有就去 Docker Hub 拉取 → 用镜像启动容器并执行默认命令。

再跑一个更直观的：

```bash
docker run -d --name web -p 8080:80 nginx:1.27
```

| 参数 | 作用 |
| --- | --- |
| `-d` | 后台运行 |
| `--name web` | 给容器起名字，方便后续操作 |
| `-p 8080:80` | 端口映射：宿主机 8080 → 容器 80 |
| `nginx:1.27` | 镜像名 + 标签（版本） |

打开 `http://localhost:8080` 就能看到 Nginx 欢迎页。

## 日常命令

```bash
docker ps                  # 查看运行中的容器
docker ps -a               # 包括已停止的
docker logs -f web         # 持续查看日志
docker exec -it web sh     # 进入容器内部
docker stop web            # 停止
docker start web           # 再次启动
docker rm web              # 删除已停止的容器
```

镜像相关：

```bash
docker pull nginx:1.27     # 拉取镜像
docker images              # 列出本地镜像
docker rmi nginx:1.27      # 删除镜像
```

一个实用的清理命令（删除所有已停止的容器、悬空镜像和构建缓存）：

```bash
docker system prune
```

## 写一个 Dockerfile

假设有一个 Node.js 应用，入口是 `server.js`，监听 3000 端口：

```dockerfile
FROM node:20-alpine
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

逐行说明：

- `FROM`：基础镜像，`alpine` 版本体积更小。
- `WORKDIR`：后续命令的工作目录，不存在会自动创建。
- 先复制 `package*.json` 再 `npm ci`：利用**构建缓存**。只要依赖没变，就不会重复安装。
- `COPY . .`：复制源码。放在依赖安装之后，源码改动不会让依赖层缓存失效。
- `CMD`：容器启动时执行的命令，用 exec 数组形式，信号能正确传递给进程。

构建并运行：

```bash
docker build -t my-app:1.0 .
docker run -d --name my-app -p 3000:3000 my-app:1.0
```

再加一个 `.dockerignore`，避免把无关文件塞进构建上下文：

```text
node_modules
.git
dist
*.log
```

## 多阶段构建

前端项目通常需要 Node 来构建，但运行时只需要静态文件。多阶段构建可以让最终镜像只保留产物：

```dockerfile
# 阶段 1：构建
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# 阶段 2：运行
FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
```

最终镜像基于 Nginx，不包含 Node、源码和 `node_modules`，体积可能从几百 MB 降到几十 MB。

## 数据持久化

容器的文件系统是临时的：删掉容器，里面的数据就没了。要持久化，用 **Volume**：

```bash
docker volume create pgdata
docker run -d \
  --name db \
  -e POSTGRES_PASSWORD=secret \
  -v pgdata:/var/lib/postgresql/data \
  postgres:16-alpine
```

- **命名卷（Volume）**：由 Docker 管理，适合数据库这类生产数据。
- **绑定挂载（Bind Mount）**：把宿主机目录挂进容器，适合开发时同步源码：

```bash
docker run -v "$(pwd)/src:/app/src" my-app:dev
```

## Docker Compose：多容器编排

一个应用往往不止一个容器。Compose 用一个 YAML 文件描述所有服务：

```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgres://postgres:secret@db:5432/app
    depends_on:
      - db

  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_PASSWORD: secret
      POSTGRES_DB: app
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:
```

常用命令：

```bash
docker compose up -d        # 启动全部服务
docker compose ps           # 查看状态
docker compose logs -f app  # 查看某个服务日志
docker compose down         # 停止并删除容器、网络
docker compose down -v      # 连同数据卷一起删除（慎用）
```

注意 Compose 会自动创建网络，服务之间**用服务名互相访问**：`app` 里连接数据库的主机名是 `db`，而不是 `localhost`。

## 几个常见坑

1. **不要用 `latest` 标签**。`nginx:latest` 今天和明天可能不是同一个版本，部署结果不可复现。
2. **`depends_on` 只保证启动顺序，不保证服务就绪**。需要配合 `healthcheck` 或在应用里做重试。
3. **数据不要留在容器里**。容器随时可删，数据应放在 Volume 或外部数据库。
4. **不要把密钥写进镜像**。构建进去的密钥会留在镜像层里，应该用环境变量或 Secret 注入。
5. **容器内尽量不用 root 用户**。官方 Node 镜像自带 `node` 用户，可以在 Dockerfile 里加 `USER node`。
6. **日志输出到 stdout/stderr**，交给 `docker logs` 或日志系统收集，不要只写进容器内的文件。

## 小结

Docker 的核心其实就三件事：**用 Dockerfile 定义环境，用镜像固化环境，用容器运行环境**。单机部署从 `docker compose up -d` 开始足够了；等到多机、大规模编排，再考虑 Kubernetes。
