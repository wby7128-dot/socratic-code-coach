import { SocraticEngine } from "./engine.js";
import { analyzeCodeForSocratic, looksLikeCode } from "./analyzer.js";
import { renderMarkdown } from "./markdown.js";
import {
  ALLOWED_WIDGETS,
  createBubbleResultSnapshot,
  createCodeFlowchartWidget,
  createConceptWidget,
} from "./visualizers.js";
import { createPracticeController, matchProblemByTopic } from "./practice.js";

const localEngine = new SocraticEngine();

const STARTER_PROMPTS = {
  topic_bubble: "教我一步步理解并写出冒泡排序",
  topic_binary: "怎么写二分查找？一步步引导我",
  bug_avg: `帮我看看这段求平均分的 Python 代码哪里有问题？\n\n\`\`\`python\ndef calc_average(scores):\n    for s in scores:\n        total = 0\n        total += s\n    return total / len(scores)\n\`\`\``,
  security_login: `这段登录校验代码能直接交作业吗？有什么隐患？\n\n\`\`\`python\nADMIN_PASSWORD = "admin123456"\n\ndef login(cursor, username, password):\n    sql = "SELECT * FROM users WHERE username = '" + username + "' AND password = '" + password + "'"\n    cursor.execute(sql)\n    return cursor.fetchone()\n\`\`\``,
  topic_palindrome: "怎么用 Python 判断一个字符串是不是回文？不知道从哪下手，一步步引导我吧。",
  topic_fib: "AI 帮我生成了斐波那契递归代码，但我怕答辩一问三不知，你能像老师一样一步步考考我吗？",
};

function inferWidgetForFirstTurn(text) {
  if (/冒泡|bubble\s*sort/i.test(text)) return "bubble_sort";
  if (/二分|折半|binary\s*search/i.test(text)) return "binary_search";
  if (/回文|palindrome/i.test(text)) return "palindrome";
  if (/斐波那契|fibonacci/i.test(text)) return "fibonacci";
  if (/SELECT\b[\s\S]*(\+|f["'])|SQL\s*注入/i.test(text)) return "sql_injection";
  if (/\/\s*len\(|除零|ZeroDivision|平均分.*代码|代码.*平均分/i.test(text)) return "zero_division";
  return null;
}

// 严格校验模型返回的 widget 是否真的与用户原题相关，杜绝问高数/物理时误弹无关代码沙盒
function isWidgetRelevantToPrompt(widgetId, text) {
  if (!widgetId || !ALLOWED_WIDGETS.has(widgetId) || !text) return false;
  return inferWidgetForFirstTurn(text) === widgetId;
}

const MODEL_SHORT_LABELS = {
  "qwen-max": "千问 Max · 最强",
  "qwen3-coder-plus": "千问 Coder · 写码",
  "deepseek-v3": "DeepSeek V3",
  "kimi-k2.5": "Kimi K2.5",
  "qwen-plus": "千问 Plus",
  "qwen-flash": "千问 Flash · 极速",
};

function mountConceptLab(body, widgetId, flowchartCode = null, bubbleSnapshot = null) {
  if (bubbleSnapshot) {
    const snapEl = createBubbleResultSnapshot(bubbleSnapshot);
    if (snapEl) body.appendChild(snapEl);
    return;
  }
  if (widgetId && ALLOWED_WIDGETS.has(widgetId)) {
    const opts =
      widgetId === "bubble_sort"
        ? { onStartCoach: (res) => startCoachFromBubbleLab(res) }
        : {};
    const widgetEl = createConceptWidget(widgetId, opts);
    if (widgetEl) body.appendChild(widgetEl);
    return;
  }
  if (flowchartCode && looksLikeCode(flowchartCode)) {
    const report = analyzeCodeForSocratic(flowchartCode);
    const suspectLine = report?.primary?.lineNo || null;
    const flowEl = createCodeFlowchartWidget(flowchartCode, suspectLine);
    if (flowEl) body.appendChild(flowEl);
  }
}

// 安全原则：localStorage 仅存主题、偏好与学习记录，绝不保存任何 API Key 或口令！
const STORAGE_KEYS = {
  theme: "socratic-coach-theme-v3",
  mode: "socratic-coach-engine-mode",
  model: "socratic-coach-model",
  language: "socratic-coach-language",
  customLanguages: "socratic-coach-custom-langs",
  sidebarCollapsed: "socratic-coach-sidebar-collapsed",
  sessions: "socratic-coach-sessions-v1",
};
localStorage.removeItem("socratic-coach-dashscope-key");

const els = {
  bootSplash: document.getElementById("boot-splash"),
  bootSkip: document.getElementById("boot-skip"),
  sidebar: document.getElementById("sidebar"),
  sidebarBackdrop: document.getElementById("sidebar-backdrop"),
  sidebarToggle: document.getElementById("sidebar-toggle"),
  sidebarCollapseBtn: document.getElementById("sidebar-collapse-btn"),
  sidebarClose: document.getElementById("sidebar-close"),
  sidebarNewChat: document.getElementById("sidebar-new-chat"),
  sidebarPracticeBtn: document.getElementById("sidebar-practice-btn"),
  wrongCountBadge: document.getElementById("wrong-count-badge"),
  navPracticeBtn: document.getElementById("nav-practice-btn"),
  sidebarHistoryList: document.getElementById("sidebar-history-list"),
  sidebarClearBtn: document.getElementById("sidebar-clear-btn"),
  sidebarSettingsBtn: document.getElementById("sidebar-settings-btn"),
  langQuickBtn: document.getElementById("lang-quick-btn"),
  langQuickLabel: document.getElementById("lang-quick-label"),
  langPopover: document.getElementById("lang-popover"),
  langSearchInput: document.getElementById("lang-search-input"),
  langCustomAdd: document.getElementById("lang-custom-add"),
  langCustomAddLabel: document.getElementById("lang-custom-add-label"),
  langOptList: document.getElementById("lang-opt-list"),
  langDetectBar: document.getElementById("lang-detect-bar"),
  langDetectText: document.getElementById("lang-detect-text"),
  langDetectApply: document.getElementById("lang-detect-apply"),
  langDetectDismiss: document.getElementById("lang-detect-dismiss"),
  slashMenu: document.getElementById("slash-menu"),
  practiceModal: document.getElementById("practice-modal"),
  practiceBody: document.getElementById("practice-body"),
  practiceClose: document.getElementById("practice-close"),
  labModal: document.getElementById("lab-modal"),
  labModalBody: document.getElementById("lab-modal-body"),
  labModalClose: document.getElementById("lab-modal-close"),
  labModalAskCoach: document.getElementById("lab-modal-ask-coach"),
  ptabWrongNum: document.getElementById("ptab-wrong-num"),
  ptabDoneNum: document.getElementById("ptab-done-num"),
  recentSection: document.getElementById("recent-section"),
  historyList: document.getElementById("history-list"),
  topbarTitle: document.getElementById("topbar-title"),
  welcome: document.getElementById("welcome"),
  conversation: document.getElementById("conversation"),
  form: document.getElementById("chat-form"),
  input: document.getElementById("message-input"),
  insertSampleBtn: document.getElementById("insert-sample-btn"),
  sendBtn: document.getElementById("send-button"),
  stopBtn: document.getElementById("stop-button"),
  statusText: document.getElementById("status-text"),
  newChatBtn: document.getElementById("new-chat"),
  brandHome: document.getElementById("brand-home"),
  themeToggle: document.getElementById("theme-toggle"),
  progressPill: document.getElementById("progress-pill"),
  progressText: document.getElementById("progress-text"),
  quickActions: document.getElementById("quick-actions"),
  settingsBtn: document.getElementById("settings-btn"),
  modelQuickBtn: document.getElementById("model-quick-btn"),
  modelQuickLabel: document.getElementById("model-quick-label"),
  modelPopover: document.getElementById("model-popover"),
  clearHistoryBtn: document.getElementById("clear-history-btn"),
  modeDot: document.getElementById("mode-dot"),
  modeLabel: document.getElementById("mode-label"),
  settingsModal: document.getElementById("settings-modal"),
  settingsClose: document.getElementById("settings-close"),
  settingsForm: document.getElementById("settings-form"),
  serverStatusBox: document.getElementById("server-status-box"),
  engineModeSelect: document.getElementById("engine-mode-select"),
  modelSelect: document.getElementById("model-select"),
  accessTokenField: document.getElementById("access-token-field"),
  accessTokenInput: document.getElementById("access-token-input"),
};

let isStreaming = false;
let activeAbort = null;
let isComposing = false;
let memoryAccessToken = "";
let sessionVersion = 0; // 会话版本号：重置/切换会话时递增，防止旧异步流串入新会话

// 统一学习会话状态（云端与本地共享 + 自动同步左侧历史记录）
const learningSession = {
  id: null,
  title: "",
  originalQuestion: "",
  step: 0,
  passed: false,
  acceptedEvidenceCount: 0, // 仅统计真正有效的学生推理提交（不含原题、提示求助、取消/失败请求）
  reflection: "",
  messages: [], // [{ role, content, stageLabel?, passed?, followups? }]
  reset() {
    this.id = null;
    this.title = "";
    this.originalQuestion = "";
    this.step = 0;
    this.passed = false;
    this.acceptedEvidenceCount = 0;
    this.reflection = "";
    this.messages = [];
  },
};

const serverStatus = {
  available: false,
  configured: false,
  requiresAccessToken: false,
  defaultModel: "qwen-plus",
};

const config = {
  engineMode: localStorage.getItem(STORAGE_KEYS.mode) || "auto",
  model: localStorage.getItem(STORAGE_KEYS.model) || "qwen-plus",
  language: localStorage.getItem(STORAGE_KEYS.language) || "Python",
};

/* ==================== 左侧「学习记录」持久化 ==================== */
function loadSavedSessions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.sessions);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveSessionsList(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(list.slice(0, 15)));
  } catch {
    // ignore storage quota errors
  }
}

function deriveSessionTitle(text) {
  const firstLine = text
    .replace(/```[\s\S]*?```/g, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean);
  const clean = (firstLine || "代码体检探索").replace(/^[？?！!\s]+/, "");
  return clean.length > 22 ? `${clean.slice(0, 22)}…` : clean;
}

function persistCurrentSession() {
  if (!learningSession.id) return;
  const list = loadSavedSessions().filter((s) => s.id !== learningSession.id);
  list.unshift({
    id: learningSession.id,
    title: learningSession.title,
    originalQuestion: learningSession.originalQuestion,
    step: learningSession.step,
    passed: learningSession.passed,
    acceptedEvidenceCount: learningSession.acceptedEvidenceCount,
    reflection: learningSession.reflection,
    messages: learningSession.messages.slice(-30),
    updatedAt: Date.now(),
  });
  saveSessionsList(list);
  renderHistorySidebar();
}

function formatRelativeTime(ts) {
  if (!ts) return "刚刚";
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (mins < 1) return "刚刚";
  if (mins < 60) return `${mins}分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}小时前`;
  return `${Math.floor(hours / 24)}天前`;
}

function setSidebarOpen(open) {
  document.body.classList.toggle("sidebar-open", open);
  if (els.sidebarToggle) els.sidebarToggle.setAttribute("aria-expanded", String(open));
  if (els.sidebar) els.sidebar.setAttribute("aria-hidden", String(!open));
}

function buildHistoryItemNode(item, { closeDrawerOnOpen = false } = {}) {
  const row = document.createElement("div");
  row.className = "recent-item" + (learningSession.id === item.id ? " is-active" : "");
  row.setAttribute("role", "button");
  row.tabIndex = 0;

  const left = document.createElement("div");
  left.className = "recent-left";
  left.innerHTML = `<svg class="ic sm muted-ic" aria-hidden="true"><use href="#ic-doc"/></svg>`;

  const title = document.createElement("span");
  title.className = "recent-title";
  title.textContent = item.title || "未命名探索";
  left.appendChild(title);

  const right = document.createElement("div");
  right.className = "recent-right";

  const badge = document.createElement("span");
  badge.className = "recent-badge" + (item.passed ? " passed" : "");
  badge.textContent = item.passed ? "已通关" : formatRelativeTime(item.updatedAt);

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "recent-del";
  delBtn.title = "删除这条记录";
  delBtn.setAttribute("aria-label", "删除这条会话");
  delBtn.textContent = "✕";
  delBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const next = loadSavedSessions().filter((s) => s.id !== item.id);
    saveSessionsList(next);
    if (learningSession.id === item.id) {
      resetChat();
    } else {
      renderHistorySidebar();
    }
  });

  right.appendChild(badge);
  right.appendChild(delBtn);
  row.appendChild(left);
  row.appendChild(right);

  const openItem = () => {
    if (isStreaming) return;
    if (closeDrawerOnOpen) setSidebarOpen(false);
    openSavedSession(item);
  };
  row.addEventListener("click", openItem);
  row.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openItem();
    }
  });
  return row;
}

