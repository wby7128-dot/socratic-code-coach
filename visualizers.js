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

export function createConceptWidget(widgetId, options = {}) {
  if (!ALLOWED_WIDGETS.has(widgetId)) return null;
  switch (widgetId) {
    case "bubble_sort":
      return buildBubbleSortLab(options);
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

/* ==================== 1. 冒泡排序「你来当 CPU」物理换位 + 实时代码同步实验台 ==================== */
function buildBubbleSortLab(options = {}) {
  const { isHero = false, onStartCoach = null } = options;
  const { wrap, stage, foot } = makeShell(
    isHero ? "首屏互动实验台 · 零等待直接上手" : "互动实验 · 你来当 CPU",
    "冒泡排序 · 第 1 轮两两决策",
    "亲自选「交换」或「保持原位」，观察右侧代码如何与你的操作逐行对应"
  );
  if (isHero) wrap.classList.add("hero-lab");

  const initItems = [
    { id: "n5", val: 5 },
    { id: "n2", val: 2 },
    { id: "n8", val: 8 },
    { id: "n1", val: 1 },
  ];
  let items = initItems.map((x) => ({ ...x }));
  let j = 0;
  let phase = "compare"; // 'compare' | 'done'
  let mistakes = 0;
  let isAnimating = false;
  let lastAction = "idle"; // 'idle' | 'swapped' | 'kept' | 'err'
  let lastComparison = null; // { idx, a, b, condTrue } 仅在选择后揭晓，且结束时保留最后一次实际比较
  let feedbackText = "";
  let feedbackKind = "";

  // 双栏实验台：左（柱状图 + 决策状态）| 右（深色实时代码同步栏）
  const split = document.createElement("div");
  split.className = "lab-split";

  const visualPane = document.createElement("div");
  visualPane.className = "lab-visual-pane";

  const boardWrap = document.createElement("div");
  boardWrap.className = "calc-board";

  const barsRow = document.createElement("div");
  barsRow.className = "calc-cards";
  barsRow.setAttribute("role", "list");
  barsRow.setAttribute("aria-label", "待排序数字演算卡");

  // 蓝色工程括号标注层（动态圈住正在比较的两格，或在完成态圈住前三格待处理区）
  const bracketBar = document.createElement("div");
  bracketBar.className = "calc-brackets";

  boardWrap.appendChild(barsRow);
  boardWrap.appendChild(bracketBar);

  const statusLine = document.createElement("div");
  statusLine.className = "lab-caption";
  statusLine.setAttribute("aria-live", "polite");

  visualPane.appendChild(boardWrap);
  visualPane.appendChild(statusLine);

  const codePane = document.createElement("div");
  codePane.className = "lab-code-pane";
  codePane.setAttribute("aria-label", "实时对应代码追踪");

  split.appendChild(visualPane);
  split.appendChild(codePane);
  stage.appendChild(split);

  const swapBtn = document.createElement("button");
  swapBtn.type = "button";
  swapBtn.className = "lab-btn primary touch-target";
  swapBtn.innerHTML = `交换位置 <kbd>S</kbd>`;

  const keepBtn = document.createElement("button");
  keepBtn.type = "button";
  keepBtn.className = "lab-btn touch-target";
  keepBtn.innerHTML = `保持原位 <kbd>K</kbd>`;

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "lab-btn touch-target";
  resetBtn.innerHTML = `重置 <kbd>R</kbd>`;

  foot.appendChild(swapBtn);
  foot.appendChild(keepBtn);
  foot.appendChild(resetBtn);

  let coachCtaBtn = null;
  if (typeof onStartCoach === "function") {
    coachCtaBtn = document.createElement("button");
    coachCtaBtn.type = "button";
    coachCtaBtn.className = "lab-btn accent touch-target";
    coachCtaBtn.hidden = true;
    coachCtaBtn.textContent = "带着结果进入考官追问 →";
    coachCtaBtn.addEventListener("click", () => {
      onStartCoach({
        topicId: "bubble_sort",
        initialArray: initItems.map((x) => x.val),
        finalArray: items.map((x) => x.val),
        settledIndex: items.length - 1,
        settledValue: items[items.length - 1].val,
        mistakes,
      });
    });
    foot.appendChild(coachCtaBtn);
  }

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const triggerShake = () => {
    if (prefersReducedMotion()) return;
    barsRow.classList.remove("lab-shake");
    void barsRow.offsetWidth;
    barsRow.classList.add("lab-shake");
  };

  const renderCodeTrace = () => {
    const arrStr = `[${items.map((x) => x.val).join(", ")}]`;
    const activeJ = Math.min(j, items.length - 2);

    // 选择前绝不提前剧透 True/False；选择后揭晓，结束时保留最后一次实际执行的比较（8 > 1 -> True）
    let condLine = `    if a[${activeJ}] &gt; a[${activeJ + 1}]:  <span class="trace-cmt"># 待你判断：是否满足？</span>`;
    if (phase === "done" && lastComparison) {
      condLine = `    if a[${lastComparison.idx}] &gt; a[${lastComparison.idx + 1}]:  <span class="trace-cmt"># 最后一步：${lastComparison.a} &gt; ${lastComparison.b} → ${lastComparison.condTrue ? "True" : "False"}</span>`;
    } else if ((lastAction === "swapped" || lastAction === "kept") && lastComparison) {
      condLine = `    if a[${activeJ}] &gt; a[${activeJ + 1}]:  <span class="trace-cmt"># 上一步 ${lastComparison.a} &gt; ${lastComparison.b} → ${lastComparison.condTrue ? "True" : "False"}；请判断当前对</span>`;
    }

    const line1Active = phase !== "done";
    const line2Active = phase !== "done";
    const line3Active = lastAction === "swapped";
    const line4Active = phase === "done";

    codePane.innerHTML =
      `<div class="lab-code-head"><span>实时状态 · a = ${arrStr}</span><span>${phase === "done" ? "第 1 趟完成" : `j = ${activeJ}`}</span></div>` +
      `<div class="lab-code-lines">` +
      `<div class="trace-line${line1Active ? " is-ctx" : ""}">for j in range(len(a) - 1):</div>` +
      `<div class="trace-line${line2Active ? " is-hot" : ""}">${condLine}</div>` +
      `<div class="trace-line${line3Active ? " is-ok" : ""}">        a[j], a[j + 1] = a[j + 1], a[j]</div>` +
      `<div class="trace-line${line4Active ? " is-ok" : ""}">${
        phase === "done"
          ? `# 第 1 趟结束：最大值 ${items[items.length - 1].val} 已归位末尾 a[${items.length - 1}]`
          : "# 跑完本趟后，最大值将归位到数组末尾"
      }</div>` +
      `</div>`;
  };

  const renderBars = (prevRects = null, swappedPairIds = null) => {
    barsRow.innerHTML = "";
    items.forEach((item, idx) => {
      const col = document.createElement("div");
      col.className = "calc-card-slot";
      col.dataset.itemId = item.id;
      col.setAttribute("role", "listitem");

      const isComparing = phase !== "done" && (idx === j || idx === j + 1);
      const isSettled = phase === "done" && idx === items.length - 1;
      const isRemaining = phase === "done" && idx < items.length - 1;

      if (isComparing) col.classList.add("comparing");
      if (isSettled) col.classList.add("settled");
      if (isRemaining) col.classList.add("remaining");

      const card = document.createElement("div");
      card.className = "calc-card";
      card.textContent = String(item.val);

      if (isSettled) {
        const stamp = document.createElement("span");
        stamp.className = "settled-stamp";
        stamp.textContent = "已归位";
        card.appendChild(stamp);
      }

      const indexTag = document.createElement("span");
      indexTag.className = "lab-idx";
      indexTag.textContent = `a[${idx}]`;

      col.appendChild(card);
      col.appendChild(indexTag);
      barsRow.appendChild(col);
    });

    // 渲染底部蓝色工程括号：进行中只圈住正在比较的 2 格；第 1 趟结束时前三格亮出醒目括号 + 末尾标明「可跳过」
    if (phase === "done") {
      bracketBar.innerHTML =
        `<div class="bracket-span span-3">` +
          `<div class="bracket-line"></div>` +
          `<span class="bracket-label">下一趟只处理前 3 格</span>` +
        `</div>` +
        `<div class="bracket-skip">` +
          `<div class="bracket-skip-line"></div>` +
          `<span class="bracket-skip-label">可跳过</span>` +
        `</div>`;
    } else {
      const leftSlots = j;
      const rightSlots = items.length - 2 - j;
      bracketBar.innerHTML =
        `<div class="bracket-spacer" style="grid-column: span ${Math.max(0, leftSlots)};${leftSlots === 0 ? "display:none" : ""}"></div>` +
        `<div class="bracket-span span-2">` +
          `<div class="bracket-line"></div>` +
          `<span class="bracket-label">比较 a[${j}] 与 a[${j + 1}]</span>` +
        `</div>` +
        `<div class="bracket-spacer" style="grid-column: span ${Math.max(0, rightSlots)};${rightSlots === 0 ? "display:none" : ""}"></div>`;
    }

    // 弧线物理换位动画（左卡沿上弧线向右、右卡沿下弧线向左，尊重 prefers-reduced-motion）
    if (prevRects && swappedPairIds && !prefersReducedMotion()) {
      const [movedRightId, movedLeftId] = swappedPairIds;
      const cols = barsRow.querySelectorAll(".calc-card-slot");
      cols.forEach((col) => {
        const id = col.dataset.itemId;
        const oldRect = prevRects.get(id);
        if (!oldRect) return;
        const newRect = col.getBoundingClientRect();
        const dx = oldRect.left - newRect.left;
        if (Math.abs(dx) > 1 && col.animate) {
          const arcY = id === movedRightId ? -18 : id === movedLeftId ? 14 : 0;
          col.animate(
            [
              { transform: `translate(${dx}px, 0px)` },
              { transform: `translate(${dx * 0.5}px, ${arcY}px)`, offset: 0.48 },
              { transform: "translate(0px, 0px)" },
            ],
            { duration: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          );
        }
      });
    }
  };

  const render = (prevRects = null, swappedPairIds = null) => {
    renderBars(prevRects, swappedPairIds);
    renderCodeTrace();

    statusLine.className = "lab-caption" + (feedbackKind ? ` ${feedbackKind}` : "");
    if (phase === "done") {
      const perfect = mistakes === 0 ? "全部一次答对" : `共纠偏 ${mistakes} 次`;
      statusLine.textContent = `第 1 轮完成（${perfect}）：最大值 8 已归位末尾！想一想：下一轮还要比较这个 8 吗？`;
      swapBtn.disabled = true;
      keepBtn.disabled = true;
      if (coachCtaBtn) coachCtaBtn.hidden = false;
    } else {
      const a = items[j].val;
      const b = items[j + 1].val;
      statusLine.textContent =
        feedbackText || `请对比高亮的 a[${j}] = ${a} 和 a[${j + 1}] = ${b}（目标从小到大）：`;
      swapBtn.disabled = false;
      keepBtn.disabled = false;
      if (coachCtaBtn) coachCtaBtn.hidden = true;
    }
  };

  const decide = (userWantsSwap) => {
    if (phase === "done" || isAnimating) return;
    const a = items[j].val;
    const b = items[j + 1].val;
    const shouldSwap = a > b;

    if (userWantsSwap !== shouldSwap) {
      mistakes += 1;
      lastAction = "err";
      feedbackKind = "err";
      feedbackText = shouldSwap
        ? `再看一眼：${a} > ${b}（前大后小），不交换的话大数就浮不到右边啦。`
        : `再看一眼：${a} < ${b} 已经是从小到大，交换反而会打乱顺序哦。`;
      triggerShake();
      render();
      return;
    }

    const prevRects = new Map();
    barsRow.querySelectorAll(".calc-card-slot").forEach((col) => {
      prevRects.set(col.dataset.itemId, col.getBoundingClientRect());
    });

    // 在交换前记录本次实际执行的比较，确保结束态仍准确显示最后一次 8 > 1 -> True
    lastComparison = { idx: j, a, b, condTrue: shouldSwap };

    let swappedPairIds = null;
    if (shouldSwap) {
      swappedPairIds = [items[j].id, items[j + 1].id];
      [items[j], items[j + 1]] = [items[j + 1], items[j]];
      lastAction = "swapped";
      feedbackText = `已交换：${a} > ${b} → True，执行 a[${j}], a[${j + 1}] = a[${j + 1}], a[${j}]`;
    } else {
      lastAction = "kept";
      feedbackText = `保持原位：${a} > ${b} → False，跳过交换`;
    }
    feedbackKind = "ok";

    j += 1;
    if (j >= items.length - 1) {
      phase = "done";
    }
    isAnimating = true;
    render(prevRects, swappedPairIds);
    if (phase !== "done") {
      // 动画期间明确禁用按钮，防止快速连点被吞掉却看似可点
      swapBtn.disabled = true;
      keepBtn.disabled = true;
    }
    setTimeout(() => {
      isAnimating = false;
      if (phase !== "done") {
        swapBtn.disabled = false;
        keepBtn.disabled = false;
      }
    }, prefersReducedMotion() ? 0 : 370);
  };

  const doReset = () => {
    items = initItems.map((x) => ({ ...x }));
    j = 0;
    phase = "compare";
    mistakes = 0;
    lastAction = "idle";
    lastComparison = null;
    feedbackText = "";
    feedbackKind = "";
    render();
  };

  swapBtn.addEventListener("click", () => decide(true));
  keepBtn.addEventListener("click", () => decide(false));
  resetBtn.addEventListener("click", doReset);

  // 键盘无障碍支持：聚焦在实验台内部时可用 S(交换) / K(保持) / R(重置) 走完全程
  wrap.tabIndex = 0;
  wrap.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    const key = e.key.toLowerCase();
    if (key === "s" || e.key === "ArrowLeft") {
      e.preventDefault();
      decide(true);
    } else if (key === "k" || e.key === "ArrowRight") {
      e.preventDefault();
      decide(false);
    } else if (key === "r") {
      e.preventDefault();
      doReset();
    }
  });

  render();
  return wrap;
}

/* ==================== 2. 二分查找「你来当 CPU」决策丢半边 + 同步代码栏微实验 ==================== */
function buildBinarySearchLab() {
  const { wrap, stage, foot } = makeShell(
    "互动实验 · 你来当 CPU",
    "二分查找 · 亲自决策缩区间",
    "目标 target = 23：根据当前中点 M，判断该丢掉左半边、右半边还是已命中"
  );

  const nums = [2, 5, 8, 12, 16, 23, 38, 56, 72];
  const target = 23;
  let left = 0;
  let right = nums.length - 1;
  let found = false;
  let mistakes = 0;
  let lastAction = "idle"; // 'idle' | 'drop_left' | 'drop_right' | 'hit' | 'err'
  let lastCheck = null; // { mid, val }
  let feedbackText = "";
  let feedbackKind = "";

  const split = document.createElement("div");
  split.className = "lab-split";

  const visualPane = document.createElement("div");
  visualPane.className = "lab-visual-pane";

  const cellsRow = document.createElement("div");
  cellsRow.className = "lab-cells";
  const caption = document.createElement("div");
  caption.className = "lab-caption";
  caption.setAttribute("aria-live", "polite");
  visualPane.appendChild(cellsRow);
  visualPane.appendChild(caption);

  const codePane = document.createElement("div");
  codePane.className = "lab-code-pane";

  split.appendChild(visualPane);
  split.appendChild(codePane);
  stage.appendChild(split);

  const dropLeftBtn = document.createElement("button");
  dropLeftBtn.type = "button";
  dropLeftBtn.className = "lab-btn primary touch-target";
  dropLeftBtn.textContent = "丢掉左半边";

  const dropRightBtn = document.createElement("button");
  dropRightBtn.type = "button";
  dropRightBtn.className = "lab-btn touch-target";
  dropRightBtn.textContent = "丢掉右半边";

  const hitBtn = document.createElement("button");
  hitBtn.type = "button";
  hitBtn.className = "lab-btn touch-target";
  hitBtn.textContent = "命中目标";

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "lab-btn touch-target";
  resetBtn.textContent = "重置";

  foot.appendChild(dropLeftBtn);
  foot.appendChild(dropRightBtn);
  foot.appendChild(hitBtn);
  foot.appendChild(resetBtn);

  const triggerShake = () => {
    cellsRow.classList.remove("lab-shake");
    void cellsRow.offsetWidth;
    cellsRow.classList.add("lab-shake");
  };

  const renderCodeTrace = (mid) => {
    const lineHit = lastAction === "hit";
    const lineLeft = lastAction === "drop_left";
    const lineRight = lastAction === "drop_right";
    const statusHeader = found ? `命中下标 ${mid}` : `L=${left}, M=${mid}, R=${right}`;
    const cmpComment =
      lastCheck && lastAction !== "idle"
        ? `# 上一步 nums[${lastCheck.mid}]=${lastCheck.val} vs target=${target}`
        : "# 待你判断当前中点与目标的大小关系";

    codePane.innerHTML =
      `<div class="lab-code-head"><span>target = ${target}</span><span>${statusHeader}</span></div>` +
      `<div class="lab-code-lines">` +
      `<div class="trace-line is-ctx">mid = (L + R) // 2  <span class="trace-cmt">${cmpComment}</span></div>` +
      `<div class="trace-line${lineHit ? " is-ok" : ""}">if nums[mid] == target: return mid</div>` +
      `<div class="trace-line${lineLeft ? " is-hot" : ""}">elif nums[mid] &lt; target: L = mid + 1</div>` +
      `<div class="trace-line${lineRight ? " is-hot" : ""}">else: R = mid - 1</div>` +
      `</div>`;
  };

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

    renderCodeTrace(mid);

    caption.className = "lab-caption" + (feedbackKind ? ` ${feedbackKind}` : "");
    if (found) {
      const note = mistakes === 0 ? "全部一次判对" : `共纠偏 ${mistakes} 次`;
      caption.textContent = `命中！nums[${mid}] == ${target}（${note}），每次都直接砍掉了一半搜索区间！`;
      dropLeftBtn.disabled = true;
      dropRightBtn.disabled = true;
      hitBtn.disabled = true;
    } else {
      caption.textContent =
        feedbackText || `当前中点 nums[${mid}] = ${nums[mid]}，目标 target = ${target}，该怎么缩区间？`;
      dropLeftBtn.disabled = false;
      dropRightBtn.disabled = false;
      hitBtn.disabled = false;
    }
  };

  const decide = (choice) => {
    if (found) return;
    const mid = Math.floor((left + right) / 2);
    const val = nums[mid];
    const correct = val === target ? "hit" : val < target ? "drop_left" : "drop_right";

    if (choice !== correct) {
      mistakes += 1;
      lastAction = "err";
      feedbackKind = "err";
      if (val < target) {
        feedbackText = `再看一眼：中点 ${val} < 目标 ${target}，数组是从小到大排的，比 ${val} 更小的哪半边绝不可能有 ${target}？`;
      } else if (val > target) {
        feedbackText = `再看一眼：中点 ${val} > 目标 ${target}，比 ${val} 更大的右半边还需要留着吗？`;
      } else {
        feedbackText = `注意！当前中点 nums[${mid}] = ${val} 已经刚好等于目标 ${target} 了！`;
      }
      triggerShake();
      render();
      return;
    }

    lastCheck = { mid, val };
    lastAction = choice;
    feedbackKind = "ok";
    if (choice === "hit") {
      found = true;
    } else if (choice === "drop_left") {
      left = mid + 1;
      feedbackText = `判断正确：${val} < ${target}，已丢掉左半边（L 更新为 ${left}）`;
    } else {
      right = mid - 1;
      feedbackText = `判断正确：${val} > ${target}，已丢掉右半边（R 更新为 ${right}）`;
    }
    render();
  };

  dropLeftBtn.addEventListener("click", () => decide("drop_left"));
  dropRightBtn.addEventListener("click", () => decide("drop_right"));
  hitBtn.addEventListener("click", () => decide("hit"));
  resetBtn.addEventListener("click", () => {
    left = 0;
    right = nums.length - 1;
    found = false;
    mistakes = 0;
    lastAction = "idle";
    lastCheck = null;
    feedbackText = "";
    feedbackKind = "";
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

/* ==================== 8. 实验完成态快照卡片（考官接手时保留学生做出的结果，不再重出初始实验） ==================== */
export function createBubbleResultSnapshot(snapshot) {
  const { finalArray = [2, 5, 1, 8], settledIndex = 3, settledValue = 8, mistakes = 0 } = snapshot || {};
  const { wrap, stage, foot } = makeShell(
    "纸质演算板 · 完成态快照",
    `第 1 趟结果：a = [${finalArray.join(", ")}]`,
    `最大值 ${settledValue} 已盖章归位末尾（${mistakes === 0 ? "全部一次答对" : `纠偏 ${mistakes} 次`}）`
  );

  const boardWrap = document.createElement("div");
  boardWrap.className = "calc-board";

  const cardsRow = document.createElement("div");
  cardsRow.className = "calc-cards";
  finalArray.forEach((val, idx) => {
    const col = document.createElement("div");
    col.className =
      "calc-card-slot" + (idx === settledIndex ? " settled" : " remaining");

    const card = document.createElement("div");
    card.className = "calc-card";
    card.textContent = String(val);

    if (idx === settledIndex) {
      const stamp = document.createElement("span");
      stamp.className = "settled-stamp";
      stamp.textContent = "已归位";
      card.appendChild(stamp);
    }

    const indexTag = document.createElement("span");
    indexTag.className = "lab-idx";
    indexTag.textContent = `a[${idx}]`;

    col.appendChild(card);
    col.appendChild(indexTag);
    cardsRow.appendChild(col);
  });

  const bracketBar = document.createElement("div");
  bracketBar.className = "calc-brackets";
  bracketBar.innerHTML =
    `<div class="bracket-span span-3">` +
      `<div class="bracket-line"></div>` +
      `<span class="bracket-label">下一趟只处理前 3 格</span>` +
    `</div>` +
    `<div class="bracket-skip">` +
      `<div class="bracket-skip-line"></div>` +
      `<span class="bracket-skip-label">可跳过</span>` +
    `</div>`;

  boardWrap.appendChild(cardsRow);
  boardWrap.appendChild(bracketBar);
  stage.appendChild(boardWrap);
  foot.remove();
  return wrap;
}
