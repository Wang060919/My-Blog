---
title: "EduAgent"
lead: "第十五届中国软件杯 A3 赛题原型，围绕学习画像、课程知识库与学习路径组织个性化资源。"
description: "EduAgent：第十五届中国软件杯 A3 赛题原型，基于 Vue 3、FastAPI 与 ChromaDB 的个性化教学助教。"
progress: "已完成参赛原型开发与代码归档，源码公开于 Gitee。"
short: "中国软件杯 A3 赛题 · 参赛原型"
category: "AI"
status: "竞赛原型"
stack: ["Vue 3", "FastAPI", "MySQL", "ChromaDB", "大模型 API"]
evidence: "Gitee 公开仓库"
visual: "edu-agent"
featured: false
sourceURL: "https://gitee.com/luofengwuqi/edu-agent"
weight: 4
date: 2026-09-15
---
## 围绕课程知识与学习画像组织 AI 助教

在第十五届中国软件杯 A3 赛题中，我们尝试解决通用问答模型“脱离具体课程大纲、缺乏个体薄弱点上下文”的问题，构建了面向教学与自学场景的 **EduAgent** 原型系统。

## 系统设计与实现要点

- **学习画像与路径规划**：结合学习者的作答记录与目标知识点建立基础画像，围绕章节依赖关系生成分阶段学习路径与针对性练习。
- **课程知识库检索增强（RAG）**：基于 **ChromaDB** 向量库组织课程资料与知识点切片，结合 **MySQL** 管理用户与课程元数据，通过 **FastAPI** 编排检索与模型生成链路。
- **前后端分离交互**：前端使用 **Vue 3** 实现课程问答、路径查看与资源生成界面，后端接入讯飞星火大模型服务。

## 当前边界

- 本项目为赛事周期内完成的参赛原型，未做大规模并发压测或长期线上运营。
- 生成的学习建议仍需结合教材与教师指导核对；页面中的路径图谱为系统结构示意。