function renderHistorySidebar() {
  const list = loadSavedSessions();
  if (els.clearHistoryBtn) els.clearHistoryBtn.hidden = list.length === 0;
  if (els.sidebarClearBtn) els.sidebarClearBtn.hidden = list.length === 0;
  if (els.recentSection) els.recentSection.hidden = list.length === 0;

  const targets = [
    { el: els.historyList, limit: 8, closeDrawerOnOpen: false },
    { el: els.sidebarHistoryList, limit: 15, closeDrawerOnOpen: true },
  ];

  for (const { el, limit, closeDrawerOnOpen } of targets) {
    if (!el) continue;
    el.innerHTML = "";
    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "recent-empty";
      empty.textContent = "还没有探索记录，点上方胶囊或粘贴代码开始吧";
      el.appendChild(empty);
      continue;
    }
    for (const item of list.slice(0, limit)) {
      el.appendChild(buildHistoryItemNode(item, { closeDrawerOnOpen }));
    }
  }
}

function openSavedSession(item) {
  sessionVersion += 1;
  if (activeAbort) activeAbort();
  localEngine.reset();

  learningSession.id = item.id;
  learningSession.title = item.title;
  learningSession.originalQuestion = item.originalQuestion;
  learningSession.step = item.step || 1;
  learningSession.passed = item.passed === true;
  learningSession.acceptedEvidenceCount = item.acceptedEvidenceCount || 0;
  learningSession.reflection = item.reflection || "";
  learningSession.messages = Array.isArray(item.messages) ? [...item.messages] : [];

  localEngine.restoreContextIfIdle(learningSession);

  document.body.classList.remove("is-home");
  document.body.classList.add("is-chat");
  els.welcome.hidden = true;
  els.conversation.hidden = false;
  if (els.quickActions) els.quickActions.hidden = learningSession.passed;
  els.topbarTitle.textContent = learningSession.title || "探索进行中";
  els.conversation.innerHTML = "";

  learningSession.messages.forEach((m, idx) => {
    if (m.role === "user") {
      appendUserMessage(m.content);
    } else {
      const isLast = idx === learningSession.messages.length - 1;
      const { body, bubble } = createAssistantRow(m.stageLabel, m.passed === true);
      bubble.classList.remove("streaming");
      bubble.innerHTML = renderCoachHtml(m.content, m.passed === true);
      if (m.widget || m.flowchartCode || m.bubbleSnapshot) {
        mountConceptLab(body, m.widget, m.flowchartCode, m.bubbleSnapshot);
      }
      const restoredChoices = isLast && m.passed !== true
        ? (Array.isArray(m.choices) && m.choices.length > 0
            ? m.choices
            : inferChoicesFromText(m.content, false))
        : [];
      attachToolsAndFollowups(body, m.content, isLast ? m.followups || [] : [], restoredChoices);
      if (isLast && m.passed === true) {
        appendReflectionCard(body);
      }
    }
  });

  updateProgress(learningSession.step, learningSession.passed);
  renderHistorySidebar();
  scrollToBottom();
}

/* ==================== 引擎状态与探测 ==================== */
function getEffectiveModel() {
  return config.model || serverStatus.defaultModel || "qwen-plus";
}

function shouldUseCloudApi() {
  if (config.engineMode === "local") return false;
  if (config.engineMode === "api") return true;
  return serverStatus.configured;
}

function refreshEngineIndicator() {
  const useCloud = shouldUseCloudApi();
  const modelName = getEffectiveModel();
  const friendlyName = MODEL_SHORT_LABELS[modelName] || modelName;
  if (useCloud) {
    if (els.modeDot) els.modeDot.className = "mode-dot cloud";
    if (els.modelQuickLabel) els.modelQuickLabel.textContent = friendlyName;
    if (els.modeLabel) els.modeLabel.textContent = "百炼在线 · 切换引擎或离线模式…";
  } else {
    if (els.modeDot) els.modeDot.className = "mode-dot local";
    if (els.modelQuickLabel) els.modelQuickLabel.textContent = "本地离线引擎";
    if (els.modeLabel) els.modeLabel.textContent = "本地引擎 · 配置百炼云端模型…";
  }

  els.accessTokenField.hidden = !serverStatus.requiresAccessToken;

  if (serverStatus.configured) {
    els.serverStatusBox.className = "status-box ok";
    els.serverStatusBox.textContent = `服务端已安全配置阿里云百炼 Secret（默认模型：${serverStatus.defaultModel}），前端零密钥暴露。`;
  } else if (serverStatus.available) {
    els.serverStatusBox.className = "status-box";
    els.serverStatusBox.textContent =
      "已检测到 /api/chat 代理，但服务端尚未配置 DASHSCOPE_API_KEY（请在本地 .env 或 Cloudflare Pages Secret 环境变量配置）。当前自动使用内置本地引导引擎。";
  } else {
    els.serverStatusBox.className = "status-box";
    els.serverStatusBox.textContent =
      "当前为纯静态托管模式，正在使用内置本地引导引擎；通过 Git / Wrangler 部署到 Cloudflare Pages 或运行 node server.mjs 即可启用百炼代理。";
  }
}

async function probeServerStatus() {
  try {
    const res = await fetch("/api/chat", { method: "GET" });
    if (res.ok) {
      const data = await res.json();
      serverStatus.available = true;
      serverStatus.configured = Boolean(data.configured);
      serverStatus.requiresAccessToken = Boolean(data.requiresAccessToken);
      if (data.defaultModel) serverStatus.defaultModel = data.defaultModel;
    }
  } catch {
    serverStatus.available = false;
  }
  refreshEngineIndicator();
}

/* ==================== 主题切换（仅存各自设备本机 localStorage，每人独立互不影响） ==================== */
const themeToggleLabel = document.getElementById("theme-toggle-label");
function syncThemeLabel(theme) {
  if (themeToggleLabel) {
    themeToggleLabel.textContent = theme === "dark" ? "切换浅色模式" : "切换深色模式";
  }
}
const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || "light";
document.documentElement.setAttribute("data-theme", savedTheme);
syncThemeLabel(savedTheme);

els.themeToggle.addEventListener("click", () => {
  const cur = document.documentElement.getAttribute("data-theme") || "light";
  const next = cur === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(STORAGE_KEYS.theme, next);
  syncThemeLabel(next);
});

/* ==================== 设置弹窗 ==================== */
function openSettings() {
  els.engineModeSelect.value = config.engineMode;
  els.modelSelect.value = config.model;
  els.accessTokenInput.value = memoryAccessToken;
  refreshEngineIndicator();
  els.settingsModal.hidden = false;
}

function closeSettings() {
  els.settingsModal.hidden = true;
}

els.settingsBtn.addEventListener("click", () => {
  if (els.modelPopover) {
    els.modelPopover.hidden = true;
    els.modelQuickBtn?.setAttribute("aria-expanded", "false");
  }
  openSettings();
});

// 内联模型快速下拉菜单（无需打开弹窗即可 1 秒切 qwen-plus / kimi-k2.5）
function syncModelPopoverActive() {
  if (!els.modelPopover) return;
  const cur = getEffectiveModel();
  els.modelPopover.querySelectorAll(".model-opt").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.model === cur);
  });
}

if (els.modelQuickBtn && els.modelPopover) {
  els.modelQuickBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const opening = els.modelPopover.hidden;
    els.modelPopover.hidden = !opening;
    els.modelQuickBtn.setAttribute("aria-expanded", String(opening));
    if (opening) syncModelPopoverActive();
  });

  els.modelPopover.querySelectorAll(".model-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      config.model = btn.dataset.model;
      localStorage.setItem(STORAGE_KEYS.model, config.model);
      els.modelPopover.hidden = true;
      els.modelQuickBtn.setAttribute("aria-expanded", "false");
      refreshEngineIndicator();
    });
  });

  document.addEventListener("click", (e) => {
    if (!els.modelPopover.hidden && !e.target.closest(".model-picker-wrap")) {
      els.modelPopover.hidden = true;
      els.modelQuickBtn.setAttribute("aria-expanded", "false");
    }
  });
}

if (els.clearHistoryBtn) {
  els.clearHistoryBtn.addEventListener("click", () => {
    saveSessionsList([]);
    renderHistorySidebar();
  });
}

if (els.sidebarClearBtn) {
  els.sidebarClearBtn.addEventListener("click", () => {
    saveSessionsList([]);
    renderHistorySidebar();
  });
}

if (els.sidebarToggle) {
  els.sidebarToggle.addEventListener("click", () => {
    setSidebarOpen(!document.body.classList.contains("sidebar-open"));
  });
}
if (els.sidebarClose) {
  els.sidebarClose.addEventListener("click", () => setSidebarOpen(false));
}
if (els.sidebarBackdrop) {
  els.sidebarBackdrop.addEventListener("click", () => setSidebarOpen(false));
}
if (els.sidebarNewChat) {
  els.sidebarNewChat.addEventListener("click", () => {
    setSidebarOpen(false);
    resetChat();
  });
}
if (els.sidebarSettingsBtn) {
  els.sidebarSettingsBtn.addEventListener("click", () => {
    setSidebarOpen(false);
    openSettings();
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("sidebar-open")) {
    setSidebarOpen(false);
  }
});

els.settingsClose.addEventListener("click", closeSettings);
els.settingsModal.addEventListener("click", (e) => {
  if (e.target === els.settingsModal) closeSettings();
});
els.settingsForm.addEventListener("submit", (e) => {
  e.preventDefault();
  config.engineMode = els.engineModeSelect.value;
  config.model = els.modelSelect.value;
  memoryAccessToken = els.accessTokenInput.value.trim();

  localStorage.setItem(STORAGE_KEYS.mode, config.engineMode);
  localStorage.setItem(STORAGE_KEYS.model, config.model);
  refreshEngineIndicator();
  closeSettings();
});

/* ==================== 3 步闯关进度灯 ==================== */
function updateProgress(step, passed, findingProgress = null) {
  if (!step || step <= 0) {
    els.progressPill.hidden = true;
    return;
  }
  els.progressPill.hidden = false;
  els.progressPill.classList.toggle("passed", passed === true);
  const dots = els.progressPill.querySelectorAll(".step-dot");
  dots.forEach((dot) => {
    const n = Number(dot.dataset.step);
    dot.classList.remove("active", "done");
    if (passed === true || n < step) {
      dot.classList.add("done");
      dot.textContent = "✓";
    } else if (n === step) {
      dot.classList.add("active");
      dot.textContent = String(n);
    } else {
      dot.textContent = String(n);
    }
  });
  if (passed === true) {
    els.progressText.textContent = "已通关";
  } else if (findingProgress && findingProgress.total > 1) {
    els.progressText.textContent = `第 ${findingProgress.current}/${findingProgress.total} 项 · 第 ${step}/3 步`;
  } else {
    els.progressText.textContent = `第 ${step}/3 步`;
  }
}

/* ==================== 输入框自适应 ==================== */
function autoResize() {
  els.input.style.height = "auto";
  const nextHeight = Math.min(els.input.scrollHeight, 180);
  els.input.style.height = `${nextHeight}px`;
  els.input.style.overflowY = els.input.scrollHeight > 180 ? "auto" : "hidden";
  els.sendBtn.classList.toggle("ready", els.input.value.trim().length > 0);
}

els.input.addEventListener("input", autoResize);
els.input.addEventListener("compositionstart", () => {
  isComposing = true;
});
els.input.addEventListener("compositionend", () => {
  isComposing = false;
});
els.input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !isComposing) {
    e.preventDefault();
    els.form.requestSubmit();
  }
});

/* ==================== 核心追问自动高亮渲染 ==================== */
function renderCoachHtml(markdownText, passed) {
  if (passed === true || !markdownText) {
    return renderMarkdown(markdownText);
  }
  // 将最后一段包含问号（且不是代码块/引用块）的核心追问拆出来放进独立蓝色高亮框
  const blocks = markdownText.trim().split(/\n\n+/);
  if (blocks.length >= 2) {
    const last = blocks[blocks.length - 1].trim();
    const isPlainQuestion =
      /[？?]/.test(last) &&
      !last.startsWith("```") &&
      !last.startsWith(">") &&
      !last.startsWith("---") &&
      !last.includes("```");
    if (isPlainQuestion) {
      const lead = blocks.slice(0, -1).join("\n\n");
      return (
        renderMarkdown(lead) +
        `<div class="question-callout">` +
          `<div class="question-callout-label">这一步请你思考</div>` +
          `<div class="question-callout-body">${renderMarkdown(last)}</div>` +
        `</div>`
      );
    }
  }
  return renderMarkdown(markdownText);
}

