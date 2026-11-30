---
title: "拾物馆"
lead: "把旧物照片、物主讲述与胡桃木 3D 收藏柜组合成可分享的数字纪念展。"
description: "拾物馆：WaytoAGI 1024 郑州站优秀作品奖，融合 Next.js、Three.js 3D 展柜与旧物讲述的数字纪念展。"
progress: "获 WaytoAGI「1024 超能 Coding 周末」郑州站优秀作品奖；持续完善真实用户全流程验收。"
short: "3D 数字纪念展 · 1024 优秀作品奖"
category: "AI"
status: "优秀作品奖"
stack: ["Next.js 16", "TypeScript", "Three.js / R3F", "PostgreSQL", "混元 3D"]
evidence: "公开仓库与赛事获奖证书"
visual: "memories-museum"
featured: true
sourceURL: "https://github.com/kumu314/Museum-of-Old-Objects-and-Memories"
relatedURL: "/blog/memories-museum-hackathon-3d-retrospective/"
weight: 2
date: 2026-10-28
---
## 不只是“图片转 3D”，而是保存真实的讲述

许多家庭与个人留下的旧物，珍贵的并不只是外观，而是物主口中关于年代、人物和往事的真实讲述。**拾物馆（Memories Museum）** 诞生于 **WaytoAGI AI 切磋大会「1024 超能 Coding 周末」郑州站**，在两天高强度协作中完成核心原型并获得**优秀作品奖**。

产品围绕「上传照片与讲述 → AI 整理展签草稿 → 混元 3D 生成近似展示模型 → 物主逐件确认入柜 → 发布不可变展馆快照」设计完整闭环，让参观者可以在胡桃木 3D 展柜中旋转检视旧物、阅读展签并播放物主原声。

## 我参与的核心模块

- **六格胡桃木 3D 展柜与运镜交互**：基于 Three.js 与 React Three Fiber 实现内嵌暖光、黄铜铭牌与六格展柜场景，打通 `overview / focusing / inspecting / returning` 四态平滑运镜与动态 GLB 检视。
- **资源约束与降级体验**：针对多模型切换场景做 GLB 加载复用、贴图体积约束、组件卸载释放与 WebGL 异常降级展示，补充浏览器回归测试覆盖异常加载与切换链路。
- **真实优先的产品约束**：落实“AI 仅整理事实、不编造记忆”“确认才发布”“草稿修改不影响已分享的不可变快照”以及默认私有素材与可撤销分享链接机制。

## 技术架构

前端与全栈层基于 **Next.js 16 + 严格模式 TypeScript**，3D 展示使用 **Three.js / React Three Fiber**，数据与迁移基于 **PostgreSQL 18**；文本展签接入 OpenAI 兼容模型接口，图片转 3D 接入腾讯混元 3D 云 API，并对上传素材执行 WebP 重编码与元数据清理。

## 当前边界

- 当前为黑客松获奖后持续演进中的公开原型，尚未对外开放正式生产部署，部分扩展功能仅在演示环境下验证。
- 3D 模型明确标注为基于照片生成的近似展示，核心价值仍以真实照片与物主讲述为准。
- 页面中的 3D 展柜画面为本站重绘的交互示意，完整代码、文档与实施状态请参见[公开仓库](https://github.com/kumu314/Museum-of-Old-Objects-and-Memories)。
