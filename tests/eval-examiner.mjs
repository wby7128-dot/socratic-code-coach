/**
 * Promptfoo 风格考官出题与通关路径自动化评测套件（零依赖：node tests/eval-examiner.mjs）
 * 覆盖：
 * 1. 冒泡排序下标口径测试（i 从 0 开始答 n - 1 - i、i 从 1 开始答 n - i 均判对，答“还要比较末尾 8”必判错）；
 * 2. 冒泡排序 & 二分查找两条完整 3 步通关路径；
 * 3. 题干防剧透静态审计（确认题干中不把最终答案表达式当作格式示例泄露）；
 * 4. 多 Bug 完整闭环（含 1:20 主动装傻“不会报错吧，看着挺正常的”拒放行）。
 */

import assert from "node:assert/strict";
import { SocraticEngine } from "../engine.js";
import { TOPICS } from "../knowledge.js";

let passedCount = 0;
function evalCase(name, fn) {
  fn();
  passedCount += 1;
  console.log(`  ✓ ${name}`);
}

console.log("Running Promptfoo-style Examiner Evals...");

// 1. 冒泡排序：已完成 i 趟后的下一趟（0-based: n - 1 - i）通关路径
evalCase("bubble-sort-0-based-n-minus-1-minus-i", () => {
  const e = new SocraticEngine();
  assert.equal(e.reply("教我冒泡排序").step, 1);
  assert.equal(e.reply("最大的数 8 会浮到最右边").step, 2);
  // 错误主张：还要比较末尾 8 -> 必须拦截！
  const wrong = e.reply("下一趟仍然需要比较末尾已经归位的 8");
  assert.equal(wrong.step, 2, "声称还要比较末尾 8 绝不能推进");
  assert.equal(wrong.evidenceAccepted, false);
  // 0-based 正确表达式 n - 1 - i -> 推进第 3 步
  const ok0 = e.reply("不用比了，i 从 0 开始的话内层上限是 n - 1 - i");
  assert.equal(ok0.step, 3);
  const done = e.reply("如果一整轮没发生交换就 break 提前结束");
  assert.equal(done.passed, true);
});

// 2. 冒泡排序：第 i 趟（1-based: n - i）同样被认可通关
evalCase("bubble-sort-1-based-n-minus-i", () => {
  const e = new SocraticEngine();
  e.reply("教我冒泡排序");
  e.reply("8 浮到最后");
  const ok1 = e.reply("第 i 趟（i 从 1 开始）只需要比较到 n - i 即可");
  assert.equal(ok1.step, 3, "1-based 口径答 n - i 必须被接受");
  assert.equal(e.reply("用 swapped 标记，没交换就 break").passed, true);
});

// 3. 二分查找完整 3 步通关路径
evalCase("binary-search-full-3-step-path", () => {
  const e = new SocraticEngine();
  const s1 = e.reply("怎么写二分查找？一步步引导我");
  assert.equal(s1.step, 1);
  assert.equal(s1.widget, "binary_search");
  assert.equal(e.reply("数组必须是有序的").step, 2);
  assert.equal(e.reply("目标在右侧，更新 left = mid + 1，排除已经查过的 mid").step, 3);
  assert.equal(e.reply("不带等号会漏查只剩 1 个元素的情况").passed, true);
});

// 4. 题干防剧透静态审计：冒泡排序第 2 步题干不得直接包含 "n - 1 - i" 作为格式示例
evalCase("no-answer-leak-in-question-stems", () => {
  const bubble = TOPICS.find((t) => t.id === "bubble_sort");
  assert.ok(bubble, "bubble_sort topic should exist");
  assert.equal(
    bubble.steps[1].prompt.includes("n - 1 - i"),
    false,
    "冒泡排序第 2 步题干不应直接泄露 n - 1 - i"
  );
  const pal = TOPICS.find((t) => t.id === "palindrome");
  assert.equal(
    pal.steps[1].prompt.includes("s[::-1]"),
    false,
    "回文第 2 步题干不应直接泄露 s[::-1]"
  );
});

// 5. 多 Bug 完整演示脚本（含 1:20 装傻拒绝 -> 第 1 项 3 步 -> 第 2 项 3 步 -> 最终绿灯）
evalCase("multi-bug-demo-script-end-to-end", () => {
  const e = new SocraticEngine();
  const code = `def calc_average(scores):\n    for s in scores:\n        total = 0\n        total += s\n    return total / len(scores)`;
  const r0 = e.reply(code);
  assert.equal(r0.step, 1);
  assert.deepEqual(r0.findingProgress, { current: 1, total: 2 });

  // 1:20 主动装傻
  assert.equal(e.reply("不会报错吧，看着挺正常的").step, 1);

  // 第 1 项：除零
  assert.equal(e.reply("空列表时除以 0 会报 ZeroDivisionError").step, 2);
  assert.equal(e.reply("开头加 if not scores: return 0").step, 3);
  const toSecond = e.reply("正常输入 [80, 90] 预期 85，空列表 [] 预期返回 0");
  assert.equal(toSecond.passed, false, "只核验完第 1 项绝不能亮绿灯");
  assert.deepEqual(toSecond.findingProgress, { current: 2, total: 2 });

  // 第 2 项：循环内清零 total = 0
  assert.equal(e.reply("每轮循环都把 total 清零了，前面加的都丢了").step, 2);
  assert.equal(e.reply("把 total = 0 移到 for 循环外面").step, 3);
  const finalPass = e.reply("正常输入 [10, 20, 30] 预期返回 20，空列表 [] 预期返回 0");
  assert.equal(finalPass.passed, true, "两项隐患全部核验后才亮绿灯");
});

console.log(`✅ 全部 ${passedCount} 项考官评测用例通过！`);
