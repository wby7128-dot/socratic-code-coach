/**
 * 概念交互微实验组件库 (Visual Concept Labs · 零外部依赖)
 * 嵌入苏格拉底引导气泡中，让学生先「动手操作、亲眼看见底层原理」，再回答教练追问。
 * 严格防剧透：只演示底层过程与反例，绝不泄露源码答案。
 */

export const ALLOWED_WIDGETS = new Set([
  "bubble_sort",
  "binary_search",
  "palindrome",
  "fibonacci",
  "zero_division",
  "sql_injection",
]);

export function createConceptWidget(widgetId) {
  if (!ALLOWED_WIDGETS.has(widgetId)) return null;
  switch (widgetId) {
    case "bubble_sort":
      return buildBubbleSortLab();
    case "binary_search":
      return buildBinarySearchLab();
    case "palindrome":
      return buildPalindromeLab();
    case "fibonacci":
      return buildFibonacciLab();
    case "zero_division":
      return buildZeroDivisionLab();
    case "sql_injection":
      return buildSqlInjectionLab();
    default:
      return null;
  }
}

function makeShell(tag, title, subtitle) {
  const wrap = document.createElement("div");
  wrap.className = "concept-lab";

  const head = document.createElement("div");
  head.className = "lab-head";

  const left = document.createElement("div");
  left.className = "lab-title-group";

  const badge = document.createElement("span");
  badge.className = "lab-tag";
  badge.textContent = tag;

  const h = document.createElement("strong");
  h.className = "lab-title";
  h.textContent = title;

  const sub = document.createElement("span");
  sub.className = "lab-sub";
  sub.textContent = subtitle;

  left.appendChild(badge);
  left.appendChild(h);
  head.appendChild(left);
  head.appendChild(sub);
  wrap.appendChild(head);

  const stage = document.createElement("div");
  stage.className = "lab-stage";
  wrap.appendChild(stage);

  const foot = document.createElement("div");
  foot.className = "lab-foot";
  wrap.appendChild(foot);

  return { wrap, stage, foot };
}