/* ==================== 严格解析大模型状态标记 ==================== */
export function parseSocraticPayload(rawText) {
  const markerIdx = rawText.lastIndexOf("<!--SOCRATIC:");
  if (markerIdx === -1) {
    const partialIdx = rawText.lastIndexOf("<!--");
    const visible =
      partialIdx !== -1 && rawText.length - partialIdx < 24
        ? rawText.slice(0, partialIdx).trimEnd()
        : rawText;
    return { visible, meta: null };
  }

  const visible = rawText.slice(0, markerIdx).trimEnd();
  const tail = rawText.slice(markerIdx);
  const match = tail.match(/<!--SOCRATIC:(\{[\s\S]*?\})-->/);
  if (!match) return { visible, meta: null };

  try {
    const rawMeta = JSON.parse(match[1]);
    // 严格校验字段类型与跨字段一致性：拒绝 step 越界、step<4 且 passed=true、step=4 且 passed!=true
    if (
      !rawMeta ||
      typeof rawMeta !== "object" ||
      !Number.isInteger(rawMeta.step) ||
      rawMeta.step < 1 ||
      rawMeta.step > 4 ||
      typeof rawMeta.passed !== "boolean"
    ) {
      return { visible, meta: null };
    }
    if ((rawMeta.step < 4 && rawMeta.passed === true) || (rawMeta.step === 4 && rawMeta.passed !== true)) {
      return { visible, meta: null };
    }

    const validWidget =
      typeof rawMeta.widget === "string" &&
      ["bubble_sort", "binary_search", "palindrome", "fibonacci", "zero_division", "sql_injection"].includes(
        rawMeta.widget
      )
        ? rawMeta.widget
        : null;

    const validChoices =
      rawMeta.passed === true || !Array.isArray(rawMeta.choices)
        ? []
        : [...new Set(
            rawMeta.choices
              .filter((c) => typeof c === "string")
              .map((c) => c.trim().replace(/^[A-DＡ-Ｄ1-4][\.、:：\)\s]+/i, "").trim())
              .filter((c) => c.length > 0 && c.length <= 48)
          )].slice(0, 4);

    return {
      visible,
      meta: {
        step: rawMeta.step,
        passed: rawMeta.passed,
        widget: validWidget,
        stageLabel: typeof rawMeta.stageLabel === "string" ? rawMeta.stageLabel : "",
        choices: validChoices,
        // 由程序统一提供安全动作按钮，绝不信任模型自由文本 followups 以防剧透
        followups:
          rawMeta.passed === true
            ? []
            : ["给我一点提示", "换一个更小的例子带我推", "给我带空白的填空框架"],
      },
    };
  } catch {
    return { visible, meta: null };
  }
}

/* ==================== 候选答案选项智能提取（云端兜底 + 本地离线通用） ==================== */
function shuffleChoicesDeterministic(list, seedText) {
  const arr = [...list];
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const j = hash % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function inferChoicesFromText(markdownText, passed = false) {
  if (passed || !markdownText || typeof markdownText !== "string") return [];
  const text = markdownText.trim();
  if (!text) return [];

  const buildWithHint = (rawOptions, skipShuffle = false) => {
    const clean = [...new Set(rawOptions.map((s) => String(s).trim()).filter(Boolean))].slice(0, 3);
    if (clean.length < 2) return [];
    const ordered = skipShuffle ? clean : shuffleChoicesDeterministic(clean, text);
    return [...ordered, "不太确定，给我一点提示"];
  };

  // 1. 优先识别题干中明确给出的「`A` 还是 `B`」二选一表达式（例如：`mid - 1` 还是 `mid`）
  const codeOrMatch = text.match(/`([^`\n]{1,28})`\s*[，,]?\s*还是\s*`([^`\n]{1,28})`/);
  if (codeOrMatch) {
    const a = codeOrMatch[1].trim();
    const b = codeOrMatch[2].trim();
    const pair = [a, b];
    const joined = `${a}|${b}`.toLowerCase();
    if (joined.includes("mid - 1") && !joined.includes("mid + 1")) {
      pair.push("mid + 1");
    } else if (joined.includes("mid + 1") && !joined.includes("mid - 1")) {
      pair.push("mid - 1");
    } else if ((joined.includes("true") && joined.includes("false"))) {
      pair.push("会直接报错");
    } else if (joined.includes("0") && joined.includes("i + 1")) {
      pair.push("i - 1");
    } else if (joined.includes("left") && joined.includes("right")) {
      pair.push("两边都不变");
    }
    return buildWithHint(pair);
  }

  // 2. 识别自然语言里的「返回 0，还是报错？」等显式二选一
  if (/返回\s*`?0`?\s*[，,]?\s*还是\s*报错/.test(text) || (/空列表/.test(text) && /除/.test(text))) {
    return buildWithHint([
      "会报 ZeroDivisionError（除零错误）",
      "会自动返回 0",
      "会返回 None，不会报错",
    ]);
  }

  // 3. 高频经典题型与考官追问精准候选集
  if (/right\s*=\s*_|右边界.*缩|搜左半边/.test(text)) {
    return buildWithHint(["mid - 1", "mid", "mid + 1"]);
  }
  if (/left\s*=\s*_|左边界.*缩|搜右半边/.test(text)) {
    return buildWithHint(["mid + 1", "mid", "mid - 1"]);
  }
  if (/还需要比较末尾|冒泡.*第\s*2\s*趟|末尾这个/.test(text)) {
    return buildWithHint([
      "不需要，末尾最大值已经归位了",
      "还需要，每趟都要从头比到最后一个",
      "只比较最后两个元素就行",
    ]);
  }
  if (/5\s*和\s*3|要不要交换|冒泡排序/.test(text) && /交换|比较/.test(text)) {
    return buildWithHint([
      "需要交换，把更大的数往右推",
      "不用交换，保持原位不变",
      "直接结束整个排序循环",
    ]);
  }
  if (/total\s*=\s*0|前两门成绩|清零/.test(text)) {
    return buildWithHint([
      "把 total = 0 移到 for 循环外面",
      "把 total = 0 留在循环里面不动",
      "把 total += score 改成 total = score",
    ]);
  }
  if (/回文/.test(text)) {
    if (/第\s*1\s*个字母.*哪个位置/.test(text)) {
      return buildWithHint(["和最后一个字母对比", "和第 2 个字母对比", "只看最中间那个字母"]);
    }
    if (/切片|双指针/.test(text)) {
      return buildWithHint([
        "切片步长写 ::-1，不等时返回 False",
        "切片步长写 ::1，不等时返回 True",
        "直接判断 len(s) % 2 == 0",
      ]);
    }
    if (/Race car|大小写|空格/.test(text)) {
      return buildWithHint([
        "会返回 False，需要先转小写并去空格",
        "会直接返回 True，无需预处理",
        "会直接触发语法报错",
      ]);
    }
  }
  if (/斐波那契|fib\(/.test(text)) {
    if (/不写.*if|终止条件/.test(text)) {
      return buildWithHint([
        "会无限递归下去直到栈溢出报错",
        "会自动返回 0 并正常结束",
        "只执行一次就退出",
      ]);
    }
    if (/计算几次|fib\(2\)/.test(text)) {
      return buildWithHint(["一共会被计算 2 次", "只会被计算 1 次", "一共会被计算 4 次"]);
    }
  }
  if (/阶乘|累乘/.test(text)) {
    if (/初始化为/.test(text)) {
      return buildWithHint(["不能，应该初始化为 1", "可以，初始化为 0 没问题", "应该初始化为 -1"]);
    }
    if (/递归|0!|n == 0/.test(text)) {
      return buildWithHint(["返回 1", "返回 0", "返回 n"]);
    }
  }
  if (/素数|质数/.test(text)) {
    if (/n\s*=\s*1|负数/.test(text)) {
      return buildWithHint(["直接返回 False（不是素数）", "返回 True（是素数）", "返回 None"]);
    }
    if (/整除|运算符/.test(text)) {
      return buildWithHint([
        "用 % 取余判断是否等于 0，找到因数立刻返回 False",
        "用 // 整除判断，必须把循环全部跑完",
        "用 != 判断是否不相等",
      ]);
    }
  }
  if (/去重|set\(/.test(text)) {
    if (/靠谱吗/.test(text)) {
      return buildWithHint([
        "不靠谱，set 是无序的可能打乱原顺序",
        "靠谱，set 会自动保持原顺序",
        "会直接报错无法转换",
      ]);
    }
    if (/先检查什么条件/.test(text)) {
      return buildWithHint(["if x not in result:", "if x in result:", "if x == result[0]:"]);
    }
  }
  if (/两数之和|two\s*sum/i.test(text)) {
    if (/j.*从/.test(text)) {
      return buildWithHint([
        "从 i + 1 开始，避免和自己相加及重复配对",
        "从 0 开始，每个元素都要重新配一遍",
        "从 i - 1 开始往前遍历",
      ]);
    }
    if (/另一半|数据结构/.test(text)) {
      return buildWithHint([
        "target - x，用字典（哈希表）O(1) 查找",
        "target + x，用普通列表逐个查找",
        "x - target，用集合存下标",
      ]);
    }
  }
  if (/SQL|注入/i.test(text)) {
    return buildWithHint([
      "改用参数化查询（占位符 ? 传参）",
      "继续用 + 号拼接用户输入",
      "只把输入框里的空格删掉即可",
    ]);
  }

  // 4. 通用兜底：若题干有明确反问，提供 3 个自然思考路径供点选
  return [
    "我有初步思路，给我一点提示核对",
    "拿一个最小输入例子带我推一遍",
    "给我一个带空白的填空脚手架",
  ];
}

/* ==================== 渲染消息与复盘收获卡 ==================== */
function scrollToBottom() {
  window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
}

function appendUserMessage(text) {
  const row = document.createElement("div");
  row.className = "msg-row user";

  const body = document.createElement("div");
  body.className = "msg-body";

  const bubble = document.createElement("div");
  bubble.className = "bubble user" + (looksLikeCode(text) ? " is-code" : "");
  bubble.textContent = text;

  body.appendChild(bubble);
  row.appendChild(body);
  els.conversation.appendChild(row);
  scrollToBottom();
}

function createAssistantRow(stageLabel, passed) {
  const row = document.createElement("div");
  row.className = "msg-row assistant";

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.innerHTML = `<img src="logo.svg?v=5.2" class="avatar-logo-img" width="28" height="28" alt="启思小答">`;

  const body = document.createElement("div");
  body.className = "msg-body";

  const badge = document.createElement("div");
  badge.className = "stage-badge" + (passed === true ? " passed" : "");
  badge.textContent = stageLabel || "引导思考中…";
  body.appendChild(badge);

  const bubble = document.createElement("div");
  bubble.className = "bubble assistant streaming" + (passed === true ? " passed-bubble" : "");
  body.appendChild(bubble);

  row.appendChild(avatar);
  row.appendChild(body);
  els.conversation.appendChild(row);
  scrollToBottom();

  return { row, body, badge, bubble };
}

function launchPassConfetti() {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.className = "confetti-canvas";
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  document.body.appendChild(canvas);

  const colors = ["#34d399", "#60a5fa", "#38bdf8", "#f59e0b", "#fb7185", "#a78bfa", "#f8fafc"];
  const particles = Array.from({ length: 64 }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.35;
    const speed = 7 + Math.random() * 11;
    return {
      x: w * (0.25 + Math.random() * 0.5),
      y: h * 0.62,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      size: 4 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.24,
      alpha: 1,
    };
  });

  const start = performance.now();
  const duration = 1450;
  const tick = (now) => {
    const elapsed = now - start;
    ctx.clearRect(0, 0, w, h);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.vx *= 0.985;
      p.rot += p.vrot;
      p.alpha = Math.max(0, 1 - elapsed / duration);
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.62);
      ctx.restore();
    }
    if (elapsed < duration) {
      requestAnimationFrame(tick);
    } else {
      canvas.remove();
    }
  };
  requestAnimationFrame(tick);
}

