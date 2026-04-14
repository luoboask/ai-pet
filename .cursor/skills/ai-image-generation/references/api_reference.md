# AI 图片生成 API 详细参考

## 基础信息

| 项目 | 说明 |
|------|------|
| 基础路径 | `/internal/gen/image`, `/internal/social-media/image` |
| Content-Type | `application/json` |
| 接口域名 | `https://pre-jptao-ai.alibaba-inc.com/` |

---

## 1. 创建社媒图生成任务

**接口路径:** `POST /internal/gen/image/generate`

**接口描述:** 为前端页面提供的 HTTP 接口，用于创建社媒图生成任务。

### 请求参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| promptText | String | 是 | 社媒推文内容 |
| inputImageUrls | List\<String\> | 否 | 商品图片URL列表 |
| bizId | String | 否 | 业务唯一ID，用于日志追踪，不提供会自动生成 |
| aspectRatio | String | 否 | 图片宽高比，可选值：1:1、2:3、3:2、3:4、4:3、4:5、5:4、9:16、16:9、21:9 |

### SocialMediaImageResponse 字段

| 参数名 | 类型 | 描述 |
|--------|------|------|
| taskId | String | 任务ID |
| status | TaskStatusEnum | 任务状态 |
| message | String | 提示信息 |

### 响应示例

**成功:**

```json
{
  "success": true,
  "errorMsg": null,
  "data": {
    "taskId": "789012",
    "status": "PENDING",
    "message": "任务创建成功，正在处理中"
  }
}
```

**失败:**

```json
{
  "success": false,
  "errorMsg": "推文内容不能为空",
  "data": null
}
```

---

## 2. 查询社媒图任务结果

**接口路径:** `GET /internal/gen/image/task/{taskId}`

**接口描述:** 通过任务ID查询任务执行状态和生成结果。

### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| taskId | Long | 是 | 任务ID |

### SocialMediaImageTaskResult 字段

| 参数名 | 类型 | 描述 |
|--------|------|------|
| taskId | Long | 任务ID |
| status | TaskStatusEnum | 任务状态 |
| genImagePrompts | List\<String\> | 生成的图片提示词列表 |
| imageUrls | List\<String\> | 生成的图片URL列表 |
| failReason | String | 失败原因（仅当status为FAIL时有值） |
| createTime | String | 任务创建时间 |
| updateTime | String | 任务更新时间 |

### 响应示例

**成功:**

```json
{
  "success": true,
  "errorMsg": null,
  "data": {
    "taskId": 789012,
    "status": "SUCCESS",
    "genImagePrompts": [
      "A fashionable spring outfit with high-quality fabrics...",
      "Modern casual style featuring breathable materials..."
    ],
    "imageUrls": [
      "https://img.alicdn.com/generated1.jpg",
      "https://img.alicdn.com/generated2.jpg"
    ],
    "failReason": null,
    "createTime": "2026-04-13 10:00:00",
    "updateTime": "2026-04-13 10:05:30"
  }
}
```

**失败-任务不存在:**

```json
{
  "success": false,
  "errorMsg": "任务不存在",
  "data": null
}
```

---

## 任务状态说明

| 状态 | 描述 |
|------|------|
| PENDING | 待生成Prompt |
| SUCCESS | Prompt生成成功，等待生图 |
| PROCESSING | 生图中 |
| FINISHED | 全部完成 |
| FAIL | 失败 |

---

## 使用流程

1. **创建任务**：调用 `POST /internal/gen/image/generate` 创建任务，获取 taskId
2. **轮询查询**：调用 `GET /internal/gen/image/task/{taskId}` 查询任务状态
   - status=PENDING/SUCCESS/PROCESSING：继续等待
   - status=FINISHED：任务完成，获取 imageUrls
   - status=FAIL：任务失败，查看 failReason

建议轮询间隔：10-30秒