/* ==================== 1. 冒泡排序「你来当 CPU」交互决策微实验 ==================== */
function buildBubbleSortLab() {
  const { wrap, stage, foot } = makeShell(
    "互动实验 · 你来当 CPU",
    "冒泡排序 · 第 1 轮两两决策",
    "亲自判断相邻两数该「交换」还是「保持不动」，跑完第 1 轮"
  );

  const initArr = [5, 2, 8, 1];
  let arr = [...initArr];
  let j = 0;
  let phase = "compare"; // 'compare' | 'done'
  let mistakes = 0;
  let feedbackText = "";
  let feedbackKind = ""; // '' | 'ok' | 'err'

  const barsRow = document.createElement("div");
  barsRow.className = "lab-bars";
  const statusLine = document.createElement("div");
  statusLine.className = "lab-caption";
  stage.appendChild(barsRow);
  stage.appendChild(statusLine);

  const swapBtn = document.createElement("button");
  swapBtn.type = "button";
  swapBtn.className = "lab-btn primary";
  swapBtn.textContent = "交换位置";

  const keepBtn = document.createElement("button");
  keepBtn.type = "button";
  keepBtn.className = "lab-btn";
  keepBtn.textContent = "保持不动";

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "lab-btn";
  resetBtn.textContent = "重置";

  foot.appendChild(swapBtn);
  foot.appendChild(keepBtn);
  foot.appendChild(resetBtn);

  const triggerShake = () => {
    barsRow.classList.remove("lab-shake");
    void barsRow.offsetWidth;
    barsRow.classList.add("lab-shake");
  };

  const render = () => {
    barsRow.innerHTML = "";
    arr.forEach((val, idx) => {
      const col = document.createElement("div");
      col.className = "lab-bar-col";
      if (phase !== "done" && (idx === j || idx === j + 1)) {
        col.classList.add("comparing");
      }
      if (phase === "done" && idx === arr.length - 1) {
        col.classList.add("settled");
      }

      const bar = document.createElement("div");
      bar.className = "lab-bar";
      bar.style.height = `${24 + val * 11}px`;
      bar.textContent = String(val);

      const indexTag = document.createElement("span");
      indexTag.className = "lab-idx";
      indexTag.textContent = `[${idx}]`;

      col.appendChild(bar);
      col.appendChild(indexTag);
      barsRow.appendChild(col);
    });

    statusLine.className = "lab-caption" + (feedbackKind ? ` ${feedbackKind}` : "");
    if (phase === "done") {
      const perfect = mistakes === 0 ? "（全部一次判断正确！）" : `（共纠偏 ${mistakes} 次）`;
      statusLine.textContent = `第 1 轮跑通${perfect}看看最右端下标 [${arr.length - 1}] 落定了谁？`;
      swapBtn.disabled = true;
      keepBtn.disabled = true;
    } else {
      const a = arr[j];
      const b = arr[j + 1];
      statusLine.textContent =
        feedbackText || `正在比较 arr[${j}] = ${a} 与 arr[${j + 1}] = ${b}（目标从小到大）：该怎么操作？`;
      swapBtn.disabled = false;
      keepBtn.disabled = false;
    }
  };

  const decide = (userWantsSwap) => {
    if (phase === "done") return;
    const a = arr[j];
    const b = arr[j + 1];
    const shouldSwap = a > b;

    if (userWantsSwap !== shouldSwap) {
      mistakes += 1;
      feedbackKind = "err";
      feedbackText = shouldSwap
        ? `再看一眼：${a} > ${b}（前大后小），如果保持不动，大数就浮不到右边去啦！`
        : `再看一眼：${a} < ${b} 已经是从小到大，交换反而会打乱顺序哦！`;
      triggerShake();
      render();
      return;
    }

    if (shouldSwap) {
      [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
    }
    feedbackKind = "ok";
    feedbackText = shouldSwap
      ? `判断正确：${a} > ${b}，已交换并向右推进一步！`
      : `判断正确：${a} <= ${b}，保持不动并继续向右！`;
    j += 1;
    if (j >= arr.length - 1) {
      phase = "done";
    }
    render();
  };

  swapBtn.addEventListener("click", () => decide(true));
  keepBtn.addEventListener("click", () => decide(false));
  resetBtn.addEventListener("click", () => {
    arr = [...initArr];
    j = 0;
    phase = "compare";
    mistakes = 0;
    feedbackText = "";
    feedbackKind = "";
    render();
  });

  render();
  return wrap;
}

/* ==================== 2. 二分查找指针缩区间微实验 ==================== */
function buildBinarySearchLab() {
  const { wrap, stage, foot } = makeShell(
    "交互实验",
    "二分查找 · 区间折半演示",
    "目标值 target = 23，观察 L / M / R 怎么砍掉一半"
  );

  const nums = [2, 5, 8, 12, 16, 23, 38, 56, 72];
  const target = 23;
  let left = 0;
  let right = nums.length - 1;
  let found = false;

  const cellsRow = document.createElement("div");
  cellsRow.className = "lab-cells";
  const caption = document.createElement("div");
  caption.className = "lab-caption";
  stage.appendChild(cellsRow);
  stage.appendChild(caption);

  const stepBtn = document.createElement("button");
  stepBtn.type = "button";
  stepBtn.className = "lab-btn primary";
  stepBtn.textContent = "执行一步折半";

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "lab-btn";
  resetBtn.textContent = "重置";

  foot.appendChild(stepBtn);
  foot.appendChild(resetBtn);

  const render = () => {
    const mid = Math.floor((left + right) / 2);
    cellsRow.innerHTML = "";
    nums.forEach((val, idx) => {
      const cell = document.createElement("div");
      cell.className = "lab-cell";
      if (idx < left || idx > right) cell.classList.add("dimmed");
      if (idx === mid) cell.classList.add(found ? "settled" : "comparing");

      const ptrs = [];
      if (idx === left) ptrs.push("L");
      if (idx === mid) ptrs.push("M");
      if (idx === right) ptrs.push("R");

      const valEl = document.createElement("span");
      valEl.className = "lab-cell-val";
      valEl.textContent = String(val);

      const ptrEl = document.createElement("span");
      ptrEl.className = "lab-cell-ptr";
      ptrEl.textContent = ptrs.join("/") || "\u00A0";

      cell.appendChild(valEl);
      cell.appendChild(ptrEl);
      cellsRow.appendChild(cell);
    });

    if (found) {
      caption.textContent = `命中！nums[${mid}] == ${target}，只用了极少次比较就锁定目标。`;
      stepBtn.disabled = true;
    } else if (nums[mid] === target) {
      caption.textContent = `中点 nums[${mid}] = ${nums[mid]}，刚好等于目标 ${target}！`;
      stepBtn.textContent = "确认命中";
      stepBtn.disabled = false;
    } else if (nums[mid] < target) {
      caption.textContent = `中点 nums[${mid}]=${nums[mid]} < ${target}：左半边全比目标小，准备整体砍掉`;
      stepBtn.textContent = "砍掉左半边 (L = M + 1)";
      stepBtn.disabled = false;
    } else {
      caption.textContent = `中点 nums[${mid}]=${nums[mid]} > ${target}：右半边全比目标大，准备整体砍掉`;
      stepBtn.textContent = "砍掉右半边 (R = M - 1)";
      stepBtn.disabled = false;
    }
  };

  stepBtn.addEventListener("click", () => {
    if (found) return;
    const mid = Math.floor((left + right) / 2);
    if (nums[mid] === target) {
      found = true;
    } else if (nums[mid] < target) {
      left = mid + 1;
    } else {
      right = mid - 1;
    }
    render();
  });

  resetBtn.addEventListener("click", () => {
    left = 0;
    right = nums.length - 1;
    found = false;
    render();
  });

  render();
  return wrap;
}

/* ==================== 3. 回文双指针微实验 ==================== */
function buildPalindromeLab() {
  const { wrap, stage, foot } = makeShell(
    "交互实验",
    "回文判断 · 首尾双指针配对",
    "切换单词并单步对比，观察指针怎么向中间靠拢"
  );

  const words = ["level", "hello"];
  let wordIdx = 0;
  let left = 0;
  let right = words[0].length - 1;
  let status = "running"; // 'running' | 'pass' | 'fail'

  const cellsRow = document.createElement("div");
  cellsRow.className = "lab-cells";
  const caption = document.createElement("div");
  caption.className = "lab-caption";
  stage.appendChild(cellsRow);
  stage.appendChild(caption);

  const stepBtn = document.createElement("button");
  stepBtn.type = "button";
  stepBtn.className = "lab-btn primary";
  stepBtn.textContent = "对比当前 L 与 R";

  const switchBtn = document.createElement("button");
  switchBtn.type = "button";
  switchBtn.className = "lab-btn";
  switchBtn.textContent = "换词：hello";

  foot.appendChild(stepBtn);
  foot.appendChild(switchBtn);

  const render = () => {
    const word = words[wordIdx];
    cellsRow.innerHTML = "";
    [...word].forEach((ch, idx) => {
      const cell = document.createElement("div");
      cell.className = "lab-cell";
      if (idx === left || idx === right) {
        cell.classList.add(status === "fail" ? "danger" : status === "pass" ? "settled" : "comparing");
      } else if (idx < left || idx > right) {
        cell.classList.add("settled");
      }

      const ptrs = [];
      if (idx === left) ptrs.push("L");
      if (idx === right) ptrs.push("R");

      const valEl = document.createElement("span");
      valEl.className = "lab-cell-val";
      valEl.textContent = ch;

      const ptrEl = document.createElement("span");
      ptrEl.className = "lab-cell-ptr";
      ptrEl.textContent = ptrs.join("/") || "\u00A0";

      cell.appendChild(valEl);
      cell.appendChild(ptrEl);
      cellsRow.appendChild(cell);
    });

    if (status === "pass") {
      caption.textContent = `"${word}" 所有对称位置全部匹配，判定为回文！`;
      stepBtn.disabled = true;
    } else if (status === "fail") {
      caption.textContent = `发现不等：'${word[left]}' != '${word[right]}'，立刻可判定不是回文！`;
      stepBtn.disabled = true;
    } else {
      caption.textContent = `准备对比左边 [${left}]='${word[left]}' 与右边 [${right}]='${word[right]}'`;
      stepBtn.disabled = false;
    }
  };

  stepBtn.addEventListener("click", () => {
    if (status !== "running") return;
    const word = words[wordIdx];
    if (word[left] !== word[right]) {
      status = "fail";
    } else if (left + 1 >= right - 1) {
      left = Math.min(left + 1, right);
      right = Math.max(right - 1, left);
      status = "pass";
    } else {
      left += 1;
      right -= 1;
    }
    render();
  });

  switchBtn.addEventListener("click", () => {
    wordIdx = (wordIdx + 1) % words.length;
    left = 0;
    right = words[wordIdx].length - 1;
    status = "running";
    switchBtn.textContent = `换词：${words[(wordIdx + 1) % words.length]}`;
    render();
  });

  render();
  return wrap;
}

/* ==================== 4. 斐波那契递归树展开微实验 ==================== */
function buildFibonacciLab() {
  const { wrap, stage, foot } = makeShell(
    "交互实验",
    "递归调用树 · 观察重复计算",
    "逐层展开 fib(4)，数一数哪些节点被算了两次"
  );

  let depth = 1; // 1 -> 2 -> 3
  const treeBox = document.createElement("div");
  treeBox.className = "lab-tree";
  const caption = document.createElement("div");
  caption.className = "lab-caption";
  stage.appendChild(treeBox);
  stage.appendChild(caption);

  const expandBtn = document.createElement("button");
  expandBtn.type = "button";
  expandBtn.className = "lab-btn primary";
  expandBtn.textContent = "展开下一层调用";

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "lab-btn";
  resetBtn.textContent = "收起";

  foot.appendChild(expandBtn);
  foot.appendChild(resetBtn);

  const render = () => {
    const levels = [
      `<div class="tree-row"><span class="tree-node root">fib(4)</span></div>`,
      `<div class="tree-row"><span class="tree-node">fib(3)</span><span class="tree-node dup">fib(2)</span></div>`,
      `<div class="tree-row"><span class="tree-node dup">fib(2)</span><span class="tree-node base">fib(1)</span><span class="tree-spacer"></span><span class="tree-node base">返回 1</span></div>`,
    ];
    treeBox.innerHTML = levels.slice(0, depth).join("");
    if (depth === 1) {
      caption.textContent = "起点：调用 fib(4)，点击按钮看看它拆出哪两个子任务";
      expandBtn.disabled = false;
    } else if (depth === 2) {
      caption.textContent = "第 1 层拆分：fib(4) = fib(3) + fib(2)，继续展开左边的 fib(3)";
      expandBtn.disabled = false;
    } else {
      caption.textContent = "注意虚线高亮的节点：fib(2) 在不同分支里被重复算了 2 次！";
      expandBtn.disabled = true;
    }
  };

  expandBtn.addEventListener("click", () => {
    if (depth < 3) depth += 1;
    render();
  });
  resetBtn.addEventListener("click", () => {
    depth = 1;
    render();
  });

  render();
  return wrap;
}

/* ==================== 5. 除零风险交互沙盒 ==================== */
function buildZeroDivisionLab() {
  const { wrap, stage, foot } = makeShell(
    "边界沙盒",
    "输入压力测试 · 正常数据 vs 空列表",
    "点击下方两组输入，观察除法执行结果差异"
  );

  const output = document.createElement("div");
  output.className = "lab-sandbox-out";
  output.textContent = "点击下方按钮喂入测试数据…";
  stage.appendChild(output);

  const normalBtn = document.createElement("button");
  normalBtn.type = "button";
  normalBtn.className = "lab-btn";
  normalBtn.textContent = "喂入 [80, 90, 100]";

  const emptyBtn = document.createElement("button");
  emptyBtn.type = "button";
  emptyBtn.className = "lab-btn primary";
  emptyBtn.textContent = "喂入空列表 []";

  foot.appendChild(normalBtn);
  foot.appendChild(emptyBtn);

  normalBtn.addEventListener("click", () => {
    output.className = "lab-sandbox-out ok";
    output.textContent = "len(scores) = 3  ->  270 / 3 = 90.0（正常返回）";
  });
  emptyBtn.addEventListener("click", () => {
    output.className = "lab-sandbox-out danger";
    output.textContent = "len(scores) = 0  ->  0 / 0  ->  ZeroDivisionError: division by zero!";
  });

  return wrap;
}

/* ==================== 6. SQL 注入字符串拼接沙盒 ==================== */
function buildSqlInjectionLab() {
  const { wrap, stage, foot } = makeShell(
    "安全沙盒",
    "SQL 拼接透视 · 正常输入 vs 注入输入",
    "对比用户输入如何直接改写 WHERE 条件"
  );

  const output = document.createElement("div");
  output.className = "lab-sandbox-out";
  output.textContent = "点击下方按钮观察拼接后的 SQL 语句…";
  stage.appendChild(output);

  const normalBtn = document.createElement("button");
  normalBtn.type = "button";
  normalBtn.className = "lab-btn";
  normalBtn.textContent = "输入: alice";

  const injectBtn = document.createElement("button");
  injectBtn.type = "button";
  injectBtn.className = "lab-btn primary";
  injectBtn.textContent = "输入: admin' OR '1'='1";

  foot.appendChild(normalBtn);
  foot.appendChild(injectBtn);

  normalBtn.addEventListener("click", () => {
    output.className = "lab-sandbox-out ok";
    output.textContent = "SELECT * FROM users WHERE username = 'alice' AND password = '***'";
  });
  injectBtn.addEventListener("click", () => {
    output.className = "lab-sandbox-out danger";
    output.textContent =
      "SELECT * FROM users WHERE username = 'admin' OR '1'='1' -- 恒成立，绕过校验！";
  });

  return wrap;
}

/* ==================== 7. 任意粘贴代码自动执行流程图（零依赖纯本地解析） ==================== */
export function createCodeFlowchartWidget(rawCode, suspectLineNo = null) {
  const fenced = rawCode.match(/```(?:\w*)\r?\n([\s\S]*?)```/);
  const code = (fenced ? fenced[1] : rawCode).trim();
  const lines = code.split(/\r?\n/);
  const nodes = [];

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) return;
    const lineNo = idx + 1;
    const isSuspect = suspectLineNo === lineNo;
    let kind = "step";
    let label = `L${lineNo} · ${line.length > 34 ? `${line.slice(0, 34)}…` : line}`;

    if (/^(def |function |int |void |public )/.test(line)) {
      kind = "start";
      label = `入口 L${lineNo} · ${line.replace(/[:{]\s*$/, "")}`;
    } else if (/^(for |while )/.test(line)) {
      kind = "loop";
      label = `循环 L${lineNo} · ${line.replace(/[:{]\s*$/, "")}`;
    } else if (/^(if |elif |else)/.test(line)) {
      kind = "branch";
      label = `分支 L${lineNo} · ${line.replace(/[:{]\s*$/, "")}`;
    } else if (/^(return\b|print\(|console\.log)/.test(line)) {
      kind = "end";
      label = `输出/返回 L${lineNo} · ${line.length > 32 ? `${line.slice(0, 32)}…` : line}`;
    }

    if (nodes.length < 7) {
      nodes.push({ kind, label, lineNo, isSuspect });
    }
  });

  if (nodes.length < 2) return null;

  const { wrap, stage, foot } = makeShell(
    "代码结构透视",
    "自动执行流程图（不剧透答案）",
    "点击下方节点可逐行追踪程序执行走向"
  );

  const flowList = document.createElement("div");
  flowList.className = "flow-list";
  const caption = document.createElement("div");
  caption.className = "lab-caption";
  caption.textContent = "已提取关键执行节点，点击任意节点聚焦观察";

  nodes.forEach((n, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `flow-node kind-${n.kind}${n.isSuspect ? " suspect" : ""}`;
    btn.textContent = n.label + (n.isSuspect ? "  [重点观察]" : "");
    btn.addEventListener("click", () => {
      flowList.querySelectorAll(".flow-node").forEach((el) => el.classList.remove("selected"));
      btn.classList.add("selected");
      caption.textContent = n.isSuspect
        ? `聚焦第 ${n.lineNo} 行：试着代入极端输入（如空值/0/越界），看看这一行会发生什么？`
        : `正在追踪第 ${n.lineNo} 行（${n.kind === "loop" ? "循环体重复执行" : n.kind === "branch" ? "条件分支判定" : "顺序执行"}）`;
    });
    flowList.appendChild(btn);

    if (idx < nodes.length - 1) {
      const arrow = document.createElement("div");
      arrow.className = "flow-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "↓";
      flowList.appendChild(arrow);
    }
  });

  stage.appendChild(flowList);
  stage.appendChild(caption);
  foot.remove();
  return wrap;
}