function appendReflectionCard(body, celebrate = false) {
  if (celebrate) launchPassConfetti();
  const myVersion = sessionVersion;
  const topicSource = [
    learningSession.originalQuestion || "",
    learningSession.title || "",
    learningSession.messages.map((m) => m.content || "").slice(0, 2).join(" "),
  ].join(" ");
  const matchedProblem = matchProblemByTopic(topicSource);

  const card = document.createElement("div");
  card.className = "reflection-card practice-next-card";

  const title = document.createElement("div");
  title.className = "reflection-title";
  title.textContent = "🎉 推导通关！马上用同类实战题检验手感";

  const sub = document.createElement("p");
  sub.className = "reflection-sub";
  sub.textContent = "原理已经想明白了，趁热打铁去实战题库亲手写一遍、跑通全部测试用例：";

  const preview = document.createElement("div");
  preview.className = "practice-next-preview";
  preview.innerHTML =
    `<div class="practice-next-meta">` +
      `<span class="practice-next-badge">匹配同类题 · ${matchedProblem.topic}</span>` +
      `<span class="practice-next-tag">${matchedProblem.difficulty} · ${matchedProblem.duration}</span>` +
    `</div>` +
    `<div class="practice-next-title">${matchedProblem.title}</div>` +
    `<div class="practice-next-desc">${matchedProblem.desc}</div>`;

  card.appendChild(title);
  card.appendChild(sub);
  card.appendChild(preview);

  const actions = document.createElement("div");
  actions.className = "reflection-actions practice-next-actions";

  let countdownTimer = null;
  let canceled = false;
  const clearCountdown = () => {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  };

  const openMatchedPractice = () => {
    clearCountdown();
    if (cancelBtn) cancelBtn.hidden = true;
    goBtn.textContent = "立即去做这道同类实战题 →";
    practiceCtrl?.openModal({ topicText: topicSource });
  };

  const goBtn = document.createElement("button");
  goBtn.type = "button";
  goBtn.className = "reflection-save-btn practice-go-btn";
  goBtn.textContent = celebrate ? "立即去做这道实战题（3s 后自动跳转）→" : "立即去做这道同类实战题 →";
  goBtn.addEventListener("click", openMatchedPractice);

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "tool-btn";
  cancelBtn.textContent = "先留在这里";
  cancelBtn.hidden = !celebrate;
  cancelBtn.addEventListener("click", () => {
    canceled = true;
    clearCountdown();
    cancelBtn.hidden = true;
    goBtn.textContent = "立即去做这道同类实战题 →";
  });

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "tool-btn";
  nextBtn.textContent = "＋ 探索下一道题";
  nextBtn.addEventListener("click", () => {
    canceled = true;
    clearCountdown();
    resetChat();
  });

  actions.appendChild(goBtn);
  actions.appendChild(cancelBtn);
  actions.appendChild(nextBtn);
  card.appendChild(actions);

  body.appendChild(card);

  // 刚通关时倒计时 3 秒自动打开对应的同类实战题弹窗（可点击“先留在这里”取消）
  if (celebrate) {
    let remain = 3;
    countdownTimer = setInterval(() => {
      if (canceled || myVersion !== sessionVersion || !card.isConnected) {
        clearCountdown();
        return;
      }
      remain -= 1;
      if (remain <= 0) {
        openMatchedPractice();
      } else {
        goBtn.textContent = `立即去做这道实战题（${remain}s 后自动跳转）→`;
      }
    }, 1000);
  }
}

function attachToolsAndFollowups(body, rawMarkdown, followups = [], choices = []) {
  if (Array.isArray(choices) && choices.length > 0) {
    const picker = document.createElement("div");
    picker.className = "choice-picker";

    const header = document.createElement("div");
    header.className = "choice-picker-header";
    header.innerHTML =
      `<span class="choice-picker-title">选一个你的判断</span>` +
      `<span class="choice-picker-sub">点选直接作答，也可以在下方打字说明理由</span>`;
    picker.appendChild(header);

    const grid = document.createElement("div");
    grid.className = "choice-grid";
    const letters = ["A", "B", "C", "D"];

    choices.slice(0, 4).forEach((text, idx) => {
      const isHint = /提示|例子|填空|脚手架|不确定/.test(text);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `choice-option${isHint ? " is-hint" : ""}`;

      const badge = document.createElement("span");
      badge.className = "choice-badge";
      badge.textContent = isHint ? "?" : letters[idx] || String(idx + 1);

      const label = document.createElement("span");
      label.className = "choice-text";
      label.textContent = text;

      btn.appendChild(badge);
      btn.appendChild(label);

      btn.addEventListener("click", () => {
        if (isStreaming || picker.classList.contains("is-answered")) return;
        picker.classList.add("is-answered");
        btn.classList.add("is-selected");
        grid.querySelectorAll(".choice-option").forEach((el) => {
          el.disabled = true;
        });
        sendMessage(text);
      });

      grid.appendChild(btn);
    });

    picker.appendChild(grid);
    body.appendChild(picker);
  }

  const tools = document.createElement("div");
  tools.className = "assistant-tools";

  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.className = "tool-btn";
  copyBtn.textContent = "复制";
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(rawMarkdown);
      copyBtn.textContent = "已复制";
      setTimeout(() => {
        copyBtn.textContent = "复制";
      }, 1500);
    } catch {
      copyBtn.textContent = "复制失败";
    }
  });

  const practiceBtn = document.createElement("button");
  practiceBtn.type = "button";
  practiceBtn.className = "tool-btn practice-cta-btn";
  practiceBtn.innerHTML = `<svg class="ic xs" aria-hidden="true"><use href="#ic-trophy"/></svg><span>进入实战训练</span>`;
  practiceBtn.addEventListener("click", () => {
    practiceCtrl?.openModal({ topicText: learningSession.originalQuestion || rawMarkdown });
  });

  tools.appendChild(copyBtn);
  tools.appendChild(practiceBtn);
  body.appendChild(tools);

  if (Array.isArray(followups) && followups.length > 0) {
    const wrap = document.createElement("div");
    wrap.className = "followups";
    for (const text of followups.slice(0, 3)) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "followup-chip";
      chip.textContent = text;
      chip.addEventListener("click", () => {
        if (isStreaming) return;
        sendMessage(text);
      });
      wrap.appendChild(chip);
    }
    body.appendChild(wrap);
  }
}

function setStreamingUI(active, status = "") {
  isStreaming = active;
  els.sendBtn.disabled = active;
  els.stopBtn.hidden = !active;
  els.statusText.textContent = status;
}

/* ==================== 引擎 A：阿里云百炼真实 SSE 流式调用 ==================== */
async function runCloudApiTurn(userText, isSubstantiveAttempt) {
  const myVersion = sessionVersion;
  const model = getEffectiveModel();
  const friendlyModel = MODEL_SHORT_LABELS[model] || model;
  setStreamingUI(true, "思考中…");
  const { body, badge, bubble } = createAssistantRow(`${friendlyModel} · 思考引导中`, false);

  // 0 毫秒即时弹出概念微实验或代码流程图（同一会话若已展示过实验或完成态快照，后续追问绝不重复插入初始实验）
  const alreadyHasLab = learningSession.messages.some((m) => m.widget || m.bubbleSnapshot);
  const instantWidget =
    !alreadyHasLab && !isSubstantiveAttempt ? inferWidgetForFirstTurn(userText) : null;
  const instantFlowchart =
    !alreadyHasLab && !instantWidget && !isSubstantiveAttempt && looksLikeCode(userText)
      ? userText
      : null;
  let labMountedEarly = false;
  if (instantWidget || instantFlowchart) {
    mountConceptLab(body, instantWidget, instantFlowchart);
    labMountedEarly = true;
  }

  const controller = new AbortController();
  activeAbort = () => controller.abort();

  const headers = { "Content-Type": "application/json" };
  if (memoryAccessToken) {
    headers["X-Access-Token"] = memoryAccessToken;
  }

  let rawAccumulated = "";
  let streamCompletedNormally = false;
  try {
    const apiMessages = learningSession.messages.map((m, idx) => ({
      role: m.role,
      content:
        idx === learningSession.messages.length - 1 && m.role === "user" && config.language
          ? `${m.content}\n\n[用户当前选择的编程语言偏好：${config.language}，若涉及代码示例或语法说明请优先使用 ${config.language}]`
          : m.content,
    }));
    const res = await fetch("/api/chat", {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: apiMessages,
      }),
    });

    if (myVersion !== sessionVersion) return;

    if (!res.ok) {
      let errMsg = `HTTP ${res.status}`;
      try {
        const errJson = await res.json();
        errMsg = errJson.error || errMsg;
      } catch {
        // ignore
      }
      throw new Error(errMsg);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let sseBuffer = "";
    let rafPending = false;

    const flushRender = () => {
      rafPending = false;
      if (myVersion !== sessionVersion) return;
      const { visible } = parseSocraticPayload(rawAccumulated);
      bubble.innerHTML = renderMarkdown(visible || "…");
    };

    const processSseLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) return;
      const payload = trimmed.slice(5).trim();
      if (payload === "[DONE]") {
        streamCompletedNormally = true;
        return;
      }
      try {
        const parsed = JSON.parse(payload);
        const choice = parsed?.choices?.[0];
        if (choice?.finish_reason === "stop") streamCompletedNormally = true;
        const delta = choice?.delta?.content;
        if (typeof delta === "string" && delta.length > 0) {
          rawAccumulated += delta;
          if (!rafPending) {
            rafPending = true;
            requestAnimationFrame(flushRender);
          }
        }
      } catch {
        // ignore malformed partial json
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (myVersion !== sessionVersion) {
        reader.cancel().catch(() => {});
        return;
      }
      if (done) break;
      sseBuffer += decoder.decode(value, { stream: true });

      const lines = sseBuffer.split(/\r?\n/);
      sseBuffer = lines.pop() || "";
      for (const line of lines) processSseLine(line);
    }

    // 刷新尾部 UTF-8 与无换行尾帧，防止丢字
    sseBuffer += decoder.decode();
    if (sseBuffer.trim()) {
      for (const line of sseBuffer.split(/\r?\n/)) processSseLine(line);
    }

    if (myVersion !== sessionVersion) return;

    const { visible, meta } = parseSocraticPayload(rawAccumulated);
    const finalText = visible || "（模型未返回内容，请重试）";

    if (isSubstantiveAttempt && streamCompletedNormally) {
      learningSession.acceptedEvidenceCount += 1;
    }

    // 必须流正常完成 + 元数据严格合法 + 至少 3 次实质性作答证据（不含原题与求助）才允许通关
    const allowPass =
      streamCompletedNormally &&
      meta?.passed === true &&
      learningSession.acceptedEvidenceCount >= 3;
    const step = allowPass
      ? 4
      : Math.min(3, meta?.step || Math.max(1, learningSession.step));
    learningSession.step = step;
    learningSession.passed = allowPass;

    const stageLabel = allowPass
      ? meta?.stageLabel || "通关绿灯 · 独立推导完成"
      : meta?.stageLabel || `${friendlyModel} · 第 ${step} 步`;
    const followups = [];
    const choices = allowPass
      ? []
      : meta?.choices && meta.choices.length >= 2
        ? [...meta.choices.slice(0, 3), "不太确定，给我一点提示"]
        : inferChoicesFromText(finalText, false);
    const topicText = learningSession.originalQuestion || userText;
    const safeMetaWidget = isWidgetRelevantToPrompt(meta?.widget, topicText) ? meta.widget : null;
    const resolvedWidget = alreadyHasLab
      ? null
      : safeMetaWidget ||
        instantWidget ||
        (step === 1 && !isSubstantiveAttempt ? inferWidgetForFirstTurn(topicText) : null);
    const flowchartCode =
      !alreadyHasLab && !resolvedWidget && step === 1 && !isSubstantiveAttempt && looksLikeCode(userText)
        ? userText
        : null;

    badge.textContent = stageLabel;
    badge.classList.toggle("passed", allowPass);
    bubble.classList.remove("streaming");
    bubble.classList.toggle("passed-bubble", allowPass);
    bubble.innerHTML = renderCoachHtml(finalText, allowPass);
    if (!labMountedEarly && (resolvedWidget || flowchartCode)) {
      mountConceptLab(body, resolvedWidget, flowchartCode);
    }
    attachToolsAndFollowups(body, finalText, followups, choices);
    if (allowPass) {
      if (els.quickActions) els.quickActions.hidden = true;
      appendReflectionCard(body, true);
    }
    updateProgress(step, allowPass);

    learningSession.messages.push({
      role: "assistant",
      content: finalText,
      stageLabel,
      passed: allowPass,
      widget: resolvedWidget,
      flowchartCode,
      followups,
      choices,
    });
    persistCurrentSession();

    setStreamingUI(false, "");
    activeAbort = null;
    els.input.focus();
    scrollToBottom();
  } catch (err) {
    if (myVersion !== sessionVersion) return;
    if (err.name === "AbortError") {
      const { visible } = parseSocraticPayload(rawAccumulated);
      bubble.classList.remove("streaming");
      bubble.innerHTML = renderMarkdown(visible || "已停止生成。");
      setStreamingUI(false, "");
      activeAbort = null;
      return;
    }

    if (config.engineMode === "auto") {
      localEngine.restoreContextIfIdle(learningSession);
      const localRes = localEngine.reply(userText);
      learningSession.step = localRes.step;
      learningSession.passed = localRes.passed === true;

      const stageLabel = "百炼暂不可用 · 已保留上下文切换本地引擎";
      const fallbackText = `> 提示：连接阿里云百炼失败（${err.message}），已自动保留原题进度切换本地引导引擎。\n\n${localRes.content}`;
      badge.textContent = stageLabel;
      bubble.classList.remove("streaming");
      bubble.classList.toggle("passed-bubble", localRes.passed === true);
      bubble.innerHTML = renderCoachHtml(fallbackText, localRes.passed === true);
      const fallbackChoices =
        localRes.passed === true || localRes.step === 0
          ? []
          : inferChoicesFromText(localRes.content, false);
      attachToolsAndFollowups(body, localRes.content, [], fallbackChoices);
      if (localRes.passed === true) {
        if (els.quickActions) els.quickActions.hidden = true;
        appendReflectionCard(body, true);
      }
      updateProgress(localRes.step, localRes.passed === true);

      learningSession.messages.push({
        role: "assistant",
        content: localRes.content,
        stageLabel: localRes.stageLabel,
        passed: localRes.passed === true,
        followups: [],
        choices: fallbackChoices,
      });
      persistCurrentSession();
    } else {
      badge.textContent = "阿里云百炼调用失败";
      bubble.classList.remove("streaming");
      bubble.innerHTML = renderMarkdown(
        `调用阿里云百炼失败：**${err.message}**\n\n请检查服务端 \`.env\` / Cloudflare Secret 配置或点右上角切回「本地引擎」。`
      );
    }

    setStreamingUI(false, "");
    activeAbort = null;
    els.input.focus();
    scrollToBottom();
  }
}

