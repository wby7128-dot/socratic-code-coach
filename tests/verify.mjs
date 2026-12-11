/**
 * 自动化回归测试（零依赖，直接运行: node tests/verify.mjs）
 * 逐条验证评审提出的全部关键问题：
 * 1. 乱答（连答"哈哈"3次 / 超长无关废话）绝不通关；
 * 2. 单 Bug 代码体检不跳过第 3 步；
 * 3. 快捷按钮绝不泄露核心代码或答案；
 * 4. Markdown 遇到 ```c++ / ```c# 不死循环；
 * 5. passed: "false" 字符串绝不当真值；
 * 6. 统一会话恢复上下文（云端故障降级不丢原题）；
 * 7. 模型白名单严格校验。
 */

import assert from "node:assert/strict";
import { SocraticEngine } from "../engine.js";
import { renderMarkdown } from "../markdown.js";
import { TOPICS } from "../knowledge.js";
import { ALLOWED_MODEL_IDS } from "../socratic-prompt.js";

// 1. 通用模式：连答 "哈哈" 三次绝不通关
{
  const e = new SocraticEngine();
  e.reply("怎么写一个贪吃蛇碰撞检测？");
  const r1 = e.reply("哈哈");
  const r2 = e.reply("哈哈哈哈哈哈");
  const r3 = e.reply("哈哈");
  assert.equal(r1.step, 1, "乱答不应推进第 1 步");
  assert.equal(r2.step, 1, "重复字符乱答不应推进");
  assert.equal(r3.passed, false, "连答三次哈哈绝不能亮绿灯");
}

// 2. 题库模式：超长无关废话（无关键词）绝不靠字数通关
{
  const e = new SocraticEngine();
  e.reply("怎么用 Python 判断一个字符串是不是回文？");
  const longNonsense = e.reply("今天天气真不错我中午吃了红烧肉和米饭非常开心但是我还没想好怎么写这道题目");
  assert.equal(longNonsense.step, 1, "超长废话不应靠字数蒙混过关");
  assert.equal(longNonsense.passed, false);

  // 正常回答逐步推进
  const s1 = e.reply("把第1个字母和最后一个字母对比，往中间靠拢");
  assert.equal(s1.step, 2);
  const s2 = e.reply("用切片 s == s[::-1] 判断");
  assert.equal(s2.step, 3);
  const s3 = e.reply("会返回 False，需要先转小写 lower 并去掉空格");
  assert.equal(s3.passed, true, "正确完成 3 步后才亮绿灯");
}

// 3. 单 Bug 代码体检：不跳过第 3 步
{
  const e = new SocraticEngine();
  const singleBugCode = `def avg(nums):\n    return sum(nums) / len(nums)`;
  const r0 = e.reply(singleBugCode);
  assert.equal(r0.step, 1);
  const r1 = e.reply("空列表时除以 0 会报 ZeroDivisionError");
  assert.equal(r1.step, 2);
  const r2 = e.reply("在开头加 if not nums: return 0");
  assert.equal(r2.step, 3, "单 Bug 修复后必须进入第 3 步验证，不能直接跳通关");
  assert.equal(r2.passed, false);
  const r3 = e.reply("正常输入 [2, 4] 预期返回 3，边界输入空列表 [] 预期返回 0");
  assert.equal(r3.passed, true, "完成测试用例验证后才亮绿灯");
}

// 4. 快捷按钮零剧透检查：遍历全部题库 followups，确认不含代码答案
{
  for (const t of TOPICS) {
    for (const s of t.steps) {
      for (const chip of s.followups) {
        assert.equal(
          /(==|!=|\[::-1\]|return\s|mid\s*\+|range\(|a\*\*3|not in)/i.test(chip),
          false,
          `发现剧透按钮: ${t.id} -> ${chip}`
        );
      }
    }
  }
}

// 5. Markdown 代码块遇到 ```c++ / ```c# 绝不死循环
{
  const html = renderMarkdown("看这段：\n```c++\nint main() { return 0; }\n```\n\n```c#\nvar x = 1;\n```");
  assert.ok(html.includes("c++"), "应正常渲染 c++ 语言标签");
  assert.ok(html.includes("c#"), "应正常渲染 c# 语言标签");
}

// 6. 云端降级上下文恢复
{
  const e = new SocraticEngine();
  e.restoreContextIfIdle({
    originalQuestion: "怎么用 Python 判断一个字符串是不是回文？",
    step: 2,
  });
  assert.equal(e.mode, "topic_ladder");
  assert.equal(e.step, 2);
  const res = e.reply("可以用双指针，不相等就返回 False");
  assert.equal(res.step, 3, "降级后应顺着第 2 步继续推进，而不是把回答当新题");
}

// 7. 白名单模型校验
{
  assert.equal(ALLOWED_MODEL_IDS.has("qwen-plus"), true);
  assert.equal(ALLOWED_MODEL_IDS.has("kimi-k2.5"), true);
  assert.equal(ALLOWED_MODEL_IDS.has("expensive-random-model"), false);
}

// 8. 否定句假阳性拦截（"不会报错吧，看着挺正常的" 绝不能推进！）
{
  const e = new SocraticEngine();
  const twoBugCode = `def calc_average(scores):\n    for s in scores:\n        total = 0\n        total += s\n    return total / len(scores)`;
  const r0 = e.reply(twoBugCode);
  assert.equal(r0.step, 1);
  assert.deepEqual(r0.findingProgress, { current: 1, total: 2 }, "多 Bug 首轮应带第 1/2 项进度");
  const fakeOk = e.reply("不会报错吧，看着挺正常的");
  assert.equal(fakeOk.step, 1, "声称不会报错绝不能推进");
  assert.equal(fakeOk.evidenceAccepted, false);
  const fakeOk2 = e.reply("程序一切正常，没有问题");
  assert.equal(fakeOk2.step, 1, "声称一切正常绝不能推进");
}

// 9. Markdown 表格渲染（不变成一串竖线纯文本）
{
  const html = renderMarkdown("| 输入 | 预期 |\n| --- | --- |\n| [] | 0 |");
  assert.ok(html.includes('<table class="md-table">'), "应渲染为 HTML table");
  assert.ok(html.includes("<th>输入</th>"), "应包含表头单元格");
  assert.ok(html.includes("<td>[]</td>"), "应包含数据单元格");
}

console.log("✅ 全部 9 项回归测试通过！");
