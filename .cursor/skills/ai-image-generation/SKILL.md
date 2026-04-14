---
name: ai-image-generation
description: AI图片生成服务。当需要为宠物生成素材（精灵图、头像、场景背景等）时使用此技能。支持文生图和图生图。触发词："生成素材"、"生成图片"、"AI生图"、"文生图"。
---

# AI 图片生成 — 宠物素材生成

## 概述

项目内置了AI图片生成能力，通过 `src/lib/image-gen.ts` 客户端库和 `/api/image-gen` API路由实现。
后端对接社媒图生成 HTTP API。

**接口域名：** 可通过 `IMAGE_GEN_BASE_URL` 环境变量配置，默认 `https://pre-jptao-ai.alibaba-inc.com`

## 项目内使用方式

### 方式一：在服务端代码中直接调用

```typescript
import { generateImage } from '@/lib/image-gen';

const result = await generateImage({
  promptText: '一只可爱的蓝色猫咪精灵，像素风格，透明背景',
  aspectRatio: '1:1',
});
const imageUrl = result.imageUrls?.[0];
```

### 方式二：通过 API 路由

```bash
# 创建任务
curl -X POST /api/image-gen \
  -H 'Content-Type: application/json' \
  -d '{"promptText":"可爱猫咪像素精灵图","aspectRatio":"1:1"}'

# 轮询结果
curl /api/image-gen?taskId=789012
```

## 典型使用场景

1. **宠物精灵图生成** — 根据宠物的 appearance 配置生成对应像素精灵图
2. **探索场景背景** — 为探索目的地生成背景插画
3. **收藏品图标** — 为收集到的物品生成图标
4. **进化特效** — 为进化阶段生成过渡效果图

## Prompt 编写建议

为宠物素材生成时，建议包含：
- 风格描述：像素风 / 扁平风 / 手绘风
- 颜色描述：从宠物的 `appearance.palette` 中提取主色
- 角色描述：体型、耳朵、尾巴等外观特征
- 用途说明：精灵图 / 头像 / 背景

## API 参考

详见 `references/api_reference.md`

## 任务状态流转

PENDING → SUCCESS → PROCESSING → FINISHED / FAIL

轮询间隔建议 10-30 秒。