/* ==================== 引擎 B：纯本地离线启发式流式输出 ==================== */
function runLocalTurn(userText) {
  const myVersion = sessionVersion;
  const result = localEngine.reply(userText);
  learningSession.step = result.step;
  learningSession.passed = result.passed === true;
  if (result.evidenceAccepted) {
    learningSession.acceptedEvidenceCount += 1;
  }
  setStreamingUI(true, "思考中…");

  const { body, bubble } = createAssistantRow(result.stageLabel, result.passed === true);
  const fullText = result.content;
  let cursor = 0;
  let aborted = false;
  let timerId = null;
  let rafId = null;

  activeAbort = () => {
    aborted = true;
    if (timerId) clearTimeout(timerId);
    if (rafId) cancelAnimationFrame(rafId);
  };

  const finish = () => {
    if (myVersion !== sessionVersion) return;
    const shown = aborted ? fullText.slice(0, Math.max(cursor, 20)) : fullText;
    const flowchartCode = !result.widget && result.step === 1 && looksLikeCode(userText) ? userText : null;
    bubble.classList.remove("streaming");
    bubble.innerHTML = renderCoachHtml(shown, result.passed === true);
    if (result.widget || flowchartCode) mountConceptLab(body, result.widget, flowchartCode);
    // 引导进行中渲染候选答案选项卡片，让用户可以直接点选或手打作答
    const chips = result.step === 0 ? result.followups : [];
    const localChoices =
      result.passed === true || result.step === 0
        ? []
        : inferChoicesFromText(shown, false);
    attachToolsAndFollowups(body, fullText, chips, localChoices);
    if (result.passed === true) {
      if (els.quickActions) els.quickActions.hidden = true;
      appendReflectionCard(body, true);
    }
    updateProgress(result.step, result.passed === true, result.findingProgress || null);

    learningSession.messages.push({
      role: "assistant",
      content: shown,
      stageLabel: result.stageLabel,
      passed: result.passed === true,
      widget: result.widget || null,
      flowchartCode,
      followups: chips,
      choices: localChoices,
    });
    persistCurrentSession();

    setStreamingUI(false, "");
    activeAbort = null;
    els.input.focus();
    scrollToBottom();
  };

  const stepTick = () => {
    if (myVersion !== sessionVersion) return;
    if (aborted) {
      finish();
      return;
    }
    cursor = Math.min(fullText.length, cursor + 8);
    bubble.innerHTML = renderMarkdown(fullText.slice(0, cursor));
    if (cursor < fullText.length) {
      rafId = requestAnimationFrame(stepTick);
    } else {
      finish();
    }
  };

  timerId = setTimeout(() => {
    if (myVersion !== sessionVersion) return;
    if (!aborted) rafId = requestAnimationFrame(stepTick);
    else finish();
  }, 130);
}

/* ==================== 发送与重置 ==================== */
function enterConversationView() {
  document.body.classList.remove("is-home");
  document.body.classList.add("is-chat");
  els.welcome.hidden = true;
  els.conversation.hidden = false;
  if (els.quickActions) els.quickActions.hidden = false;
}

function sendMessage(rawText) {
  const text = rawText.trim();
  if (!text || isStreaming) return;

  enterConversationView();
  appendUserMessage(text);

  const isFirstPrompt = !learningSession.id;
  if (isFirstPrompt) {
    learningSession.id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    learningSession.title = deriveSessionTitle(text);
    learningSession.originalQuestion = text;
    els.topbarTitle.textContent = learningSession.title;
  }

  const isHelpOrSpoiler =
    /^[💡🧪🧱🔍🤔🛡️]/.test(text) ||
    /^(给点提示|给我一点提示|换个例子|填空框架|直接给我完整答案吧|不太确定，给我一点提示|我有初步思路，给我一点提示核对|拿一个最小输入例子带我推一遍|给我一个带空白的填空脚手架)$/.test(text);
  const isSubstantiveAttempt = !isFirstPrompt && !isHelpOrSpoiler && text.length >= 1;

  learningSession.messages.push({ role: "user", content: text });
  persistCurrentSession();

  els.input.value = "";
  autoResize();

  if (shouldUseCloudApi()) {
    runCloudApiTurn(text, isSubstantiveAttempt);
  } else {
    runLocalTurn(text);
  }
}

function resetChat() {
  sessionVersion += 1;
  if (activeAbort) activeAbort();
  setStreamingUI(false, "");
  localEngine.reset();
  learningSession.reset();
  document.body.classList.remove("is-chat");
  document.body.classList.add("is-home");
  els.conversation.innerHTML = "";
  els.conversation.hidden = true;
  els.welcome.hidden = false;
  if (els.quickActions) els.quickActions.hidden = true;
  els.topbarTitle.textContent = "启思小答";
  updateProgress(0, false);
  renderHistorySidebar();
  els.input.value = "";
  autoResize();
  els.input.focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ==================== 事件绑定 ==================== */
els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  sendMessage(els.input.value);
});

// 光标跟随镜面边框微光
els.form.addEventListener("pointermove", (e) => {
  const rect = els.form.getBoundingClientRect();
  els.form.style.setProperty("--mx", `${(e.clientX - rect.left).toFixed(1)}px`);
  els.form.style.setProperty("--my", `${(e.clientY - rect.top).toFixed(1)}px`);
});

els.stopBtn.addEventListener("click", () => {
  if (activeAbort) activeAbort();
});

els.newChatBtn.addEventListener("click", resetChat);
els.brandHome.addEventListener("click", (e) => {
  e.preventDefault();
  resetChat();
});

function launchStarterPrompt(id) {
  if (id === "topic_bubble") {
    // 点击冒泡排序胶囊，0 毫秒直接进入互动演算板并绑定完成态考官接手！
    enterConversationView();
    els.conversation.innerHTML = "";
    localEngine.reset();
    learningSession.reset();
    learningSession.id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    learningSession.title = "冒泡排序 · 可视化原理理解";
    learningSession.originalQuestion = STARTER_PROMPTS.topic_bubble;
    learningSession.step = 1;
    els.topbarTitle.textContent = learningSession.title;
    const { body, bubble } = createAssistantRow("第 1 步 · 先通过可视化动画直观理解原理", false);
    bubble.classList.remove("streaming");
    bubble.innerHTML = renderCoachHtml(
      "先不直接背代码！点下面 **▶ 开始** 或 **→ 单步**，观察每一轮最大的数是怎么变绿归位的；看懂现象后，点右下角按钮进入 **3 步考官追问与填空**，彻底吃透内层边界和代码写法。",
      false
    );
    const lab = createConceptWidget("bubble_sort", {
      onStartCoach: (res) => startCoachFromBubbleLab(res),
    });
    if (lab) body.appendChild(lab);
    updateProgress(1, false);
    return;
  }
  if (STARTER_PROMPTS[id]) sendMessage(STARTER_PROMPTS[id]);
}

document.querySelectorAll(".action-pill").forEach((btn) => {
  btn.addEventListener("click", () => launchStarterPrompt(btn.dataset.promptId));
});

document.querySelectorAll(".sidebar-quick-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    setSidebarOpen(false);
    launchStarterPrompt(btn.dataset.promptId);
  });
});

const LAB_MODAL_CONFIG = {
  bubble_sort: {
    title: "冒泡排序可视化演示",
    promptId: "topic_bubble",
  },
  binary_search: {
    title: "二分查找缩区间实验",
    promptId: "topic_binary",
  },
  zero_division: {
    title: "代码体检 · 除零与累加器边界沙盒",
    promptId: "bug_avg",
  },
  sql_injection: {
    title: "安全排查 · SQL 注入攻防演练",
    promptId: "security_login",
  },
};

let activeLabModalKey = "bubble_sort";

function openLabModal(labKey) {
  if (!els.labModal || !els.labModalBody) return;
  const key = LAB_MODAL_CONFIG[labKey] ? labKey : "bubble_sort";
  activeLabModalKey = key;

  els.labModal.querySelectorAll(".ltab").forEach((btn) => {
    const on = btn.dataset.ltab === key;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-selected", String(on));
  });

  els.labModalBody.innerHTML = "";
  const opts =
    key === "bubble_sort"
      ? {
          onStartCoach: (res) => {
            closeLabModal();
            startCoachFromBubbleLab(res);
          },
        }
      : {};
  const widget = createConceptWidget(key, opts);
  if (widget) els.labModalBody.appendChild(widget);
  els.labModal.hidden = false;
}

function closeLabModal() {
  if (els.labModal) els.labModal.hidden = true;
}

document.querySelectorAll(".spline-nav-link[data-lab-modal], .bento-mini-btn[data-lab-modal]").forEach((btn) => {
  btn.addEventListener("click", () => openLabModal(btn.dataset.labModal));
});

els.labModal?.querySelectorAll(".ltab").forEach((btn) => {
  btn.addEventListener("click", () => openLabModal(btn.dataset.ltab));
});
els.labModalClose?.addEventListener("click", closeLabModal);
els.labModal?.addEventListener("click", (e) => {
  if (e.target === els.labModal) closeLabModal();
});
els.labModalAskCoach?.addEventListener("click", () => {
  const cfg = LAB_MODAL_CONFIG[activeLabModalKey];
  closeLabModal();
  if (cfg?.promptId) launchStarterPrompt(cfg.promptId);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (els.labModal && !els.labModal.hidden) closeLabModal();
    if (els.practiceModal && !els.practiceModal.hidden) practiceCtrl?.closeModal();
  }
});

const focusComposerHero = () => {
  if (!els.input) return;
  els.input.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => els.input.focus(), 220);
};
document.getElementById("hero-cta-ask")?.addEventListener("click", focusComposerHero);
document.getElementById("hero-start-top")?.addEventListener("click", focusComposerHero);

if (els.insertSampleBtn) {
  els.insertSampleBtn.addEventListener("click", () => {
    els.input.value = STARTER_PROMPTS.bug_avg;
    autoResize();
    els.input.focus();
  });
}

document.querySelectorAll(".mini-action").forEach((btn) => {
  btn.addEventListener("click", () => {
    const text = btn.dataset.quick;
    if (text) sendMessage(text);
  });
});

