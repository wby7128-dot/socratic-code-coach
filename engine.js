/**
 * 纯前端苏格拉底引导状态机引擎 (零外部 AI 接口)
 * 第二轮全面加固：
 * 1. 答案判别支持反例/矛盾句拒绝（不再盲目子串命中即放行）；
 * 2. 路由顺序修正：当前待答题优先判题（支持 "1"/"%"/"i" 等单字符正确填空，且含"不会"的正确解释不再误判为求助）；
 * 3. 当前待答题期间提交补全代码直接走当前题校验，不会错误重开新体检；
 * 4. 多 Bug 代码逐项记录状态（unreviewed / explained / verified），未全核验绝不宣称「全部隐患已修复」；
 * 5. 双引擎反复降级同步支持更新到更高阶段（不限于 idle）。
 */

import { analyzeCodeForSocratic, looksLikeCode } from "./analyzer.js";
import { matchTopic } from "./knowledge.js";

const SPOILER_BEG_RE =
  /(直接给.*答案|给我完整代码|直接帮我写|别问了|快告诉我答案|直接改好|把代码发我|不想想|直接给源码|替我写)/i;

// 仅匹配明确的短求助指令或动作按钮，绝不劫持含「不会」的技术解释（如「递归不会停止」）
function isExplicitHelpCommand(text) {
  const s = text.trim();
  if (/^[💡🧪🧱🔍🤔]\s*/.test(s)) {
    return /(提示|例子|卡住|定位|边界|排查|考考我|不懂)/.test(s);
  }
  if (s.length <= 16) {
    return /^(不会|不懂|我不会|我不懂|卡住了?|没思路|不知道|不清楚|给点提示|给我一点提示|再提示一下?|换个例子|换一个例子|这步没懂|教教我|再细一点)[。！!？?]*$/i.test(
      s
    );
  }
  return false;
}

function isExplicitScaffoldCommand(text) {
  const s = text.trim();
  if (/^🧱\s*/.test(s)) return true;
  if (s.length <= 20) {
    return /(填空框架|代码框架|填空骨架|给.*框架|给.*模板|检查清单)/.test(s);
  }
  return false;
}

// 识别明显敷衍 / 无意义重复字符（仅在当前步骤判题未命中时作为兜底，不拦截 "1"/"%"/"i" 等有效短答案）
function isGibberishOrFiller(text) {
  const s = text.trim();
  if (s.length === 0) return true;
  if (
    /^(哈+|呵+|嗯+|哦+|好+|行+|对+|是+|ok|yes|no|123+|test|随便|不知道|不清楚|没想法|跳过|过|pass|\.+|[?？!！]+)$/i.test(
      s
    )
  ) {
    return true;
  }
  const chars = [...s.replace(/\s+/g, "")];
  if (chars.length >= 3) {
    const freq = new Map();
    for (const ch of chars) freq.set(ch, (freq.get(ch) || 0) + 1);
    const maxFreq = Math.max(...freq.values());
    if (maxFreq / chars.length >= 0.7) return true;
  }
  return false;
}

// 识别「否认存在 Bug / 声称一切正常」的误判回答（防止「不会报错，程序一切正常」命中「报错」被判对）
function claimsNoBug(text) {
  return /(不会|没|没有|不|并非).{0,4}(报错|崩溃|异常|出错|越界|泄露|注入|死循环|清零|归零|问题|风险|隐患|故障)|一切正常|挺正常的?|很正常|没啥问题|没什么问题|正常返回|正常运行/.test(
    text
  );
}

// 通用矛盾/反事实否定短语检测（当步骤未指定专属 rejectPatterns 时辅助拦截明显错误主张）
function hasContradictoryClaim(text) {
  return /(完全没有必要|根本不需要|随便返回\s*(true|false|0|1)|直接认为都对|不用管它|没必要处理)/i.test(
    text
  );
}

const SAFE_ACTION_CHIPS = [
  "💡 给我一点提示",
  "🧱 给我带空白的填空框架",
  "🧪 换一个更小的例子带我推",
];

