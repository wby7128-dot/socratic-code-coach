# 启思小答｜苏格拉底式编程教练（阿里云百炼 + 本地离线双引擎版）

复刻「经贸小答」极简对话与「一步」学习记录体验，落实「人是主体、AI 是工具」理念：**通过提示词约束与程序规则校验，显著降低直接代写与提前泄题概率**；必须通过 3 步递进推理与边界验证，才亮起 🟢 通关绿灯并引导写下复盘收获。

---

## 一、安全与防作弊架构亮点
1. **严格判据防乱答**：取消字数通关，连答「哈哈」「不知道」或答非所问绝不会推进进度；单 Bug 体检也必须走满 3 步（定位隐患 → 推导修复 → 边界测试用例验证）。
2. **快捷按钮零剧透**：所有快捷按钮仅提供「给提示 / 换小例子 / 填空框架」，绝不在按钮中泄露答案或代码表达式。
3. **前端零密钥存储**：浏览器不保存任何 API Key，密钥仅存放于服务端 `.env` 或 Cloudflare Pages Secret。
4. **额度与滥用保护**：`/api/chat` 强制执行模型白名单（`qwen-plus` / `qwen-flash` / `qwen-max` / `qwen3-coder-plus` / `kimi-k2.5` / `deepseek-v3`）、`max_tokens: 700` 输出上限、25 秒超时中断、单 IP 限流（15 次/分钟）、并发上限及可选 `ACCESS_TOKEN` 课堂口令。

---

## 二、本地运行与接入阿里云百炼（300 元学生代金券）

1. **获取百炼 API Key**：登录 [阿里云百炼控制台](https://bailian.console.aliyun.com/) → **API-KEY 管理** 创建 `sk-...` Key（具体免费额度与「云工开物」学生代金券抵扣范围以阿里云所选模型、地域、账号优惠状态及实际账单为准）。
2. **配置服务端 `.env`**：复制 `.env.example` 为 `.env` 并填入 `DASHSCOPE_API_KEY`（可选填 `ACCESS_TOKEN` 作为课堂访问口令）。
3. **启动本地服务（零 npm 依赖）**：
   ```bash
   node server.mjs
   ```
   浏览器打开：http://127.0.0.1:8787
4. **运行自动化回归测试**：
   ```bash
   node tests/verify.mjs
   ```

---

## 三、部署到 Cloudflare Pages（注意 Pages Functions 要求）

> ⚠️ **重要说明**：Cloudflare 控制台的 **直接拖拽上传（Direct Upload）不支持部署 `functions/` 目录下的服务端代理**！

请按你的使用模式选择对应部署方式：
- **模式 A（推荐 · 启用阿里云百炼代理）**：
  - **方式 1（Git 集成）**：推送代码到 GitHub/GitLab → Cloudflare Pages 连接仓库部署；
  - **方式 2（Wrangler CLI）**：在项目根目录执行 `npx wrangler pages deploy .`；
  - 然后在 Cloudflare Pages → **Settings → Environment variables** 添加加密 Secret：`DASHSCOPE_API_KEY`（必填）、`DASHSCOPE_MODEL`（可选，如 `qwen-plus` / `kimi-k2.5`）、`ACCESS_TOKEN`（可选，防公网匿名刷额度）。
- **模式 B（纯离线本地引导版）**：若暂不接入百炼 API，直接拖拽静态文件部署也能正常使用内置本地代码诊断与题库引导引擎。