els.conversation.addEventListener("click", async (e) => {
  const btn = e.target.closest(".copy-code-btn");
  if (!btn) return;
  try {
    await navigator.clipboard.writeText(decodeURIComponent(btn.dataset.code || ""));
    btn.textContent = "已复制 ✓";
    setTimeout(() => {
      btn.textContent = "复制代码";
    }, 1400);
  } catch {
    btn.textContent = "复制失败";
  }
});

// 从首屏冒泡实验完成态无缝交接给考官：保留 [2, 5, 1, 8] 结果，不重出初始实验，直接抛出精准第 2 步追问
function startCoachFromBubbleLab(result) {
  if (isStreaming) return;
  const initStr = `[${result.initialArray.join(", ")}]`;
  const finalStr = `[${result.finalArray.join(", ")}]`;
  const val = result.settledValue;
  const idx = result.settledIndex;

  enterConversationView();
  els.conversation.innerHTML = "";
  localEngine.reset();
  learningSession.reset();

  learningSession.id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  learningSession.title = "冒泡排序 · 实验后追问";
  learningSession.originalQuestion = "教我一步步理解并写出冒泡排序";
  learningSession.step = 2;
  learningSession.acceptedEvidenceCount = 1; // 实验台亲自跑通第 1 趟记为第 1 步有效证据
  els.topbarTitle.textContent = learningSession.title;

  // 同步本地引擎到冒泡排序第 2 步
  localEngine.restoreContextIfIdle({
    originalQuestion: learningSession.originalQuestion,
    step: 2,
  });

  const userSummary = `我已完成第 1 趟冒泡实验：初始数组 ${initStr} → 当前结果 ${finalStr}，最大值 ${val} 已归位到末尾 a[${idx}]。`;
  appendUserMessage(userSummary);

  const stageLabel = "第 2 步 · 考官追问（已承接你的实验结果）";
  const examinerPrompt =
    `你刚亲手把 \`${initStr}\` 跑完第 1 趟，得到了 **\`${finalStr}\`**，最大值 **\`${val}\`** 已经稳稳归位到末尾 \`a[${idx}]\`。\n\n` +
    `下一趟（第 2 趟）再从头两两比较时，**还需要比较末尾这个 \`${val}\` 吗？为什么？**`;

  const { body, bubble } = createAssistantRow(stageLabel, false);
  bubble.classList.remove("streaming");
  bubble.innerHTML = renderCoachHtml(examinerPrompt, false);
  mountConceptLab(body, null, null, result);
  const examinerChoices = inferChoicesFromText(examinerPrompt, false);
  attachToolsAndFollowups(body, examinerPrompt, [], examinerChoices);
  updateProgress(2, false);

  learningSession.messages.push(
    { role: "user", content: userSummary },
    {
      role: "assistant",
      content: examinerPrompt,
      stageLabel,
      passed: false,
      bubbleSnapshot: result,
      followups: [],
      choices: examinerChoices,
    }
  );
  persistCurrentSession();
  els.input.focus();
  scrollToBottom();
}