export class SocraticEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.mode = "idle"; // 'idle' | 'bug_guided' | 'comprehension_viva' | 'topic_ladder' | 'polya_general'
    this.step = 0; // 0 = idle, 1..3 = active step, 4 = passed
    this.hintCount = 0;
    this.topic = null;
    this.codeReport = null;
    this.originalQuestion = "";
    this.evidenceLog = [];
    this.polyaContext = { question: "", step1Answer: "", step2Answer: "" };
  }

  /**
   * 统一会话同步：支持云端 -> 本地 -> 云端 -> 本地反复降级，始终同步最新进度（不限于 idle）
   */
  restoreContextIfIdle(session) {
    if (!session || !session.originalQuestion) return;
    const orig = session.originalQuestion;
    const targetStep = Number(session.step) || 0;

    if (this.mode === "idle" || this.originalQuestion !== orig) {
      this.originalQuestion = orig;
      if (looksLikeCode(orig)) {
        this.startCodeSession(orig);
      } else {
        const matched = matchTopic(orig);
        if (matched) this.startTopicSession(matched);
        else this.startPolyaSession(orig);
      }
    }

    if (targetStep > this.step && targetStep <= 4) {
      this.step = targetStep;
    }
  }

  /**
   * 处理一轮用户输入
   * 路由顺序：明确新题/空闲初始化 -> 防抄袭 -> 明确求助/填空命令 -> 当前题答案校验 -> 敷衍兜底
   */
  reply(userText) {
    const text = userText.trim();
    const isActiveLearning = this.mode !== "idle" && this.step >= 1 && this.step <= 3;

    // 1. 仅在空闲/已通关，或用户明确要求「新代码体检」时，粘贴代码才新开体检会话；
    //    在当前题进行中提交补全代码（如回文题第2步贴 def is_palindrome），直接交给当前题校验！
    if (looksLikeCode(text)) {
      const explicitNewCode = /(新代码|换一段代码|重新体检|帮我体检这段)/.test(text);
      if (!isActiveLearning || explicitNewCode) {
        this.originalQuestion = text;
        return this.startCodeSession(text);
      }
    }

    // 2. 匹配题库新主题（仅在空闲/已通关，或明确换题指令时切换）
    const matchedTopic = matchTopic(text);
    if (
      matchedTopic &&
      (!isActiveLearning ||
        (matchedTopic.id !== this.topic?.id &&
          /(换一题|再来一道|挑战下一题|新题)/.test(text)))
    ) {
      this.originalQuestion = text;
      return this.startTopicSession(matchedTopic);
    }

    // 3. 空闲或刚通关 -> 启动通用波利亚 3 步拆解
    if (!isActiveLearning) {
      if (isGibberishOrFiller(text) || text.length < 2) {
        return {
          step: 0,
          passed: false,
          evidenceAccepted: false,
          stageLabel: "👋 准备开始",
          content:
            "我还没收到你的编程题目或代码哦！你可以直接**粘贴一段报错/作业代码**，或者问我一道具体的编程题（例如「怎么写二分查找」「怎么判断回文字符串」）。",
          followups: ["怎么用 Python 判断回文字符串？", "怎么写二分查找？一步步引导我"],
        };
      }
      this.originalQuestion = text;
      return this.startPolyaSession(text);
    }

    // 4. 「直接给我答案」反抄袭拦截盾
    if (SPOILER_BEG_RE.test(text)) {
      return this.handleSpoilerRefusal();
    }

    // 5. 明确求助 / 填空指令（短指令或动作按钮，绝不误伤长技术解释）
    if (isExplicitScaffoldCommand(text)) {
      return this.handleScaffoldRequest();
    }
    if (isExplicitHelpCommand(text)) {
      return this.handleHintRequest();
    }

    // 6. 优先进入当前题的答案校验（确保 "1"、"%"、"i" 等有效单字符答案以及补全代码被正确评判）
    if (this.mode === "topic_ladder") {
      return this.advanceTopic(text);
    }
    if (this.mode === "bug_guided") {
      return this.advanceBugGuided(text);
    }
    if (this.mode === "comprehension_viva") {
      return this.advanceViva(text);
    }
    return this.advancePolya(text);
  }

  /* ==================== 1. 本地代码诊断模式（支持多 Bug 逐项核验） ==================== */
  startCodeSession(rawText) {
    const report = analyzeCodeForSocratic(rawText);
    this.codeReport = report;
    this.hintCount = 0;
    this.evidenceLog = [];

    if (report.type === "bug_guided") {
      this.mode = "bug_guided";
      this.step = 1;
      this.codeReport.findingIndex = 0;
      this.codeReport.findingStates = report.findings.map((f) => ({
        id: f.id,
        title: f.title,
        status: "unreviewed",
      }));
      const p = report.findings[0];
      return {
        step: 1,
        passed: false,
        evidenceAccepted: false,
        widget: p.widget || null,
        findingProgress: { current: 1, total: report.findings.length },
        stageLabel:
          report.findings.length > 1
            ? `第 1/${report.findings.length} 项 · 第 1 步 · 体检定位（${p.severity}）`
            : `第 1 步 · 体检定位（${p.severity}）`,
        content: `收到你的代码！我已经用本地规则库逐行扫完了——**我不会直接替你把代码改好**，咱们一起把隐患揪出来。${report.extraNote}\n\n${p.step1Question}`,
        followups: [],
      };
    }

    // 未命中本地规则库 -> 答辩考官模式（措辞诚实，不宣称代码绝对无 Bug）
    this.mode = "comprehension_viva";
    this.step = 1;
    return {
      step: 1,
      passed: false,
      evidenceAccepted: false,
      stageLabel: "🎓 考官第 1 问 · 确认核心输入输出",
      content: `我用本地规则库扫了一遍你的 **\`${report.fnName}\`** 代码，**未发现本规则库覆盖的常见 Bug 或安全风险**（注意：这不代表代码绝对无错，仍需结合测试用例验证）。\n\n现在进入 **3 题苏格拉底答辩闯关**（全答对才亮 🟢 绿灯）：\n\n**第 1 问**：请用你自己的话告诉我——这段 \`${report.fnName}(${report.fnParams})\` 接收什么**输入**、最终算出什么**输出**？请顺手举一个**具体的输入→输出小例子**。`,
      followups: SAFE_ACTION_CHIPS,
    };
  }

  advanceBugGuided(text) {
    if (isGibberishOrFiller(text)) {
      return this.fillerGuardReply(text);
    }

    const idx = this.codeReport.findingIndex || 0;
    const p = this.codeReport.findings[idx];
    const totalFindings = this.codeReport.findings.length;
    const fp = { current: idx + 1, total: totalFindings };
    const itemPrefix = totalFindings > 1 ? `第 ${idx + 1}/${totalFindings} 项 · ` : "";

    if (this.step === 1) {
      const deniedBug = claimsNoBug(text);
      const hit = !deniedBug && !hasContradictoryClaim(text) && this.matchesAnyUnnegated(text, p.step1Keywords);
      if (!hit) {
        this.hintCount += 1;
        return {
          step: 1,
          passed: false,
          evidenceAccepted: false,
          findingProgress: fp,
          stageLabel: `${itemPrefix}第 1 步 · ${deniedBug ? "再代入极端输入测一次" : "证据还不够，再盯紧这一行"}`,
          content: deniedBug
            ? `先别急着下结论「一切正常」哦！很多作业代码用普通数据都能跑通，但一遇到极端输入就会翻车。\n\n> 💡 提示：${p.step1Hint}\n\n请重新把极端情况代入 **第 ${p.lineNo} 行** 算一遍：具体会发生什么后果？`
            : `还没有踩中 **第 ${p.lineNo} 行** 真正的隐患点哦！再看一眼提示：\n\n> 💡 提示：${p.step1Hint}\n\n请明确告诉我：运行到这一行时，具体会发生什么错误或后果？`,
          followups: [],
        };
      }
      this.codeReport.findingStates[idx].status = "explained";
      this.evidenceLog.push({ step: 1, finding: p.id, answer: text });
      this.step = 2;
      this.hintCount = 0;
      return {
        step: 2,
        passed: false,
        evidenceAccepted: true,
        findingProgress: fp,
        stageLabel: `${itemPrefix}第 2 步 · 自己想出修复方案`,
        content: p.step2Question,
        followups: [],
      };
    }

    if (this.step === 2) {
      const hit = !hasContradictoryClaim(text) && this.matchesAnyUnnegated(text, p.step2Keywords);
      if (!hit) {
        this.hintCount += 1;
        return {
          step: 2,
          passed: false,
          evidenceAccepted: false,
          findingProgress: fp,
          stageLabel: `${itemPrefix}第 2 步 · 试着补全修复逻辑`,
          content: `你的回答里还没有出现可落地的修复方式（还不能直接跳到下一步哦）。我把外面的架子搭好，请你写出最核心的空白处或修复思路：\n\n${p.step2Scaffold}`,
          followups: [],
        };
      }

      this.codeReport.findingStates[idx].status = "fixed";
      this.evidenceLog.push({ step: 2, finding: p.id, answer: text });
      this.step = 3;
      this.hintCount = 0;

      // 无论单 Bug 还是多 Bug，都先对当前项做第 3 步测试用例验证，绝不跳步或过早宣称全部修通！
      return {
        step: 3,
        passed: false,
        evidenceAccepted: true,
        findingProgress: fp,
        stageLabel: `${itemPrefix}第 3 步 · 设计测试用例验证当前修复`,
        content: `${p.step3Question}\n\n---\n\n最后一步核验：假设你已经按刚才的思路修好了 **第 ${idx + 1} 处隐患**，答辩老师问你**「你会拿哪 2 组测试输入（1 组正常输入 + 1 组触发该隐患的极端/边界输入）来证明它真的修好了？」** 请写出具体输入和预期输出！`,
        followups: [],
      };
    }

    // step === 3：验证当前项测试用例
    const hasTestEvidence =
      !hasContradictoryClaim(text) &&
      /(正常|边界|空|\[\]|0|负数|非法|注入|报错|返回|输出|结果|预期|输入|测试|case|用例)/.test(text) &&
      text.length >= 8;

    if (!hasTestEvidence) {
      return {
        step: 3,
        passed: false,
        evidenceAccepted: false,
        findingProgress: fp,
        stageLabel: `${itemPrefix}第 3 步 · 请写出具体测试输入与预期结果`,
        content: `测试用例要包含**具体输入和预期输出**哦！例如：\n- 正常输入：传一组普通数据，预期返回什么？\n- 边界/极端输入：传刚才会触发问题的输入（如空列表 \`[]\`、\`0\` 或非法值），修好后预期返回什么？`,
        followups: [],
      };
    }

    this.codeReport.findingStates[idx].status = "verified";
    this.evidenceLog.push({ step: 3, finding: p.id, answer: text });

    // 检查是否还有未核验的其余隐患
    const remaining = totalFindings - (idx + 1);
    if (remaining > 0) {
      this.codeReport.findingIndex = idx + 1;
      const nextFinding = this.codeReport.findings[idx + 1];
      this.step = 1;
      this.hintCount = 0;
      return {
        step: 1,
        passed: false,
        evidenceAccepted: true,
        widget: nextFinding.widget || null,
        findingProgress: { current: idx + 2, total: totalFindings },
        stageLabel: `第 ${idx + 2}/${totalFindings} 项 · 第 1 步 · 排查下一处隐患`,
        content: `第 ${idx + 1} 项隐患（${p.title}）已完成定位、修复推导与用例核验！\n\n当前代码中**仍有 ${remaining} 项待处理隐患**（全部核验后才亮绿灯），我们继续第 ${idx + 2} 项：\n\n${nextFinding.step1Question}`,
        followups: [],
      };
    }

    this.step = 4;
    return {
      step: 4,
      passed: true,
      evidenceAccepted: true,
      findingProgress: { current: totalFindings, total: totalFindings },
      stageLabel: `通关绿灯 · 全部 ${totalFindings} 项规则检测隐患已核验`,
      content: `测试方案非常扎实！这份代码里由本地规则库检出的 **全部 ${totalFindings} 项隐患**，均已由你独立走完「定位 → 修复推导 → 用例验证」闭环。\n\n**恭喜完成本次代码体检闯关！** 建议立刻回到编辑器改完代码并实际跑通你刚才设计的测试用例。`,
      followups: ["继续粘贴下一段代码体检", "挑战一道经典题：两数之和"],
    };
  }

  /* ==================== 2. 答辩考官模式 ==================== */
  advanceViva(text) {
    if (isGibberishOrFiller(text)) {
      return this.fillerGuardReply(text);
    }
    const r = this.codeReport;

    if (this.step === 1) {
      const hasIOEvidence =
        !hasContradictoryClaim(text) &&
        /(输入|输出|返回|结果|参数|传入|得到|计算|打印|判断|查找|排序|->|=>|=|\d+|\[.*\])/.test(text) &&
        text.length >= 6;
      if (!hasIOEvidence) {
        return {
          step: 1,
          passed: false,
          evidenceAccepted: false,
          stageLabel: "🎓 考官第 1 问 · 请给出具体的输入与输出示例",
          content: `回答还太笼统啦！请明确写出：**给 \`${r.fnName}\` 传入什么具体值，它会返回什么结果？**（例如：「输入 \`...\`，输出 \`...\`」）`,
          followups: SAFE_ACTION_CHIPS,
        };
      }
      this.evidenceLog.push({ step: 1, answer: text });
      this.step = 2;
      this.hintCount = 0;
      const focusDesc = r.isRecursive
        ? `我注意到 **第 ${r.keyLineNo} 行** 出现了函数自己调用自己（递归）`
        : `请看最核心的 **第 ${r.keyLineNo} 行**`;
      return {
        step: 2,
        passed: false,
        evidenceAccepted: true,
        stageLabel: "💡 考官第 2 问 · 剖析核心执行逻辑",
        content: `第 1 问过关！\n\n**第 2 问**：${focusDesc}：\n\`\`\`${r.lang}\n${r.keyLineText}\n\`\`\`\n请你解释：**这一行在整个程序里起什么作用？**如果把这一行删掉或改错条件，结果会怎么跑偏？`,
        followups: SAFE_ACTION_CHIPS,
      };
    }

    if (this.step === 2) {
      const hasLogicEvidence =
        !hasContradictoryClaim(text) &&
        /(循环|遍历|条件|判断|递归|终止|更新|累加|比较|筛选|控制|死循环|漏|报错|不对|少|多|重复|变量|return|if|for|while)/i.test(
          text
        ) &&
        text.length >= 6;
      if (!hasLogicEvidence) {
        return {
          step: 2,
          passed: false,
          evidenceAccepted: false,
          stageLabel: "💡 考官第 2 问 · 请结合代码行为说明原因",
          content: `还缺少关键的逻辑解释哦！试着结合 **第 ${r.keyLineNo} 行** \`${r.keyLineText}\` 回答：它是在控制「循环遍历」、「条件筛选」还是「递归拆解」？删掉它会导致什么具体错误？`,
          followups: SAFE_ACTION_CHIPS,
        };
      }
      this.evidenceLog.push({ step: 2, answer: text });
      this.step = 3;
      this.hintCount = 0;
      return {
        step: 3,
        passed: false,
        evidenceAccepted: true,
        stageLabel: "🧪 考官第 3 问 · 极端边界压力测试",
        content: `讲得很有条理！还剩最后 1 问：\n\n**第 3 问**：如果我现在故意给 \`${r.fnName}\` 传一个**极端输入**（比如空列表 \`[]\`、\`0\`、负数、或超大数字），这段代码扛得住吗？如果扛不住，应该怎么加防御判断？`,
        followups: ["💡 给一点边界排查提示", "🧪 拿一个极端输入考考我"],
      };
    }

    const hasEdgeEvidence =
      !hasContradictoryClaim(text) &&
      /(空|0|负|越界|报错|异常|崩溃|判断|if|return|拦截|校验|范围|超时|栈溢出|防御|扛不住|处理|限制)/i.test(
        text
      ) &&
      text.length >= 6;
    if (!hasEdgeEvidence) {
      return {
        step: 3,
        passed: false,
        evidenceAccepted: false,
        stageLabel: "🧪 考官第 3 问 · 请说明具体边界风险与防守办法",
        content: `还不能亮绿灯哦！请挑一种具体极端输入（如空值、\`0\`、负数或超大数据），说出它会引发什么问题，以及你在代码开头会怎么用 \`if\` 或异常处理挡住它。`,
        followups: ["💡 给一点边界排查提示"],
      };
    }

    this.evidenceLog.push({ step: 3, answer: text });
    this.step = 4;
    return {
      step: 4,
      passed: true,
      evidenceAccepted: true,
      stageLabel: "🟢 答辩绿灯通过 · 已完成 3 项规则答辩验证",
      content: `太赞了！你已经能独立讲清 **「输入输出 → 核心行逻辑 → 极端边界防御」**，完成了本次基于规则的 3 步答辩演练！`,
      followups: ["继续粘贴下一段代码体检", "挑战一道经典题：二分查找"],
    };
  }

  /* ==================== 3. 高频编程题库引导模式（支持单字符答案 + 拒绝矛盾错答） ==================== */
  startTopicSession(topic) {
    this.mode = "topic_ladder";
    this.topic = topic;
    this.step = 1;
    this.hintCount = 0;
    this.evidenceLog = [];
    const s1 = topic.steps[0];
    return {
      step: 1,
      passed: false,
      evidenceAccepted: false,
      widget: s1.widget || null,
      stageLabel: s1.stageLabel,
      content: `好题！我们来攻克 **「${topic.title}」**——老规矩，**我不直接丢给你完整代码**，分 3 小步带你亲自推导出来。\n\n${s1.prompt}`,
      followups: s1.followups,
    };
  }

  advanceTopic(text) {
    const currentIdx = this.step - 1;
    const curStep = this.topic.steps[currentIdx];

    // 先检查是否命中反例/矛盾错误主张
    const rejected =
      hasContradictoryClaim(text) ||
      (Array.isArray(curStep.rejectPatterns) &&
        curStep.rejectPatterns.some((re) => re.test(text)));

    // 再严格检查当前步核心概念/表达式（单字符如 "1"、"%"、"i" 只要在当前步 keywords 中就直接通过！）
    const hit = !rejected && this.matchesAny(text, curStep.keywords);

    if (!hit) {
      if (isGibberishOrFiller(text)) {
        return this.fillerGuardReply(text);
      }
      this.hintCount += 1;
      if (rejected) {
        return {
          step: this.step,
          passed: false,
          evidenceAccepted: false,
          stageLabel: `${curStep.stageLabel}（方向相反了，再核对一下）`,
          content: `这个判断和题目要求刚好相反哦，先别急着进入下一步！我们用反例检验一下：\n\n> 💡 提示：${curStep.hint}\n\n顺着这个反例再重新思考并写出你的判断？`,
          followups: curStep.followups,
        };
      }
      if (this.hintCount === 1) {
        return {
          step: this.step,
          passed: false,
          evidenceAccepted: false,
          stageLabel: `${curStep.stageLabel}（还差一步）`,
          content: `你的回答还没有命中这一步的核心判据，先不急着跳下一关！看看这个线索再想一下：\n\n> 💡 提示：${curStep.hint}\n\n顺着这个方向，把你的判断或关键表达式写出来试试？`,
          followups: curStep.followups,
        };
      }
      return {
        step: this.step,
        passed: false,
        evidenceAccepted: false,
        stageLabel: `${curStep.stageLabel}（脚手架辅助）`,
        content: `没关系，我把外围架子给你搭好，请你**亲自填出空白处**再发给我验证：\n\n${curStep.scaffold}`,
        followups: curStep.followups,
      };
    }

    this.evidenceLog.push({ step: this.step, answer: text });

    if (this.step < 3) {
      this.step += 1;
      this.hintCount = 0;
      const nextStep = this.topic.steps[this.step - 1];
      return {
        step: this.step,
        passed: false,
        evidenceAccepted: true,
        stageLabel: nextStep.stageLabel,
        content: nextStep.prompt,
        followups: nextStep.followups,
      };
    }

    this.step = 4;
    return {
      step: 4,
      passed: true,
      evidenceAccepted: true,
      stageLabel: `🟢 通关绿灯 · 已独立推导「${this.topic.title}」`,
      content: curStep.passSummary,
      followups: ["挑战下一题：二分查找", "挑战下一题：两数之和", "粘贴我自己的代码体检"],
    };
  }

  /* ==================== 4. 通用波利亚 3 步拆解教练 ==================== */
  startPolyaSession(text) {
    this.mode = "polya_general";
    this.step = 1;
    this.hintCount = 0;
    this.evidenceLog = [];
    this.polyaContext = { question: text, step1Answer: "", step2Answer: "" };

    return {
      step: 1,
      passed: false,
      evidenceAccepted: false,
      stageLabel: "🔍 第 1 步 · 明确输入与期望输出",
      content: `收到你的问题：**「${this.clip(text, 48)}」**。\n\n我们用经典的 **「3 步拆解法」** 一起把思路理清楚：\n\n**第 1 步**：先忘掉语法，想象你手头有一个**最简单的具体例子**——如果把这道题当成一个黑盒函数，你喂给它的 **输入** 是什么？你期望它吐出的 **输出** 是什么？`,
      followups: SAFE_ACTION_CHIPS,
    };
  }

  advancePolya(text) {
    if (isGibberishOrFiller(text)) {
      return this.fillerGuardReply(text);
    }

    if (this.step === 1) {
      const hasIO =
        !hasContradictoryClaim(text) &&
        /(输入|输出|返回|结果|例如|比如|例子|数组|列表|字符串|数字|整数|->|=>|=|\d+|\[.*\])/.test(text) &&
        text.length >= 6;
      if (!hasIO) {
        return {
          step: 1,
          passed: false,
          evidenceAccepted: false,
          stageLabel: "🔍 第 1 步 · 需要具体的输入输出例子",
          content: `这一步需要你明确写出**具体输入和期望输出**哦。\n\n试着按这个格式回复我：\n> 「比如输入是 ____，我希望程序输出 ____」`,
          followups: SAFE_ACTION_CHIPS,
        };
      }
      this.polyaContext.step1Answer = text;
      this.evidenceLog.push({ step: 1, answer: text });
      this.step = 2;
      this.hintCount = 0;
      return {
        step: 2,
        passed: false,
        evidenceAccepted: true,
        stageLabel: "💡 第 2 步 · 拆解中间步骤（人脑怎么算）",
        content: `输入输出已经很清晰了！\n\n**第 2 步**：现在假设只能靠你**拿笔在纸上**把刚才的输入一步步算成输出——你需要用什么**循环（\`for\` / \`while\`）**、什么**条件判断（\`if\`）**，或者什么**变量/数据结构**记住中间结果？`,
        followups: SAFE_ACTION_CHIPS,
      };
    }

    if (this.step === 2) {
      const hasFlow =
        !hasContradictoryClaim(text) &&
        /(循环|遍历|for|while|判断|if|变量|计数|累加|字典|dict|列表|list|数组|集合|set|栈|队列|排序|查找|比较|递归|指针|步骤|先.*再)/i.test(
          text
        ) &&
        text.length >= 6;
      if (!hasFlow) {
        return {
          step: 2,
          passed: false,
          evidenceAccepted: false,
          stageLabel: "💡 第 2 步 · 请拆出具体的程序步骤",
          content: `还没有看到具体的算法步骤哦！试着告诉我：\n1. 要不要逐个遍历数据（\`for\` / \`while\`）？\n2. 需不需要条件筛选（\`if\`）？\n3. 中间要用什么变量或字典/列表暂存结果？`,
          followups: SAFE_ACTION_CHIPS,
        };
      }
      this.polyaContext.step2Answer = text;
      this.evidenceLog.push({ step: 2, answer: text });
      this.step = 3;
      this.hintCount = 0;
      return {
        step: 3,
        passed: false,
        evidenceAccepted: true,
        stageLabel: "🧪 第 3 步 · 写出核心伪代码 & 边界自检",
        content: `思路骨架已经成形了！\n\n**第 3 步**：请写出最核心的 1～3 行伪代码/表达式，并顺便说明——如果遇到**空输入、\`0\` 或非法值**这种边界情况，你打算怎么处理？`,
        followups: ["💡 给一点边界排查提示", "🧱 给我通用代码骨架"],
      };
    }

    const hasCodeOrEdge =
      !hasContradictoryClaim(text) &&
      /(空|0|负|边界|判断|if|return|for|while|异常|try|len|==|!=|<=|>=|报错|拦截|处理|伪代码)/i.test(
        text
      ) &&
      text.length >= 8;
    if (!hasCodeOrEdge) {
      return {
        step: 3,
        passed: false,
        evidenceAccepted: false,
        stageLabel: "🧪 第 3 步 · 请补全核心逻辑或边界处理",
        content: `就差最后一步整理啦！请写出一两句核心逻辑（或 \`if\` 边界防守方案，比如输入为空时返回什么）再提交！`,
        followups: ["💡 给一点边界排查提示", "🧱 给我通用代码骨架"],
      };
    }

    this.evidenceLog.push({ step: 3, answer: text });
    this.step = 4;
    return {
      step: 4,
      passed: true,
      evidenceAccepted: true,
      stageLabel: "🟢 已完成 3 步思路整理（代码正确性待实测验证）",
      content: `非常棒！你已经完成了本题的 **3 步思路整理**：\n1. **定边界**：明确输入输出与小样例；\n2. **拆流程**：确定循环/判断与状态变量；\n3. **防踩坑**：梳理了核心逻辑与边界处理思路。\n\n*(说明：通用离线模式仅校验思路完整度，具体代码正确性请在编辑器中运行测试，或把写好的代码贴回来继续体检！)*`,
      followups: ["挑战经典题：冒泡排序", "挑战经典题：素数判断"],
    };
  }

  /* ==================== 5. 兜底、反抄袭盾与渐进提示 ==================== */
  fillerGuardReply(text) {
    return {
      step: this.step,
      passed: false,
      evidenceAccepted: false,
      stageLabel: `🧐 第 ${this.step} 步 · 请先给出你的真实思考`,
      content: `先别急着糊弄过关呀 😄 刚才那句「${this.clip(text, 20)}」里还没有具体的推理依据，所以我不能给你点亮下一步。\n\n试着用**一两句具体的话**回答刚才的问题，或者点下方按钮要一点小提示。`,
      followups: SAFE_ACTION_CHIPS,
    };
  }

  handleSpoilerRefusal() {
    let scaffoldBlock = "";
    if (this.mode === "topic_ladder" && this.topic) {
      scaffoldBlock = `\n\n${this.topic.steps[Math.min(this.step - 1, 2)].scaffold}`;
    } else if (this.mode === "bug_guided" && this.codeReport?.findings) {
      const p = this.codeReport.findings[this.codeReport.findingIndex || 0];
      scaffoldBlock = p ? `\n\n${p.step2Scaffold}` : "";
    } else {
      scaffoldBlock = `\n\n\`\`\`python\ndef solve(data):\n    # 1. 先拦截空输入\n    if not data:\n        return ____\n    # 2. 初始化结果变量并遍历处理\n    result = ____\n    for item in data:\n        ____\n    return result\n\`\`\``;
    }

    return {
      step: this.step,
      passed: false,
      evidenceAccepted: false,
      stageLabel: "🛡️ 教练原则 · 绝不直接代写，但我陪你跨过去",
      content: `哈哈，我就知道你想让我直接把完整代码端上来 😄\n\n不过我们的约定是**「人是主体，工具助思」**——如果我现在直接甩答案，答辩时老师随便指着一行问「这里为什么要这么写」，你可能就会卡壳。\n\n我把难度降到最低，给你搭一个**填空脚手架**，核心空白处必须由你自己写出来：${scaffoldBlock}`,
      followups: ["💡 给我一点提示", "🧪 换一个更小的例子带我推"],
    };
  }

  handleHintRequest() {
    this.hintCount += 1;
    if (this.mode === "topic_ladder" && this.topic) {
      const s = this.topic.steps[Math.min(this.step - 1, 2)];
      const body =
        this.hintCount === 1
          ? `卡住完全正常，我们来拆小一点：\n\n> 💡 提示：${s.hint}\n\n现在有没有一点灵感了？试着把你的想法打在输入框里发给我！`
          : `我再扶你一把，直接看这个半成品骨架：\n\n${s.scaffold}\n\n请把空白处应该填的内容自己写出来告诉我。`;
      return {
        step: this.step,
        passed: false,
        evidenceAccepted: false,
        stageLabel: `💡 渐进提示（第 ${this.step} 步）`,
        content: body,
        followups: ["🧱 给我带空白的填空框架"],
      };
    }

    if (this.mode === "bug_guided" && this.codeReport?.findings) {
      const p = this.codeReport.findings[this.codeReport.findingIndex || 0];
      if (p) {
        const body =
          this.step === 1
            ? `给你一个放大镜线索：\n\n> 💡 提示：${p.step1Hint}\n\n对照 **第 ${p.lineNo} 行** 再看一眼，把你的判断打出来发给我！`
            : `看这个修复填空架子，你只补空白处：\n\n${p.step2Scaffold}`;
        return {
          step: this.step,
          passed: false,
          evidenceAccepted: false,
          stageLabel: `💡 代码体检提示（第 ${this.step} 步）`,
          content: body,
          followups: ["🧱 给我带空白的填空框架"],
        };
      }
    }

    if (this.mode === "comprehension_viva" && this.codeReport) {
      const r = this.codeReport;
      return {
        step: this.step,
        passed: false,
        evidenceAccepted: false,
        stageLabel: `💡 拆解小提示（第 ${this.step} 问）`,
        content: `教你一个看懂任何代码的万能方法——**「代入最小数字人肉跑一遍」**：\n\n- 看第 1 行参数 \`(${r.fnParams})\` 接了什么值；\n- 盯住第 ${r.keyLineNo} 行 \`${r.keyLineText}\`，看它把变量怎么一步步变了样；\n- 最后看 \`return\` 把什么交了出去。\n\n试着把你的推理打在输入框里发给我！`,
        followups: [],
      };
    }

    return {
      step: this.step,
      passed: false,
      evidenceAccepted: false,
      stageLabel: "💡 拆题小提示",
      content: `卡住的时候，记住程序员的「三板斧」：\n1. **举个最小例子**（比如只有 3 个元素的数组 \`[3, 1, 2]\`）；\n2. **问自己**：需要遍历每个元素吗（\`for\`）？需要挑出满足条件的吗（\`if\`）？\n3. **查边界**：空输入、0 或负数怎么办？\n\n挑你最有把握的一点打出来发给我，我们接着往下推！`,
      followups: ["🧱 给我通用代码骨架"],
    };
  }

  handleScaffoldRequest() {
    if (this.mode === "topic_ladder" && this.topic) {
      const s = this.topic.steps[Math.min(this.step - 1, 2)];
      return {
        step: this.step,
        passed: false,
        evidenceAccepted: false,
        stageLabel: `🧱 填空脚手架（第 ${this.step} 步）`,
        content: `给你搭好骨架啦，请把核心空白处自己写出来发给我验证：\n\n${s.scaffold}`,
        followups: ["💡 给我一点提示"],
      };
    }
    if (this.mode === "bug_guided" && this.codeReport?.findings) {
      const p = this.codeReport.findings[this.codeReport.findingIndex || 0];
      if (p) {
        return {
          step: this.step,
          passed: false,
          evidenceAccepted: false,
          stageLabel: `🧱 修复脚手架（第 ${this.step} 步）`,
          content: `给你搭好修复骨架，试试把空白处填出来发给我：\n\n${p.step2Scaffold}`,
          followups: ["💡 给我一点提示"],
        };
      }
    }
    return this.handleSpoilerRefusal();
  }

  matchesAny(text, keywords = []) {
    const lower = text.toLowerCase();
    return keywords.some((kw) => lower.includes(String(kw).toLowerCase()));
  }

  /**
   * 否定敏感匹配：若命中关键词紧跟在「不会/没/没有/不/并非」之后（如「不会报错」），则视为否定而非命中
   */
  matchesAnyUnnegated(text, keywords = []) {
    const lower = text.toLowerCase();
    const negPrefixRe = /(不会|没有|没|并非|不会出现|不会发生|不)\s*$/;
    return keywords.some((kw) => {
      const needle = String(kw).toLowerCase();
      let pos = lower.indexOf(needle);
      while (pos !== -1) {
        const before = lower.slice(Math.max(0, pos - 6), pos);
        if (!negPrefixRe.test(before)) return true;
        pos = lower.indexOf(needle, pos + needle.length);
      }
      return false;
    });
  }

  clip(str, max) {
    return str.length > max ? `${str.slice(0, max)}…` : str;
  }
}
