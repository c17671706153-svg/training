<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# TMS - Smart Training Management System

[![Live Demo](https://img.shields.io/badge/Live-Demo-blue?style=for-the-badge&logo=github)](https://c17671706153-svg.github.io/tms/)
[![Sync with AI Studio](https://img.shields.io/badge/Sync-with_AI_Studio-orange?style=for-the-badge&logo=googlecloud)](https://ai.studio/apps/drive/1fyMkulgZfILABtZDKEMdtPojnTzDnT64)

> [!IMPORTANT]
> To ensure AI Studio is identical to the local version, please **Connect to GitHub** in the AI Studio settings and point it to: `https://github.com/c17671706153-svg/tms.git` (main branch).

## Links
- **GitHub Repository**: [c17671706153-svg/tms](https://github.com/c17671706153-svg/tms)
- **Live Version (GitHub Pages)**: [https://c17671706153-svg.github.io/tms/](https://c17671706153-svg.github.io/tms/)
- **Old AI Studio Link**: [View in AI Studio](https://ai.studio/apps/drive/1fyMkulgZfILABtZDKEMdtPojnTzDnT64)

## Run Locally

**Prerequisites:**  Node.js

### 设置步骤

1. **安装依赖:**
   ```bash
   npm install
   ```

2. **配置 Big Model API:**
   
   在项目根目录创建 `.env` 文件，添加您的 Big Model API 配置:
   ```env
   # Big Model API 配置
   BIG_MODEL_API_KEY=your_big_model_api_key_here
   BIG_MODEL_API_URL=https://api.example.com/v1/chat/completions
   BIG_MODEL_MODEL=your_model_name
   
   # 服务器配置
   PORT=3001
   VITE_API_URL=http://localhost:3001
   
   # 可选：自定义请求头（JSON 格式字符串）
   # BIG_MODEL_API_HEADERS={"X-Custom-Header": "value"}
   ```
   
   **配置说明：**
   - `BIG_MODEL_API_KEY`: 您的 Big Model API 密钥
   - `BIG_MODEL_API_URL`: Big Model API 的完整端点 URL（例如：`https://api.example.com/v1/chat/completions`）
   - `BIG_MODEL_MODEL`: 要使用的模型名称（例如：`gpt-4`, `claude-3`, `qwen-plus` 等）
   - `BIG_MODEL_API_HEADERS`: 可选，如果需要额外的请求头，以 JSON 格式字符串提供

3. **运行应用:**
   
   **方式一：同时运行前端和后端（推荐）**
   ```bash
   npm run dev:all
   ```
   
   **方式二：分别运行**
   ```bash
   # 终端 1: 启动后端服务器
   npm run dev:server
   
   # 终端 2: 启动前端开发服务器
   npm run dev
   ```

4. **访问应用:**
   - 前端: http://localhost:3000
   - 后端 API: http://localhost:3001

### 项目结构

- `server/index.js` - 后端服务器（Express），处理所有 Big Model API 调用
- `services/geminiService.ts` - 前端服务，通过 HTTP 请求调用后端 API
- API Key 现在安全地存储在后端，不会暴露在前端代码中

### Big Model API 兼容性

后端已配置为支持标准的 REST API 格式，兼容大多数 Big Model 服务：
- OpenAI 兼容格式
- 通义千问、文心一言等国内服务
- 其他支持标准 HTTP API 的 AI 服务

API 请求格式：
```json
{
  "model": "模型名称",
  "messages": [
    {"role": "user", "content": "用户消息"}
  ],
  "temperature": 0.7
}
```

响应格式支持：
- `response.data.choices[0].message.content`
- `response.data.content`
- `response.data.text`
- 纯文本响应