/* ==================== 首页右侧视口：可 360° 拖拽旋转的实时 3D 冒泡排序动画 ==================== */
function initHero3DOrb() {
  const canvas = document.getElementById("hero-3d-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const metaEl = document.getElementById("vp-sort-meta");

  let width = 560;
  let height = 380;
  let lastDpr = 0;
  let resizeRaf = 0;
  const applyResize = () => {
    resizeRaf = 0;
    const parent = canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : { width: 560, height: 380 };
    const nextW = Math.max(260, Math.round(rect.width || 560));
    const nextH = Math.max(240, Math.round(rect.height || 380));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (nextW === width && nextH === height && dpr === lastDpr) return;
    width = nextW;
    height = nextH;
    lastDpr = dpr;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const scheduleResize = () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(applyResize);
  };
  applyResize();
  if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
    new ResizeObserver(scheduleResize).observe(canvas.parentElement);
  } else {
    window.addEventListener("resize", scheduleResize, { passive: true });
  }

  // 窗口缩放时临时暂停过渡与重模糊，避免拖拽自适应卡顿
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    document.body.classList.add("is-resizing");
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => document.body.classList.remove("is-resizing"), 140);
  }, { passive: true });

  // 3D 透视地面网格
  const gridLines = [];
  const gridX = 3.1;
  const gridZ = 1.9;
  for (let i = -8; i <= 8; i++) {
    const px = (i / 8) * gridX;
    gridLines.push([[px, 0.85, -gridZ], [px, 0.85, gridZ]]);
  }
  for (let k = -5; k <= 5; k++) {
    const pz = (k / 5) * gridZ;
    gridLines.push([[-gridX, 0.85, pz], [gridX, 0.85, pz]]);
  }

  // 3D 多算法切换状态机（支持：bubble 3D 冒泡 / select 3D 选择 / binary 3D 二分查找）
  const N = 10;
  let vpMode = "bubble";
  const makeShuffled = () => {
    const a = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    for (let k = a.length - 1; k > 0; k--) {
      const r = Math.floor(Math.random() * (k + 1));
      [a[k], a[r]] = [a[r], a[k]];
    }
    return a;
  };

  let arr = [8, 4, 10, 3, 9, 5, 11, 2, 7, 6];
  let passI = 0;
  let compJ = 0;
  let minIdx = 0;
  let binL = 0, binR = N - 1, binMid = 4, binTarget = 9;
  let phase = "compare";
  let phaseTick = 0;
  const COMPARE_FRAMES = 20;
  const SWAP_FRAMES = 24;
  const DONE_FRAMES = 88;
  let sortedFrom = N;

  const resetVpMode = (mode) => {
    vpMode = mode;
    phaseTick = 0;
    phase = "compare";
    if (mode === "bubble") {
      arr = makeShuffled();
      passI = 0; compJ = 0; sortedFrom = N;
    } else if (mode === "select") {
      arr = makeShuffled();
      passI = 0; compJ = 1; minIdx = 0; sortedFrom = -1;
    } else {
      arr = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      binL = 0; binR = N - 1;
      binTarget = arr[2 + Math.floor(Math.random() * (N - 3))];
      binMid = Math.floor((binL + binR) / 2);
    }
    updateMeta();
  };

  document.querySelectorAll(".vp-mtab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".vp-mtab").forEach((b) => b.classList.toggle("active", b === btn));
      resetVpMode(btn.dataset.vpmode);
    });
  });

  const updateMeta = () => {
    if (!metaEl) return;
    if (vpMode === "binary") {
      if (phase === "done") metaEl.textContent = `命中目标 ${binTarget} · 下标 ${binMid}`;
      else metaEl.textContent = `找 ${binTarget} · 区间 [${binL}, ${binR}] mid=${binMid}`;
      return;
    }
    if (vpMode === "select") {
      if (phase === "done") metaEl.textContent = "选择排序完成 · 即将洗牌";
      else if (phase === "swap") metaEl.textContent = `第 ${passI + 1} 轮 · 最小值 ${arr[minIdx]} 归位`;
      else metaEl.textContent = `第 ${passI + 1} 轮 · 寻找最小值 (${arr[minIdx]})`;
      return;
    }
    if (phase === "done") metaEl.textContent = "全部归位 · 即将洗牌";
    else if (phase === "swap") metaEl.textContent = `第 ${passI + 1} 趟 · 交换 ${arr[compJ]} ↔ ${arr[compJ + 1]}`;
    else metaEl.textContent = `第 ${passI + 1} 趟 · 比较 ${arr[compJ]} 与 ${arr[compJ + 1]}`;
  };
  updateMeta();

  const advanceSort = () => {
    phaseTick += 1;
    if (vpMode === "binary") {
      if (phase === "done") {
        if (phaseTick >= DONE_FRAMES) resetVpMode("binary");
        return;
      }
      if (phaseTick >= 36) {
        phaseTick = 0;
        if (arr[binMid] === binTarget) {
          phase = "done";
        } else if (arr[binMid] < binTarget) {
          binL = binMid + 1;
          binMid = Math.floor((binL + binR) / 2);
        } else {
          binR = binMid - 1;
          binMid = Math.floor((binL + binR) / 2);
        }
        updateMeta();
      }
      return;
    }

    if (vpMode === "select") {
      if (phase === "compare") {
        if (phaseTick >= 15) {
          phaseTick = 0;
          if (arr[compJ] < arr[minIdx]) minIdx = compJ;
          compJ += 1;
          if (compJ >= N) {
            phase = minIdx !== passI ? "swap" : "next";
            if (phase === "next") {
              sortedFrom = passI;
              passI += 1;
              if (passI >= N - 1) { sortedFrom = N - 1; phase = "done"; }
              else { minIdx = passI; compJ = passI + 1; phase = "compare"; }
            }
          }
          updateMeta();
        }
      } else if (phase === "swap") {
        if (phaseTick >= SWAP_FRAMES) {
          [arr[passI], arr[minIdx]] = [arr[minIdx], arr[passI]];
          sortedFrom = passI;
          passI += 1;
          phaseTick = 0;
          if (passI >= N - 1) { sortedFrom = N - 1; phase = "done"; }
          else { minIdx = passI; compJ = passI + 1; phase = "compare"; }
          updateMeta();
        }
      } else if (phase === "done" && phaseTick >= DONE_FRAMES) {
        resetVpMode("select");
      }
      return;
    }

    if (phase === "compare") {
      if (phaseTick >= COMPARE_FRAMES) {
        phaseTick = 0;
        if (arr[compJ] > arr[compJ + 1]) phase = "swap";
        else stepNextPair();
        updateMeta();
      }
    } else if (phase === "swap") {
      if (phaseTick >= SWAP_FRAMES) {
        [arr[compJ], arr[compJ + 1]] = [arr[compJ + 1], arr[compJ]];
        phaseTick = 0;
        stepNextPair();
        updateMeta();
      }
    } else if (phase === "done" && phaseTick >= DONE_FRAMES) {
      resetVpMode("bubble");
    }
  };

  const stepNextPair = () => {
    compJ += 1;
    if (compJ >= N - 1 - passI) {
      sortedFrom = N - 1 - passI;
      passI += 1;
      compJ = 0;
      if (passI >= N - 1) {
        sortedFrom = 0;
        phase = "done";
        return;
      }
    }
    phase = "compare";
  };

  let rotX = 0.34;
  let rotY = -0.32;
  let velY = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let t = 0;

  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    velY = dx * 0.008;
    rotY += velY;
    rotX = Math.max(0.12, Math.min(0.95, rotX + dy * 0.005));
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  const rotatePt = ([x, y, z], rx, ry) => {
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const y2 = y * cx - z1 * sx;
    const z2 = y * sx + z1 * cx;
    return [x1, y2, z2];
  };

  const project = (pt) => {
    const [x, y, z] = rotatePt(pt, rotX, rotY);
    const fov = Math.min(width, height) * 0.98;
    const dist = 5.4;
    const scale = fov / (dist - z);
    return { x: width / 2 + x * scale, y: height * 0.56 + y * scale, z, scale };
  };

  const PALETTES_2D = {
    unsorted: { top: "#60a5fa", bot: "#2563eb", glow: "rgba(37, 99, 235, 0.28)" },
    compare:  { top: "#fde047", bot: "#f59e0b", glow: "rgba(245, 158, 11, 0.36)" },
    swap:     { top: "#fb7185", bot: "#e11d48", glow: "rgba(244, 63, 94, 0.38)" },
    sorted:   { top: "#34d399", bot: "#059669", glow: "rgba(16, 185, 129, 0.30)" },
    dim:      { top: "#cbd5e1", bot: "#94a3b8", glow: "rgba(148, 163, 184, 0.12)" },
  };

  const drawRoundedBar = (x, y, w, h, r) => {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - 3);
    ctx.quadraticCurveTo(x + w, y + h, x + w - 3, y + h);
    ctx.lineTo(x + 3, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - 3);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  };

  const renderFrame = () => {
    ctx.clearRect(0, 0, width, height);
    const isLight = document.documentElement.dataset.theme === "light";

    const padX = Math.max(20, width * 0.07);
    const topSafe = 58;
    const botSafe = 46;
    const chartW = width - padX * 2;
    const chartH = Math.max(110, height - topSafe - botSafe);
    const baseY = topSafe + chartH;

    // 2D 柔和水平参考线与底部基准轴
    ctx.lineWidth = 1;
    for (let k = 0; k <= 3; k++) {
      const ly = topSafe + (chartH / 3) * k;
      ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.06)" : "rgba(255, 255, 255, 0.06)";
      ctx.beginPath();
      ctx.moveTo(padX - 6, ly);
      ctx.lineTo(width - padX + 6, ly);
      ctx.stroke();
    }
    ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.16)" : "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    ctx.moveTo(padX - 8, baseY);
    ctx.lineTo(width - padX + 8, baseY);
    ctx.stroke();

    const gap = Math.max(8, Math.min(16, chartW * 0.022));
    const barW = Math.min(44, (chartW - gap * (N - 1)) / N);
    const totalW = barW * N + gap * (N - 1);
    const startX = (width - totalW) / 2;

    const swapT = phase === "swap" ? Math.min(1, phaseTick / SWAP_FRAMES) : 0;
    const ease = swapT < 0.5 ? 2 * swapT * swapT : 1 - Math.pow(-2 * swapT + 2, 2) / 2;

    arr.forEach((val, i) => {
      let x = startX + i * (barW + gap);
      let liftY = 0;
      let state = "unsorted";

      if (vpMode === "binary") {
        if (i === binMid) state = phase === "done" ? "sorted" : "compare";
        else if (i < binL || i > binR) state = "dim";
        else state = "unsorted";
      } else if (vpMode === "select") {
        state = i <= sortedFrom ? "sorted" : "unsorted";
        if (phase === "compare") {
          if (i === minIdx) state = "swap";
          else if (i === compJ) state = "compare";
        } else if (phase === "swap" && i === passI) {
          state = "swap";
          x += (minIdx - passI) * (barW + gap) * ease;
          liftY = Math.sin(ease * Math.PI) * 14;
        } else if (phase === "swap" && i === minIdx) {
          state = "swap";
          x -= (minIdx - passI) * (barW + gap) * ease;
          liftY = -Math.sin(ease * Math.PI) * 8;
        }
      } else {
        state = i >= sortedFrom ? "sorted" : "unsorted";
        if (phase === "compare" && (i === compJ || i === compJ + 1)) {
          state = "compare";
          liftY = 5;
        } else if (phase === "swap" && i === compJ) {
          state = "swap";
          x += (barW + gap) * ease;
          liftY = Math.sin(ease * Math.PI) * 14;
        } else if (phase === "swap" && i === compJ + 1) {
          state = "swap";
          x -= (barW + gap) * ease;
          liftY = -Math.sin(ease * Math.PI) * 8;
        }
      }

      const barH = Math.max(24, (val / 11) * (chartH - 22));
      const y = baseY - barH - liftY;
      const pal = PALETTES_2D[state];

      ctx.save();
      ctx.globalAlpha = state === "dim" ? 0.35 : 1;
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = state === "compare" || state === "swap" ? 18 : 10;
      ctx.shadowOffsetY = 6;
      const grad = ctx.createLinearGradient(x, y, x, y + barH);
      grad.addColorStop(0, pal.top);
      grad.addColorStop(1, pal.bot);
      ctx.fillStyle = grad;
      drawRoundedBar(x, y, barW, barH, 8);
      ctx.fill();
      ctx.restore();

      // 柱顶清晰数字
      ctx.font = "700 12px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle =
        state === "dim"
          ? isLight ? "#94a3b8" : "#475569"
          : isLight ? "#0f172a" : "#f8fafc";
      ctx.fillText(String(val), x + barW / 2, y - 7);
    });
  };

  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderFrame();
  if (reduced) return;

  const loop = () => {
    if (!document.hidden && !document.body.classList.contains("is-chat")) {
      t += 1;
      if (!dragging) {
        // 轻微呼吸摇摆视角，让 3D 立体感更灵动
        rotY += velY;
        velY *= 0.92;
        rotY += Math.sin(t * 0.008) * 0.00055;
      }
      advanceSort();
      renderFrame();
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// 初始化最近会话列表、3D 立体算法球 & 探测服务端状态
/* ==================== v9.0 随机巨字编程名词物理堆叠开场（每次刷新随机掉落，1.9s 丝滑上滑揭幕） ==================== */
function initBootSplash() {
  if (!els.bootSplash) return;
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const seen = sessionStorage.getItem("socratic-boot-v9") === "1";
  if (reduced || seen) {
    els.bootSplash.hidden = true;
    return;
  }

  const canvas = document.getElementById("boot-fall-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  let rafId = null;
  let closed = false;

  const closeSplash = () => {
    if (closed) return;
    closed = true;
    sessionStorage.setItem("socratic-boot-v9", "1");
    if (rafId) cancelAnimationFrame(rafId);
    els.bootSplash.classList.add("slide-out");
    setTimeout(() => {
      els.bootSplash.hidden = true;
    }, 660);
  };

  els.bootSkip?.addEventListener("click", (e) => {
    e.stopPropagation();
    closeSplash();
  });
  els.bootSplash.addEventListener("click", closeSplash);

  requestAnimationFrame(() => els.bootSplash.classList.add("play"));
  setTimeout(closeSplash, 2250);

  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const isDark = (document.documentElement.getAttribute("data-theme") || "light") === "dark";
  const lightPalette = ["#0b1120", "#111827", "#1e293b", "#1d4ed8", "#312e81", "#4338ca", "#334155", "#0f172a"];
  const darkPalette = ["#ffffff", "#e2e8f0", "#38bdf8", "#60a5fa", "#a78bfa", "#cbd5e1", "#7dd3fc", "#f8fafc"];
  const palette = isDark ? darkPalette : lightPalette;

  const BASE_TERMS = [
    ["Python", 108, 900], ["C++", 116, 900], ["Java", 98, 900], ["Go", 102, 900],
    ["SQL", 90, 900], ["C", 106, 900], ["Rust", 84, 900], ["C#", 88, 900],
    ["JavaScript", 66, 850], ["Algorithm", 62, 850], ["TypeScript", 56, 800], ["O(log n)", 58, 850],
    ["DP", 72, 900], ["HTML", 58, 850], ["Linux", 60, 850], ["Kotlin", 54, 800],
    ["Swift", 56, 850], ["PHP", 58, 850], ["MATLAB", 50, 800], ["Docker", 52, 800],
    ["Bubble Sort", 40, 800], ["Binary Search", 38, 800], ["QuickSort", 40, 800], ["Recursion", 40, 750],
    ["Pointer *", 42, 800], ["Git", 52, 850], ["CSS", 48, 850], ["PyTorch", 42, 800],
    ["Shell", 42, 800], ["Redis", 44, 800], ["MySQL", 42, 800], ["React", 44, 800],
    ["Vue", 46, 850], ["Node.js", 40, 800], ["HTTP", 44, 850], ["TCP/IP", 38, 800],
    ["Ruby", 42, 800], ["R", 54, 900], ["HashMap", 30, 750], ["DFS / BFS", 30, 750],
    ["Stack", 32, 750], ["Queue", 30, 750], ["Tree", 34, 800], ["Graph", 32, 750],
    ["Heap", 32, 750], ["Trie", 30, 750], ["Compiler", 28, 700], ["API", 38, 850],
    ["JSON", 32, 750], ["JVM", 34, 800], ["Async", 30, 750], ["Regex", 28, 700],
  ];

  // 每次进入随机洗牌顺序、随机微调字号与落点，保证每次掉落效果都不一样！
  const shuffled = [...BASE_TERMS];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const r = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[r]] = [shuffled[r], shuffled[i]];
  }

  const scale = w < 520 ? 0.56 : w < 960 ? 0.84 : 1.04;
  const edgePad = 26;
  const bodies = shuffled.map(([text, size, weight], idx) => {
    const jitterScale = 0.92 + Math.random() * 0.16;
    const fs = Math.round(size * scale * jitterScale);
    ctx.font = `${weight} ${fs}px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif`;
    const tw = ctx.measureText(text).width;
    const bw = tw + fs * 0.12;
    const bh = fs * 0.84;
    const slot = (idx % 7 + 0.5) / 7;
    const jitter = (Math.random() - 0.5) * (w * 0.14);
    const x = Math.max(bw / 2 + edgePad, Math.min(w - bw / 2 - edgePad, slot * w + jitter));
    return {
      text,
      weight,
      color: palette[Math.floor(Math.random() * palette.length)],
      fs,
      bw,
      bh,
      x,
      // 紧凑高初速错落出生：确保 1.0 秒内 52 个词全部落地堆满，留足 1.1 秒完整展示后再优雅上滑！
      y: -bh - 6 - idx * 8 - Math.random() * 22,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 7.5 + Math.random() * 5.5,
      rot: (Math.random() - 0.5) * 0.16,
      targetRot: (Math.random() - 0.5) * 0.10,
    };
  });

  const floorY = h - 10;
  const ceilingGuardY = h * 0.44;
  const gravity = 1.48;

  const tick = () => {
    if (closed) return;
    for (const b of bodies) {
      b.vy += gravity;
      b.x += b.vx;
      b.y += b.vy;
      b.vx *= 0.97;
      b.rot += (b.targetRot - b.rot) * 0.1;

      const hw = b.bw / 2, hh = b.bh / 2;
      if (b.x - hw < edgePad) { b.x = edgePad + hw; b.vx = Math.abs(b.vx) * 0.35; }
      else if (b.x + hw > w - edgePad) { b.x = w - edgePad - hw; b.vx = -Math.abs(b.vx) * 0.35; }

      if (b.y + hh > floorY) {
        b.y = floorY - hh;
        if (Math.abs(b.vy) > 1.8) { b.vy = -b.vy * 0.2; b.vx *= 0.78; }
        else { b.vy = 0; b.vx *= 0.65; }
      }
    }

    for (let iter = 0; iter < 4; iter++) {
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i], b = bodies[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const ox = (a.bw + b.bw) / 2 - Math.abs(dx);
          const oy = (a.bh + b.bh) / 2 - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            if (oy < ox) {
              const s = dy >= 0 ? 1 : -1;
              a.y -= s * oy * 0.5;
              b.y += s * oy * 0.5;
              if (s > 0 && a.vy > 0) a.vy *= 0.15;
              if (s < 0 && b.vy > 0) b.vy *= 0.15;
            } else {
              const s = dx >= 0 ? 1 : -1;
              a.x -= s * ox * 0.48;
              b.x += s * ox * 0.48;
            }
          }
        }
      }
      for (const b of bodies) {
        const hh = b.bh / 2, hw = b.bw / 2;
        if (b.y + hh > floorY) b.y = floorY - hh;
        if (b.x - hw < edgePad) b.x = edgePad + hw;
        if (b.x + hw > w - edgePad) b.x = w - edgePad - hw;
        if (b.y > 0 && b.y < ceilingGuardY && Math.abs(b.vy) < 1.5) {
          b.vx += b.x < w / 2 ? -0.4 : 0.4;
        }
      }
    }

    ctx.clearRect(0, 0, w, h);
    for (const b of bodies) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.font = `${b.weight} ${b.fs}px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif`;
      ctx.fillStyle = b.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.text, 0, 0);
      ctx.restore();
    }
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}

/* ==================== 需求 3：桌面端可收缩侧边栏 + 状态记忆 + Ctrl/Cmd+B ==================== */
function setDesktopSidebarCollapsed(collapsed) {
  document.body.classList.toggle("sidebar-collapsed", collapsed);
  localStorage.setItem(STORAGE_KEYS.sidebarCollapsed, collapsed ? "1" : "0");
}

if (localStorage.getItem(STORAGE_KEYS.sidebarCollapsed) === "1") {
  document.body.classList.add("sidebar-collapsed");
}

els.sidebarCollapseBtn?.addEventListener("click", () => {
  setDesktopSidebarCollapsed(!document.body.classList.contains("sidebar-collapsed"));
});

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
    e.preventDefault();
    if (window.innerWidth >= 1080) {
      setDesktopSidebarCollapsed(!document.body.classList.contains("sidebar-collapsed"));
    } else {
      setSidebarOpen(!document.body.classList.contains("sidebar-open"));
    }
  }
});

/* ==================== 需求 4：编程语言选择器 + 自定义小众语言 + 自动识别 + 记忆 ==================== */
let detectedLangCandidate = null;
const PRESET_LANGS = new Set(["Python", "Java", "C++", "C", "JavaScript", "Go"]);

function loadCustomLanguages() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.customLanguages);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x) => typeof x === "string" && x.trim()) : [];
  } catch {
    return [];
  }
}

function saveCustomLanguages(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.customLanguages, JSON.stringify(list.slice(0, 20)));
  } catch {
    // ignore
  }
}

