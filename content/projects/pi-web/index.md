---
title: "PI WEB"
lead: "面向真实本机与远端工作区的 Coding Agent 网页工作台定制版，维护独立 npm 发行。"
description: "PI WEB 定制版（@wang060919/pi-web）：Coding Agent 网页工作台，支持文件树引用与代理更新检查。"
progress: "已发布独立 npm 发行包 @wang060919/pi-web，持续跟进上游同步与定制体验。"
short: "Agent 网页工作台 · npm 发行"
category: "AI"
status: "npm 发行"
stack: ["TypeScript", "Node.js", "Pi Coding Agent", "Git Worktree", "npm"]
evidence: "公开仓库与 npm 发行包"
visual: "pi-web"
featured: true
sourceURL: "https://github.com/Wang060919/pi-web"
packageURL: "https://www.npmjs.com/package/@wang060919/pi-web"
upstreamURL: "https://github.com/jmfederico/pi-web"
weight: 3
date: 2026-10-24
---
## 让 Coding Agent 留在真实工作区里

当开发工作跨越多个仓库、Git Worktree 或远程主机时，纯终端会话在切换上下文与多任务巡检上并不直观。**PI WEB** 将 Pi Coding Agent 的会话托管在真实工作区中，保留本机工具链、构建缓存与凭证环境，并支持通过浏览器随时查看与接管多条会话。

本项目基于 [上游 PI WEB](https://github.com/jmfederico/pi-web) 进行定制维护，并以独立作用域包 `@wang060919/pi-web` 持续发布至 npm。

## 核心定制与工程改进

- **文件树与会话草稿联动**：扩展侧边文件面板，支持在当前会话草稿中一键插入文件或目录引用，并处理会话切换与异步跳转时的竞态问题，减少手动拼接路径的摩擦。
- **代理网络友好的版本检测**：重构更新检查链路，引入 5 分钟结果缓存、失败后 30 秒退避重试，以及完整的 `HTTP(S)_PROXY` / `NO_PROXY` 代理兼容，补充压缩响应、超时与异常回显测试，显著降低代理环境下的检查误报。
- **独立发行与交付质量门禁**：维护从构建产物校验、`node-pty` 原生模块准备、全局安装冒烟测试到运行时依赖检查的完整 npm 发行流程。

## 安全与使用边界

- PI WEB 面向受信任的个人或团队开发者，并非多租户公网沙箱平台。
- 远程访问须经由可信私网、SSH 隧道或带身份鉴权的反向代理，不应直接暴露于公网。
- 本项目为上游开源方案的定制发行版，基础框架归属上游作者；页面展示为工作台核心交互的重绘示意。
