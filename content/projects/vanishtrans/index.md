---
title: "VanishTrans"
lead: "轻量级 Windows AI 翻译工具，打通划词、原位替换、截图 OCR 与悬浮岛交互。"
description: "VanishTrans：基于 Tauri 2、Rust 与 React 的 Windows AI 翻译工具，支持划词、OCR 与流式隔离。"
progress: "已发布至 v0.1.6 安装包，含 364 项前端与 235 项 Rust 自动化测试通过。"
short: "Windows AI 翻译工具 · v0.1.6"
category: "软件"
status: "开源发布"
stack: ["Tauri 2", "Rust", "React", "TypeScript", "SQLite"]
evidence: "公开仓库与 v0.1.6 发布记录"
visual: "vanishtrans"
featured: true
sourceURL: "https://github.com/Wang060919/VanishTrans"
relatedURL: "/blog/ai-assisted-development-best-practices/"
weight: 1
date: 2026-11-10
---
## 从阅读中的一个小问题开始

在阅读外文文档、论文或代码注释时，翻译不应成为打断思路的额外步骤。VanishTrans 围绕 Windows 桌面的高频阅读与写作场景，把翻译能力做到“随选随译、用完即退”。

## 核心桌面翻译体验

项目覆盖了完整的桌面端翻译闭环，源码与安装包均在 [GitHub Releases](https://github.com/Wang060919/VanishTrans) 公开：

- **三类全局快捷入口**：`Alt+Q` 划词浮窗翻译、`Alt+R` 选中文本原位替换、`Alt+W` 截图 OCR 识别并翻译，同时支持 `.txt` / `.srt` / `.json` 文件拖拽翻译。
- **桌面悬浮交互**：提供常驻桌面的轻量悬浮翻译球与灵动岛式状态反馈，自动避让屏幕边缘，支持剪贴板监听与窗口置顶。
- **开放模型接入与本地记忆**：兼容 OpenAI Chat Completions 协议（可接入主流云端或本地模型），内置 SQLite 翻译记忆（精确命中直接跳过 API 请求）、自定义术语表、翻译历史及 Windows 凭据管理器密钥存储。

## 工程难点与稳定性加固

在持续迭代至 `v0.1.6` 的过程中，重点解决了桌面端高频并发与交互状态管理问题：

- **多窗口流式竞态隔离**：重构 SSE 流式翻译请求生命周期，引入会话状态与请求序号隔离并发，统一处理流式分片、主动取消、原位回退与迟到响应，避免旧结果覆盖当前译文。
- **翻译记忆与术语表稳定性**：使用 SQLite 与配置指纹隔离不同模型/术语配置下的翻译记忆；为动态术语表行采用稳定行标识，解决连续编辑时的输入框失焦问题。
- **自动化测试护栏**：`v0.1.6` 发布记录包含 **364 项前端测试** 与 **235 项 Rust 后端测试** 全部通过。跨端重构方法也整理在了博客文章[《AI 辅助研发与架构重构实战》](/blog/ai-assisted-development-best-practices/)中。

## 当前边界

- 面向 Windows 桌面端（基于 Tauri 2 + Windows 原生 OCR/IPC），暂不承诺其他操作系统兼容性。
- 翻译效果与响应速度取决于用户所配置的模型服务及网络条件。
- 本页展示的界面为网站专门重绘的交互示意，完整运行界面与安装包请以公开仓库为准。