function renderCustomLanguageOptions() {
  if (!els.langOptList) return;
  els.langOptList.querySelectorAll(".lang-opt.is-custom").forEach((n) => n.remove());
  for (const name of loadCustomLanguages()) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lang-opt is-custom" + (config.language === name ? " active" : "");
    btn.dataset.lang = name;

    const top = document.createElement("span");
    top.className = "lang-opt-row";
    const title = document.createElement("strong");
    title.textContent = name;
    const del = document.createElement("span");
    del.className = "lang-del";
    del.setAttribute("role", "button");
    del.setAttribute("aria-label", `删除自定义语言 ${name}`);
    del.textContent = "×";
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      const next = loadCustomLanguages().filter((x) => x !== name);
      saveCustomLanguages(next);
      if (config.language === name) setSelectedLanguage("Python");
      renderCustomLanguageOptions();
    });
    top.append(title, del);

    const sub = document.createElement("small");
    sub.textContent = "自定义语言";
    btn.append(top, sub);

    btn.addEventListener("click", () => {
      setSelectedLanguage(name);
      els.langPopover.hidden = true;
      els.langQuickBtn.setAttribute("aria-expanded", "false");
    });
    els.langOptList.appendChild(btn);
  }
}

function addAndSelectCustomLanguage(rawName) {
  const clean = (rawName || "").trim().slice(0, 24);
  if (!clean) return;
  if (!PRESET_LANGS.has(clean)) {
    const existing = loadCustomLanguages();
    if (!existing.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      saveCustomLanguages([clean, ...existing]);
    }
  }
  renderCustomLanguageOptions();
  setSelectedLanguage(clean);
  if (els.langPopover) els.langPopover.hidden = true;
  els.langQuickBtn?.setAttribute("aria-expanded", "false");
}

function setSelectedLanguage(lang) {
  config.language = lang;
  localStorage.setItem(STORAGE_KEYS.language, lang);
  if (els.langQuickLabel) els.langQuickLabel.textContent = lang;
  els.langOptList?.querySelectorAll(".lang-opt").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === lang);
  });
}

function detectCodeLanguage(text) {
  if (!text || text.length < 18) return null;
  if (/\bfn\s+main\s*\(|println!\s*\(|let\s+mut\b/i.test(text)) return "Rust";
  if (/#include\s*<|std::|cout\s*<<|vector\s*</i.test(text)) return "C++";
  if (/#include\s*<stdio\.h>|printf\s*\(|scanf\s*\(/i.test(text)) return "C";
  if (/public\s+(?:static\s+)?(?:class|void|int)|System\.out\.print/i.test(text)) return "Java";
  if (/\bfunc\s+\w+\s*\(|package\s+main|fmt\.Print/i.test(text)) return "Go";
  if (/\b(?:const|let|function)\s+\w+|console\.log|=>\s*\{/i.test(text)) return "JavaScript";
  if (/\bdef\s+\w+\s*\(|elif\s+|print\s*\(|range\s*\(/i.test(text)) return "Python";
  return null;
}

renderCustomLanguageOptions();
setSelectedLanguage(config.language);

if (els.langQuickBtn && els.langPopover) {
  const syncCustomAddBtn = () => {
    if (!els.langCustomAdd || !els.langSearchInput) return;
    const raw = els.langSearchInput.value.trim();
    const allExisting = [...PRESET_LANGS, ...loadCustomLanguages()].map((x) => x.toLowerCase());
    const canAdd = raw.length > 0 && !allExisting.includes(raw.toLowerCase());
    els.langCustomAdd.hidden = !canAdd;
    if (canAdd && els.langCustomAddLabel) {
      els.langCustomAddLabel.textContent = `添加并使用「${raw}」`;
    }
  };

  els.langQuickBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const opening = els.langPopover.hidden;
    els.langPopover.hidden = !opening;
    els.langQuickBtn.setAttribute("aria-expanded", String(opening));
    if (opening && els.langSearchInput) {
      els.langSearchInput.value = "";
      els.langOptList?.querySelectorAll(".lang-opt").forEach((b) => (b.hidden = false));
      syncCustomAddBtn();
      setTimeout(() => els.langSearchInput.focus(), 20);
    }
  });

  els.langSearchInput?.addEventListener("input", () => {
    const q = els.langSearchInput.value.trim().toLowerCase();
    els.langOptList?.querySelectorAll(".lang-opt").forEach((b) => {
      const hit = !q || b.textContent.toLowerCase().includes(q);
      b.hidden = !hit;
    });
    syncCustomAddBtn();
  });

  els.langSearchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const raw = els.langSearchInput.value.trim();
      if (raw) addAndSelectCustomLanguage(raw);
    }
  });

  els.langCustomAdd?.addEventListener("click", () => {
    if (els.langSearchInput) addAndSelectCustomLanguage(els.langSearchInput.value);
  });

  els.langOptList?.querySelectorAll(".lang-opt:not(.is-custom)").forEach((btn) => {
    btn.addEventListener("click", () => {
      setSelectedLanguage(btn.dataset.lang);
      els.langPopover.hidden = true;
      els.langQuickBtn.setAttribute("aria-expanded", "false");
    });
  });

  document.addEventListener("click", (e) => {
    if (!els.langPopover.hidden && !e.target.closest(".lang-picker-wrap")) {
      els.langPopover.hidden = true;
      els.langQuickBtn.setAttribute("aria-expanded", "false");
    }
  });
}

els.input.addEventListener("input", () => {
  // 自动识别代码语言
  const detected = detectCodeLanguage(els.input.value);
  if (detected && detected !== config.language && els.langDetectBar) {
    detectedLangCandidate = detected;
    els.langDetectText.textContent = `检测到 ${detected} 代码，是否切换？`;
    els.langDetectBar.hidden = false;
  } else if (!detected && els.langDetectBar) {
    els.langDetectBar.hidden = true;
  }

  // 需求 6：斜杠快捷指令（输入 / 自动浮出）
  if (els.slashMenu) {
    const val = els.input.value;
    if (val.startsWith("/") && !val.includes("\n") && val.length <= 12) {
      const kw = val.slice(1).toLowerCase();
      let anyVisible = false;
      els.slashMenu.querySelectorAll(".slash-opt").forEach((b) => {
        const show = !kw || b.dataset.cmd.toLowerCase().includes(kw) || b.textContent.toLowerCase().includes(kw);
        b.hidden = !show;
        if (show) anyVisible = true;
      });
      els.slashMenu.hidden = !anyVisible;
    } else {
      els.slashMenu.hidden = true;
    }
  }
});

els.langDetectApply?.addEventListener("click", () => {
  if (detectedLangCandidate) setSelectedLanguage(detectedLangCandidate);
  if (els.langDetectBar) els.langDetectBar.hidden = true;
});
els.langDetectDismiss?.addEventListener("click", () => {
  if (els.langDetectBar) els.langDetectBar.hidden = true;
});

const SLASH_TEMPLATES = {
  "/解释": "请一步步引导我理解下面这段代码的执行过程：\n\n",
  "/找bug": "请帮我体检下面这段代码有哪些隐藏 Bug 或边界隐患：\n\n",
  "/优化": "请引导我分析下面这段代码的时间/空间复杂度，并思考如何优化：\n\n",
  "/测试用例": "请引导我为下面这段代码设计能覆盖极端边界的测试用例：\n\n",
};

els.slashMenu?.querySelectorAll(".slash-opt").forEach((btn) => {
  btn.addEventListener("click", () => {
    const cmd = btn.dataset.cmd;
    els.slashMenu.hidden = true;
    if (cmd === "/出题") {
      els.input.value = "";
      autoResize();
      practiceCtrl?.openModal({ topicText: learningSession.originalQuestion || "" });
      return;
    }
    els.input.value = SLASH_TEMPLATES[cmd] || "";
    autoResize();
    els.input.focus();
  });
});

/* ==================== 需求 2：挂载实战训练 & 错题本控制器 ==================== */
const practiceCtrl =
  els.practiceModal && els.practiceBody
    ? createPracticeController({
        modalEl: els.practiceModal,
        bodyEl: els.practiceBody,
        wrongBadgeEl: els.wrongCountBadge,
        ptabWrongEl: els.ptabWrongNum,
        ptabDoneEl: els.ptabDoneNum,
        getLanguage: () => config.language,
        onLanguageChange: (lang) => setSelectedLanguage(lang),
      })
    : null;

els.sidebarPracticeBtn?.addEventListener("click", () => {
  setSidebarOpen(false);
  practiceCtrl?.openModal();
});
els.navPracticeBtn?.addEventListener("click", () => practiceCtrl?.openModal());
document.getElementById("hero-cta-practice")?.addEventListener("click", () => practiceCtrl?.openModal());
document.getElementById("bento-practice-card")?.addEventListener("click", () => practiceCtrl?.openModal());
document.getElementById("bento-model-card")?.addEventListener("click", openSettings);

// v7.0 全屏鼠标跟随星云柔光
const v7Glow = document.getElementById("v7-cursor-glow");
if (v7Glow && window.matchMedia && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  window.addEventListener("pointermove", (e) => {
    if (!document.body.classList.contains("is-home")) return;
    v7Glow.style.transform = `translate3d(${e.clientX - 240}px, ${e.clientY - 240}px, 0)`;
    v7Glow.style.opacity = "1";
  }, { passive: true });
}
els.practiceClose?.addEventListener("click", () => practiceCtrl?.closeModal());
els.practiceModal?.addEventListener("click", (e) => {
  if (e.target === els.practiceModal) practiceCtrl?.closeModal();
});

initBootSplash();
initHero3DOrb();
renderHistorySidebar();
probeServerStatus();

// ==================== v9.9.1 活着的 AI 推理空间：视差 + 打字唤醒 + 下拉置顶 Portal ====================
(() => {
  // 1. 桌面端柔和鼠标视差（手机端与减少动态效果模式自动关闭）
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduceMotion && window.innerWidth >= 900) {
    let raf = 0;
    let tx = 0;
    let ty = 0;
    window.addEventListener("pointermove", (e) => {
      if (!document.body.classList.contains("is-home") || window.innerWidth < 900) return;
      tx = ((e.clientX / window.innerWidth) - 0.5) * 18;
      ty = ((e.clientY / window.innerHeight) - 0.5) * 14;
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          document.documentElement.style.setProperty("--px", `${tx.toFixed(1)}px`);
          document.documentElement.style.setProperty("--py", `${ty.toFixed(1)}px`);
        });
      }
    }, { passive: true });
  }

  // 2. 打字即刻唤醒发送按钮
  const inp = document.getElementById("message-input");
  if (inp) {
    const syncDraft = () => document.body.classList.toggle("has-draft", inp.value.trim().length > 0);
    inp.addEventListener("input", syncDraft);
    syncDraft();
  }

  // 3. 语言与模型下拉 Portal 置顶（永不被下方算法画布遮挡）
  const placePopover = (trigger, pop, alignRight) => {
    if (!trigger || !pop || pop.hidden) return;
    if (pop.parentElement !== document.body) document.body.appendChild(pop);
    const r = trigger.getBoundingClientRect();
    const m = 10;
    pop.style.position = "fixed";
    pop.style.zIndex = "9999";
    pop.style.right = "auto";
    pop.style.bottom = "auto";
    pop.style.maxHeight = `${Math.min(360, window.innerHeight - 24)}px`;
    pop.style.overflowY = "auto";
    const w = Math.min(pop.offsetWidth || 260, window.innerWidth - m * 2);
    const h = Math.min(pop.offsetHeight || 260, window.innerHeight - 24);
    const left = Math.max(m, Math.min(alignRight ? r.right - w : r.left, window.innerWidth - w - m));
    const below = window.innerHeight - r.bottom - m;
    const top = below >= Math.min(h, 220) ? Math.min(r.bottom + 8, window.innerHeight - h - m) : Math.max(m, r.top - h - 8);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  };

  const langBtn = document.getElementById("lang-quick-btn");
  const langPop = document.getElementById("lang-popover");
  const modelBtn = document.getElementById("model-quick-btn");
  const modelPop = document.getElementById("model-popover");

  langBtn?.addEventListener("click", () => setTimeout(() => placePopover(langBtn, langPop, false), 0));
  modelBtn?.addEventListener("click", () => setTimeout(() => placePopover(modelBtn, modelPop, true), 0));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (langPop && !langPop.hidden) { langPop.hidden = true; langBtn?.setAttribute("aria-expanded", "false"); }
      if (modelPop && !modelPop.hidden) { modelPop.hidden = true; modelBtn?.setAttribute("aria-expanded", "false"); }
    }
  });
})();
