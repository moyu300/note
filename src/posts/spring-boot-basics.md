---
title: Spring Boot 入门：从零写一个 REST API
date: 2026-12-04
description: 从项目创建、REST 接口到 JPA 数据访问，快速上手 Spring Boot 的核心用法。
---

## Spring Boot 是什么

Spring 生态很强大，但传统 Spring 项目要写大量 XML 或配置类。Spring Boot 的思路是**约定优于配置**：

- **Starter 依赖**：一个 `spring-boot-starter-web` 就把 Web 开发需要的东西带齐
- **自动配置**：根据 classpath 上的依赖自动装配 Bean
- **内嵌服务器**：自带 Tomcat，打成 jar 就能 `java -jar` 运行，不需要单独部署
- **外部化配置**：端口、数据库等通过配置文件或环境变量覆盖

一句话：Spring Boot 不是替代 Spring，而是把 Spring 的使用成本降下来。

| | 传统 Spring | Spring Boot |
| --- | --- | --- |
| 配置方式 | 大量 XML / Java Config | 自动配置 + 少量 properties |
| 部署 | 打 war 包丢进外部 Tomcat | 内嵌服务器，直接运行 jar |
| 依赖管理 | 手动对齐版本 | Starter 统一管理 |

## 创建项目

推荐用 [Spring Initializr](https://start.spring.io) 生成，也可以直接在 IDEA 里新建 Spring Boot 项目。选择：

- 构建工具：Maven（或 Gradle）
- 语言：Java
- Java 版本：17 及以上（Spring Boot 3.x 的要求）
- 依赖：Spring Web、Spring Data JPA、H2 Database（演示用）

生成后项目里会有 Maven Wrapper，不需要本机装 Maven。

## 项目结构

``` 文本

demo/
├── pom.xml
└── src/
    ├── main/
    │   ├── java/com/example/demo/
    │   │   ├── DemoApplication.java
    │   │   ├── controller/
    │   │   ├── service/
    │   │   └── repository/
    │   └── resources/
    │       └── application.yml
    └── test/

```

启动类上的 `@SpringBootApplication` 是组合注解，包含 `@SpringBootConfiguration`、`@EnableAutoConfiguration` 和 `@ComponentScan`。它所在的包就是默认扫描起点，所以业务代码要放在它下面的子包里。

## 第一个接口

```java
package com.example.demo.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HelloController {

    @GetMapping("/hello")
    public String hello(@RequestParam(defaultValue = "World") String name) {
        return "Hello, " + name + "!";
    }
}
```

- `@RestController`：控制器，返回值直接作为响应体
- `@GetMapping`：映射 GET 请求
- `@RequestParam`：读取查询参数，`defaultValue` 提供默认值

启动后访问 `http://localhost:8080/hello?name=Spring`，就能看到 `Hello, Spring!`。

```bash
./mvnw spring-boot:run
```

## 配置文件

Spring Boot 默认读取 `src/main/resources/application.yml`（或 `.properties`）：

```yaml
server:
  port: 8080

spring:
  datasource:
    url: jdbc:h2:mem:demo
    username: sa
    password:
  jpa:
    hibernate:
      ddl-auto: update
    show-sql: true
```

几个常用点：

- `server.port` 修改端口
- `spring.profiles.active=dev` 或启动参数 `--spring.profiles.active=dev` 激活环境配置
- 按环境拆分 `application-dev.yml`、`application-prod.yml`，避免把生产配置混在一起
- 敏感信息（数据库密码、密钥）用环境变量注入，不要提交到仓库

## 依赖注入

Spring Boot 的核心用法之一就是依赖注入。推荐**构造器注入**：

```java
@Service
public class PostService {

    private final PostRepository postRepository;

    public PostService(PostRepository postRepository) {
        this.postRepository = postRepository;
    }

    public List<Post> findAll() {
        return postRepository.findAll();
    }
}
```

只有一个构造器时不需要写 `@Autowired`，Spring 会自动注入。相比字段注入，构造器注入依赖关系更明确，也更容易写单元测试。

## 数据访问

先定义一个实体：

```java
package com.example.demo.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

@Entity
public class Post {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String title;

    private String content;

    // getter / setter 省略
}
```

再写一个 Repository 接口，方法都不用实现：

```java
public interface PostRepository extends JpaRepository<Post, Long> {
}
```

`JpaRepository` 已经提供了 `findAll()`、`findById()`、`save()`、`deleteById()` 等常用方法，还能按方法名自动生成查询，比如 `findByTitleContaining(String keyword)`。

在 Controller 里直接用：

```java
@RestController
@RequestMapping("/api/posts")
public class PostController {

    private final PostRepository postRepository;

    public PostController(PostRepository postRepository) {
        this.postRepository = postRepository;
    }

    @GetMapping
    public List<Post> list() {
        return postRepository.findAll();
    }

    @GetMapping("/{id}")
    public Post get(@PathVariable Long id) {
        return postRepository.findById(id).orElseThrow();
    }

    @PostMapping
    public Post create(@RequestBody Post post) {
        return postRepository.save(post);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        postRepository.deleteById(id);
    }
}
```

`@RequestBody` 把 JSON 请求体转成对象，返回值也会自动序列化成 JSON（由 Jackson 完成）。

## 统一异常处理

`findById(id).orElseThrow()` 找不到数据时会抛 `NoSuchElementException`，默认响应是 500。用 `@RestControllerAdvice` 统一处理更合适：

```java
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(NoSuchElementException.class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    public Map<String, String> handleNotFound(NoSuchElementException ex) {
        return Map.of("error", "资源不存在");
    }
}
```

这样所有控制器抛出的同类异常都会返回 404 和统一的 JSON 结构。

## 打包与运行

```bash
./mvnw clean package
java -jar target/demo-0.0.1-SNAPSHOT.jar
```

打出来的是可执行 jar，内嵌 Tomcat，服务器上只要有 Java 运行时就能跑。也可以配合 Docker 部署：

```dockerfile
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY target/demo-0.0.1-SNAPSHOT.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
```

## 测试

Spring Boot 提供了测试支持，常用 `@SpringBootTest` + `@AutoConfigureMockMvc`：

```java
@SpringBootTest
@AutoConfigureMockMvc
class HelloControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void shouldReturnHello() throws Exception {
        mockMvc.perform(get("/hello").param("name", "Spring"))
            .andExpect(status().isOk())
            .andExpect(content().string("Hello, Spring!"));
    }
}
```

只测 Web 层时可以用 `@WebMvcTest`，启动更快。

## 几个常见坑

1. **`ddl-auto: update` 只适合开发**。生产环境用 Flyway 或 Liquibase 管理表结构，避免自动改表。
2. **不要把实体直接当接口的入参和出参**。项目变大后应该用 DTO，避免暴露数据库字段和内部结构。
3. **事务放进 Service 层**。在需要多条写操作的业务方法上加 `@Transactional`，不要散落在 Controller。
4. **注意包扫描范围**。启动类要放在根包，业务代码放在它下面，否则 Bean 扫描不到。
5. **Actuator 端点要保护**。`spring-boot-starter-actuator` 很好用，但生产环境要限制访问并关闭敏感端点。
6. **不要手写一堆版本号**。用 Spring Boot 的依赖管理，Starter 的版本由父 POM 统一控制。

## 小结

Spring Boot 的核心可以概括成一句话：**用 Starter 引入能力，用自动配置减少样板代码，用内嵌服务器简化部署**。上手时先跑通一个 REST 接口，再逐步加入数据库、参数校验、异常处理和测试，比一开始就啃全家桶更有效。
