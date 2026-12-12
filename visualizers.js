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

/* ==================== 1. 冒泡排序完整可视化交互台（复刻视频同款：滑块/四色柱/播放单步/计数器/同步代码高亮） ==================== */
function buildBubbleSortLab(options = {}) {
  const { onStartCoach = null } = options;
  const wrap = document.createElement("div");
  wrap.className = "concept-lab bsv-lab";

  // 顶部标题 + 控制栏（数组长度滑块、动画速度滑块、新数组/开始/单步/重置）
  const head = document.createElement("div");
  head.className = "bsv-head";
  head.innerHTML =
    `<div class="bsv-title-row">` +
      `<div><strong class="bsv-title">冒泡排序可视化</strong><span class="bsv-sub">Bubble Sort · 逐步展示相邻元素的比较与交换过程</span></div>` +
    `</div>`;

  const controls = document.createElement("div");
  controls.className = "bsv-controls";
  controls.innerHTML =
    `<label class="bsv-slider-wrap">` +
      `<div class="bsv-slider-label"><span>数组长度</span><strong class="bsv-len-val">8</strong></div>` +
      `<input type="range" class="bsv-len-slider" min="5" max="12" value="8">` +
    `</label>` +
    `<label class="bsv-slider-wrap">` +
      `<div class="bsv-slider-label"><span>动画速度</span><strong class="bsv-spd-val">5</strong></div>` +
      `<input type="range" class="bsv-spd-slider" min="1" max="10" value="5">` +
    `</label>` +
    `<div class="bsv-btn-group">` +
      `<button type="button" class="lab-btn bsv-new">新数组</button>` +
      `<button type="button" class="lab-btn accent bsv-play">▶ 开始</button>` +
      `<button type="button" class="lab-btn bsv-step">→ 单步</button>` +
      `<button type="button" class="lab-btn bsv-reset">↺ 重置</button>` +
    `</div>`;
  head.appendChild(controls);
  wrap.appendChild(head);

  // 中间柱状图画布 + 四色图例
  const stageBox = document.createElement("div");
  stageBox.className = "bsv-stage";
  const barsRow = document.createElement("div");
  barsRow.className = "bsv-bars";
  const legend = document.createElement("div");
  legend.className = "bsv-legend";
  legend.innerHTML =
    `<span><i class="lg-dot unsorted"></i>未排序</span>` +
    `<span><i class="lg-dot compare"></i>正在比较</span>` +
    `<span><i class="lg-dot swap"></i>准备交换</span>` +
    `<span><i class="lg-dot sorted"></i>已归位</span>`;
  stageBox.appendChild(barsRow);
  stageBox.appendChild(legend);
  wrap.appendChild(stageBox);

  // 底部双栏：左（实时解说 + 3 枚计数卡）| 右（同步高亮概念代码，不剧透最终循环边界答案）
  const bottom = document.createElement("div");
  bottom.className = "bsv-bottom";

  const telemetry = document.createElement("div");
  telemetry.className = "bsv-telemetry";
  const logBox = document.createElement("div");
  logBox.className = "bsv-log";
  logBox.setAttribute("aria-live", "polite");

  const statsGrid = document.createElement("div");
  statsGrid.className = "bsv-stats";
  statsGrid.innerHTML =
    `<div class="bsv-stat"><span>当前轮次</span><strong class="stat-pass">—</strong></div>` +
    `<div class="bsv-stat"><span>比较次数</span><strong class="stat-cmp">0</strong></div>` +
    `<div class="bsv-stat"><span>交换次数</span><strong class="stat-swp">0</strong></div>`;
  telemetry.appendChild(logBox);
  telemetry.appendChild(statsGrid);

  const codePane = document.createElement("div");
  codePane.className = "lab-code-pane bsv-code";
  codePane.innerHTML =
    `<div class="lab-code-lines">` +
      `<div class="trace-line" data-ln="1">for i in range(n - 1):</div>` +
      `<div class="trace-line" data-ln="2">    for j in range(____):  <span class="trace-cmt"># 思考：内层上限怎么写？</span></div>` +
      `<div class="trace-line" data-ln="3">        if a[j] &gt; a[j + 1]:</div>` +
      `<div class="trace-line" data-ln="4">            a[j], a[j + 1] = a[j + 1], a[j]</div>` +
    `</div>`;

  bottom.appendChild(telemetry);
  bottom.appendChild(codePane);
  wrap.appendChild(bottom);

  // 底部衔接苏格拉底深度追问按钮
  let coachBar = null;
  if (typeof onStartCoach === "function") {
    coachBar = document.createElement("div");
    coachBar.className = "bsv-coach-bar";
    const cta = document.createElement("button");
    cta.type = "button";
    cta.className = "lab-btn accent";
    cta.textContent = "初步看懂过程了，进入 3 步考官追问与填空 →";
    cta.addEventListener("click", () => {
      stopPlay();
      // 若学生提前点进入追问，先基于当前初始数组算出真实的第 1 趟归位结果，保证考官承接的数组与末尾最大值 100% 准确
      const round1 = [...initialArr];
      for (let k = 0; k < round1.length - 1; k++) {
        if (round1[k] > round1[k + 1]) {
          [round1[k], round1[k + 1]] = [round1[k + 1], round1[k]];
        }
      }
      const settledArr = i >= 1 ? [...arr] : round1;
      onStartCoach({
        topicId: "bubble_sort",
        initialArray: [...initialArr],
        finalArray: settledArr,
        settledIndex: settledArr.length - 1,
        settledValue: settledArr[settledArr.length - 1],
        mistakes: 0,
        passesObserved: Math.max(1, i),
        comparisons: cmpCount,
        swaps: swpCount,
      });
    });
    coachBar.appendChild(cta);
    wrap.appendChild(coachBar);
  }

  // DOM refs
  const lenSlider = controls.querySelector(".bsv-len-slider");
  const lenVal = controls.querySelector(".bsv-len-val");
  const spdSlider = controls.querySelector(".bsv-spd-slider");
  const spdVal = controls.querySelector(".bsv-spd-val");
  const newBtn = controls.querySelector(".bsv-new");
  const playBtn = controls.querySelector(".bsv-play");
  const stepBtn = controls.querySelector(".bsv-step");
  const resetBtn = controls.querySelector(".bsv-reset");
  const statPass = statsGrid.querySelector(".stat-pass");
  const statCmp = statsGrid.querySelector(".stat-cmp");
  const statSwp = statsGrid.querySelector(".stat-swp");

  // 状态机
  let initialArr = [];
  let arr = [];
  let i = 0; // 已完成轮次（0..n-1）
  let j = 0; // 当前比较位置
  let subPhase = "ready"; // 'ready' | 'compare' | 'swap' | 'pass_done' | 'all_done'
  let cmpCount = 0;
  let swpCount = 0;
  let activeLine = 0;
  let message = "";
  let timerId = null;

  function makeRandomArray(n) {
    const pool = Array.from({ length: n }, (_, k) => k + 1);
    for (let k = pool.length - 1; k > 0; k--) {
      const r = Math.floor(Math.random() * (k + 1));
      [pool[k], pool[r]] = [pool[r], pool[k]];
    }
    return pool;
  }

  function stopPlay() {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
    playBtn.textContent = "▶ 开始";
    stepBtn.disabled = subPhase === "all_done";
  }

  function getDelayMs() {
    const spd = Number(spdSlider.value); // 1 (慢 1100ms) ~ 10 (快 160ms)
    return Math.round(1200 - spd * 105);
  }

  function resetState(generateNew = false) {
    stopPlay();
    const n = Number(lenSlider.value);
    if (generateNew || initialArr.length !== n) {
      initialArr = makeRandomArray(n);
    }
    arr = [...initialArr];
    i = 0;
    j = 0;
    subPhase = "ready";
    cmpCount = 0;
    swpCount = 0;
    activeLine = 0;
    message = `准备开始：数组共 ${n} 个元素，将从左到右依次比较相邻元素。`;
    render();
  }

  function highlightLine(ln) {
    codePane.querySelectorAll(".trace-line").forEach((el) => {
      const num = Number(el.dataset.ln);
      el.classList.remove("is-hot", "is-ok", "is-ctx");
      if (num === ln) {
        el.classList.add(ln === 4 ? "is-ok" : "is-hot");
      } else if (ln > 0 && num < ln) {
        el.classList.add("is-ctx");
      }
    });
  }

  function render() {
    const n = arr.length;
    const maxV = Math.max(...arr, 1);
    barsRow.innerHTML = "";

    arr.forEach((val, idx) => {
      const col = document.createElement("div");
      col.className = "bsv-bar-col";

      let stateClass = "unsorted";
      if (subPhase === "all_done" || idx >= n - i) {
        stateClass = "sorted";
      } else if (subPhase === "compare" && (idx === j || idx === j + 1)) {
        stateClass = "compare";
      } else if (subPhase === "swap" && (idx === j || idx === j + 1)) {
        stateClass = "swap";
      }

      const bar = document.createElement("div");
      bar.className = `bsv-bar ${stateClass}`;
      bar.style.height = `${Math.round(28 + (val / maxV) * 140)}px`;
      bar.textContent = String(val);

      col.appendChild(bar);
      barsRow.appendChild(col);
    });

    logBox.textContent = message;
    statPass.textContent = subPhase === "ready" ? "—" : String(Math.min(i + 1, n - 1));
    statCmp.textContent = String(cmpCount);
    statSwp.textContent = String(swpCount);
    highlightLine(activeLine);
    stepBtn.disabled = Boolean(timerId) || subPhase === "all_done";
  }

  function stepOnce() {
    const n = arr.length;
    if (subPhase === "all_done") {
      stopPlay();
      return false;
    }

    if (subPhase === "ready" || subPhase === "pass_done") {
      if (i >= n - 1) {
        subPhase = "all_done";
        activeLine = 0;
        message = `排序完成！共比较 ${cmpCount} 次、交换 ${swpCount} 次，所有元素均已变绿归位。`;
        stopPlay();
        render();
        return false;
      }
      j = 0;
      subPhase = "compare";
      cmpCount += 1;
      activeLine = 3;
      message = `第 ${i + 1} 轮 · 比较 a[${j}] = ${arr[j]} 与 a[${j + 1}] = ${arr[j + 1]}…`;
      render();
      return true;
    }

    if (subPhase === "compare") {
      if (arr[j] > arr[j + 1]) {
        const a = arr[j];
        const b = arr[j + 1];
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        swpCount += 1;
        subPhase = "swap";
        activeLine = 4;
        message = `${a} > ${b}，交换两者位置 → [${b}, ${a}]`;
        render();
        return true;
      }
      message = `${arr[j]} ≤ ${arr[j + 1]}，顺序正确，保持不变。`;
      j += 1;
      if (j >= n - 1 - i) {
        i += 1;
        subPhase = i >= n - 1 ? "all_done" : "pass_done";
        activeLine = 1;
        message =
          subPhase === "all_done"
            ? `排序完成！共比较 ${cmpCount} 次、交换 ${swpCount} 次，所有元素均已变绿归位。`
            : `第 ${i} 轮结束，元素 ${arr[n - i]} 归位到最终位置（绿柱）。`;
        if (subPhase === "all_done") stopPlay();
      } else {
        subPhase = "compare";
        cmpCount += 1;
        activeLine = 3;
      }
      render();
      return subPhase !== "all_done";
    }

    if (subPhase === "swap") {
      j += 1;
      if (j >= n - 1 - i) {
        i += 1;
        subPhase = i >= n - 1 ? "all_done" : "pass_done";
        activeLine = 1;
        message =
          subPhase === "all_done"
            ? `排序完成！共比较 ${cmpCount} 次、交换 ${swpCount} 次，所有元素均已变绿归位。`
            : `第 ${i} 轮结束，元素 ${arr[n - i]} 归位到最终位置（绿柱）。`;
        if (subPhase === "all_done") stopPlay();
      } else {
        subPhase = "compare";
        cmpCount += 1;
        activeLine = 3;
        message = `第 ${i + 1} 轮 · 比较 a[${j}] = ${arr[j]} 与 a[${j + 1}] = ${arr[j + 1]}…`;
      }
      render();
      return subPhase !== "all_done";
    }
    return false;
  }

  function scheduleNext() {
    if (!timerId) return;
    timerId = setTimeout(() => {
      if (!timerId) return;
      const keepGoing = stepOnce();
      if (keepGoing && timerId) scheduleNext();
    }, getDelayMs());
  }

  playBtn.addEventListener("click", () => {
    if (timerId) {
      stopPlay();
      return;
    }
    if (subPhase === "all_done") resetState(false);
    playBtn.textContent = "⏸ 暂停";
    stepBtn.disabled = true;
    timerId = setTimeout(() => {
      const keepGoing = stepOnce();
      if (keepGoing && timerId) scheduleNext();
    }, 60);
  });

  stepBtn.addEventListener("click", () => {
    if (timerId) return;
    stepOnce();
  });

  newBtn.addEventListener("click", () => resetState(true));
  resetBtn.addEventListener("click", () => resetState(false));

  lenSlider.addEventListener("input", () => {
    lenVal.textContent = lenSlider.value;
    resetState(true);
  });
  spdSlider.addEventListener("input", () => {
    spdVal.textContent = spdSlider.value;
  });

  resetState(true);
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
    // 跳过空行、注释行以及纯花括号/标点行（如 C/C++ 独立占一行的 "{" 或 "}"）
    if (!line || line.startsWith("#") || line.startsWith("//") || line.startsWith("/*") || line.startsWith("*") || /^[{}\[\]();,]+$/.test(line)) return;
    const lineNo = idx + 1;
    const isSuspect = suspectLineNo === lineNo;
    let kind = "step";
    let label = `L${lineNo} · ${line.length > 34 ? `${line.slice(0, 34)}…` : line}`;

    if (/^(def |function |int |long |void |public |bool |double |float |string |auto )/.test(line) && /\(/.test(line)) {
      kind = "start";
      label = `入口 L${lineNo} · ${line.replace(/[:{]\s*$/, "")}`;
    } else if (/^(for|while)\b/.test(line)) {
      kind = "loop";
      label = `循环 L${lineNo} · ${line.replace(/[:{]\s*$/, "")}`;
    } else if (/^(if|elif|else)\b/.test(line)) {
      kind = "branch";
      label = `分支 L${lineNo} · ${line.replace(/[:{]\s*$/, "")}`;
    } else if (/^(return\b|print\(|console\.log|cout\s*<<|printf\()/.test(line)) {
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
  const { finalArray = [2, 5, 1, 8], settledIndex = 3, settledValue = 8 } = snapshot || {};
  const n = finalArray.length;
  const remainCount = Math.max(1, n - 1);
  const { wrap, stage, foot } = makeShell(
    "可视化完成态快照",
    `当前数组：a = [${finalArray.join(", ")}]`,
    `第 1 轮最大元素 ${settledValue} 已归位末尾 a[${settledIndex}]`
  );

  const boardWrap = document.createElement("div");
  boardWrap.className = "calc-board";

  const cardsRow = document.createElement("div");
  cardsRow.className = "calc-cards";
  cardsRow.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
  finalArray.forEach((val, idx) => {
    const col = document.createElement("div");
    col.className =
      "calc-card-slot" + (idx === settledIndex ? " settled" : " remaining");

    const card = document.createElement("div");
    card.className = "calc-card";
    if (n > 6) {
      card.style.fontSize = "18px";
      card.style.height = "52px";
    }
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
  bracketBar.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
  bracketBar.innerHTML =
    `<div class="bracket-span" style="grid-column: span ${remainCount}">` +
      `<div class="bracket-line"></div>` +
      `<span class="bracket-label">下一趟只处理前 ${remainCount} 格</span>` +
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
