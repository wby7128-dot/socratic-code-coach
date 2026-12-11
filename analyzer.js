/**
 * 纯前端本地代码静态诊断与苏格拉底引导题生成器 (零外部 AI 依赖)
 * 支持识别用户粘贴的 Python / JS / C / Java / SQL 代码，定位真实行号与标识符，
 * 并生成「绝不直接替改代码」的 3 步启发式追问链。
 */

export function looksLikeCode(text) {
  if (!text || text.trim().length < 12) return false;
  if (/```[\s\S]*```/.test(text)) return true;
  const lines = text.trim().split(/\r?\n/);
  let score = 0;
  const codeSignals = [
    /\b(def|function|class|return|import|from|const|let|var|int|void|public|static)\b/,
    /\b(for|while|if|elif|else)\b.*[:{(]/,
    /[=!<>]=|\+=|-=|\*=|\/=/,
    /\b(print|console\.log|printf|System\.out|input|SELECT|INSERT|UPDATE)\b/i,
    /#include\s*<|=>|\bself\.|\bthis\./,
    /^\s{2,}\S+/m,
  ];
  for (const re of codeSignals) {
    if (re.test(text)) score += 1;
  }
  if (lines.length >= 3 && score >= 2) return true;
  if (lines.length >= 2 && /[;{}()]/.test(text) && score >= 2) return true;
  return false;
}

export function extractPureCode(text) {
  const fenced = text.match(/```(?:\w+)?\r?\n([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  // Strip leading conversational line if it doesn't look like code
  const lines = text.split(/\r?\n/);
  const codeStart = lines.findIndex((line) =>
    /^\s*(def |function |class |import |from |#include|const |let |var |int |public |for |while |if |[a-zA-Z_]\w*\s*=|SELECT )/i.test(
      line
    )
  );
  if (codeStart > 0 && lines.length - codeStart >= 2) {
    return lines.slice(codeStart).join("\n").trim();
  }
  return text.trim();
}

export function detectLanguage(code) {
  if (/\bdef\s+\w+\s*\(|\bprint\s*\(|\belif\b|:\s*$/m.test(code)) return "python";
  if (/#include\s*<|\bprintf\s*\(|\bint\s+main\s*\(/.test(code)) return "c";
  if (/System\.out\.println|public\s+static\s+void\s+main/.test(code)) return "java";
  if (/\b(const|let|function)\b|console\.log|=>/.test(code)) return "javascript";
  if (/\bSELECT\b[\s\S]+\bFROM\b/i.test(code)) return "sql";
  return "python";
}

/**
 * 扫描代码中的隐患或核心逻辑结构，返回按优先级排序的引导议题
 */
export function analyzeCodeForSocratic(rawText) {
  const code = extractPureCode(rawText);
  const lang = detectLanguage(code);
  const lines = code.split(/\r?\n/);
  const findings = [];

  // 1. 硬编码密钥 / 密码隐患
  lines.forEach((line, idx) => {
    const m = line.match(
      /\b(api[_-]?key|secret|password|passwd|pwd|token|access[_-]?key)\s*=\s*["']([^"']{3,})["']/i
    );
    if (m && !/^\s*(#|\/\/)/.test(line)) {
      findings.push({
        id: "hardcoded_secret",
        severity: "高危安全隐患",
        lineNo: idx + 1,
        lineText: line.trim(),
        title: `第 ${idx + 1} 行存在硬编码敏感凭证（\`${m[1]}\`）`,
        step1Question: `先看你代码的 **第 ${idx + 1} 行**：\n\`\`\`${lang}\n${line.trim()}\n\`\`\`\n如果你把这份代码提交到 GitHub 仓库或者打包发给别人，这一行会带来什么直接风险？`,
        step1Keywords: ["泄露", "看见", "偷", "公开", "暴露", "别人", "安全", "盗", "git", "仓库", "密码", "密钥"],
        step1Hint: "想象一下：把家门钥匙用胶带贴在公寓大门外侧——任何拿到代码文件的人都能直接看到什么？",
        step2Question: `说得很准！敏感密钥/密码一旦写死在源码里，上传代码库就等于公开泄露。\n\n那在真实工程里，我们**不把密钥写死在代码中**，应该从哪里读取它？\n> 💡 提示：想想操作系统或运行环境提供的配置机制（比如 Python 的 \`os.getenv(...)\`）。`,
        step2Keywords: ["环境变量", "env", "getenv", "配置文件", "config", ".env", "输入", "hash", "哈希", "加密"],
        step2Scaffold: `你可以填空试试看：\n\`\`\`${lang}\nimport os\n${m[1]} = os.____("${m[1].toUpperCase()}")\n\`\`\``,
        step3Question: `太棒了！用**环境变量（如 \`os.getenv\` / \`.env\`）**读取密钥，并把 \`.env\` 加入 \`.gitignore\`，就是标准工程做法。（如果是用户密码校验，更应该对比密码的**哈希值**而不是明文！）`,
      });
    }
  });

  // 2. SQL 字符串拼接注入隐患（严格区分参数化查询 %s/? 与真实字符串拼接/格式化）
  lines.forEach((line, idx) => {
    const hasSqlKeyword = /\b(SELECT|INSERT|UPDATE|DELETE)\b/i.test(line);
    if (!hasSqlKeyword || /^\s*(#|\/\/)/.test(line)) return;
    const hasPlusConcat = /(\+\s*[a-zA-Z_]\w*|[a-zA-Z_]\w*\s*\+)/.test(line);
    const hasFString = /f["'][^"']*\{[^}]+\}/.test(line);
    const hasDotFormat = /\.format\s*\(/.test(line);
    // Python 字符串 % 格式化（如 "SELECT ... %s" % user），区别于 DB-API 参数化 execute("...%s", (user,))
    const hasPercentInterp = /["'][^"']*%[sd][^"']*["']\s*%/.test(line);
    const isSqlConcat = hasPlusConcat || hasFString || hasDotFormat || hasPercentInterp;
    if (isSqlConcat) {
      findings.push({
        id: "sql_injection",
        widget: "sql_injection",
        severity: "高危安全隐患",
        lineNo: idx + 1,
        lineText: line.trim(),
        title: `第 ${idx + 1} 行存在 SQL 字符串直接拼接风险`,
        step1Question: `我们再看 **第 ${idx + 1} 行** 的数据库查询语句：\n\`\`\`${lang}\n${line.trim()}\n\`\`\`\n如果恶意用户在输入框里不填正常用户名，而是故意输入 \`admin' OR '1'='1\`，拼接出来的 SQL 条件会变成永远为真还是为假？这叫什么漏洞？`,
        step1Keywords: ["真", "true", "注入", "sql", "绕过", "永远", "登录", "全部", "漏洞"],
        step1Hint: "把 `admin' OR '1'='1` 代入引号里面看看：`'1'='1'` 恒成立，用 `OR` 连起来后整个 `WHERE` 条件会怎样？",
        step2Question: `没错，这就是经典的 **SQL 注入（SQL Injection）**！只要把用户输入当成代码拼进 SQL 字符串，攻击者就能篡改查询逻辑。\n\n那怎么让数据库把用户输入严格当成「纯数据」而不是「SQL 指令」？你知道应该用什么查询方式替代字符串拼接吗？`,
        step2Keywords: ["参数化", "占位符", "预编译", "prepare", "?", "%s", "绑定", "execute(", "元组", "参数"],
        step2Scaffold: `观察下面这种写法，空白处应该传什么？\n\`\`\`python\n# 用 ? 作为占位符，把变量作为第二个参数单独传给 execute：\ncursor.execute("SELECT * FROM users WHERE username = ? AND password = ?", (____, ____))\n\`\`\``,
        step3Question: `完全正确！使用**参数化查询（预编译占位符 \`?\`）**把 SQL 结构与数据彻底隔离，SQL 注入就被从根源上堵死了。`,
      });
    }
  });

  // 3. 除零风险 (必须检查前置空值/零值判断分支内是否真正提前终止：return/raise/break/continue/exit)
  lines.forEach((line, idx) => {
    const divMatch = line.match(/\/\s*(len\(\s*(\w+)\s*\)|(\w+)\.length\b|\b(count|total_count|n|num|size)\b)/);
    if (divMatch && !/^\s*(#|\/\/)/.test(line)) {
      const targetVar = divMatch[2] || divMatch[3] || divMatch[4] || "列表";
      const guardRe = new RegExp(
        `^(\\s*)if\\s+\\(?\\s*(not\\s+${targetVar}\\b|len\\(\\s*${targetVar}\\s*\\)\\s*[=!<>]=\\s*0|${targetVar}\\.length\\s*[=!<>]=\\s*0|${targetVar}\\s*==\\s*0)`
      );
      let hasTerminatingGuard = false;
      for (let g = 0; g < idx; g++) {
        const gm = lines[g].match(guardRe);
        if (!gm) continue;
        const guardIndent = gm[1].length;
        // 检查同一行内联 return/raise，或缩进块内是否存在提前终止语句
        if (/\b(return|raise|break|continue|exit)\b/.test(lines[g])) {
          hasTerminatingGuard = true;
          break;
        }
        for (let b = g + 1; b < idx; b++) {
          const bl = lines[b];
          if (!bl.trim() || /^\s*(#|\/\/)/.test(bl)) continue;
          const bIndent = (bl.match(/^\s*/) || [""])[0].length;
          if (bIndent <= guardIndent) break;
          if (/\b(return|raise|break|continue|exit)\b/.test(bl)) {
            hasTerminatingGuard = true;
            break;
          }
        }
        if (hasTerminatingGuard) break;
      }
      if (!hasTerminatingGuard) {
        findings.push({
          id: "zero_division",
          widget: "zero_division",
          severity: "运行时崩溃 Bug",
          lineNo: idx + 1,
          lineText: line.trim(),
          targetVar,
          title: `第 ${idx + 1} 行存在除零崩溃风险（\`${divMatch[1]}\` 可能为 0）`,
          step1Question: `我已经扫完你的代码啦，先不直接帮你改！请盯住 **第 ${idx + 1} 行**：\n\`\`\`${lang}\n${line.trim()}\n\`\`\`\n做个极端测试：如果调用这个函数时，传进来的 \`${targetVar}\` 是个**空列表 \`[]\`（或者数量为 0）**，运行到这一行会发生什么？`,
          step1Keywords: ["0", "零", "报错", "崩溃", "异常", "ZeroDivision", "除", "error", "Infinity", "NaN"],
          step1Hint: "当列表是空的 `[]` 时，`len(...)` 的结果是多少？在数学和编程里，一个数除以 `0` 会怎样？",
          step2Question: `一针见血！当 \`${targetVar}\` 为空时，分母变成 \`0\`，Python 会直接抛出 \`ZeroDivisionError\` 崩溃。\n\n那在执行除法之前，我们应该在函数开头加一句什么**防御性判断**？试着写出这句 \`if\` 判断的思路或代码！`,
          step2Keywords: ["if", "not", "len", "== 0", "为空", "return", "判断", "length"],
          step2Scaffold: `试着把下面这句保护逻辑的空白处补全：\n\`\`\`${lang}\nif ____:\n    return 0  # 或者给出友好提示\n\`\`\``,
          step3Question: `写得太稳了！在除法前先判断 \`if not ${targetVar}:\`（或 \`if len(${targetVar}) == 0:\`）提前返回默认值，这就是专业程序员常说的**边界防御（Guard Clause）**。`,
        });
      }
    }
  });

  // 4. 循环内错误重置累加器 (e.g., total = 0 inside for/while loop)
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^\s*(for|while)\b.*[:{]?\s*$/.test(lines[i])) {
      const loopIndent = (lines[i].match(/^\s*/) || [""])[0].length;
      for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
        const innerIndent = (lines[j].match(/^\s*/) || [""])[0].length;
        if (lines[j].trim() && innerIndent <= loopIndent) break;
        const resetMatch = lines[j].match(/^\s*(sum|total|count|res|result|acc)\s*=\s*0\s*$/);
        if (resetMatch) {
          findings.push({
            id: "accumulator_reset_in_loop",
            severity: "逻辑 Bug",
            lineNo: j + 1,
            lineText: lines[j].trim(),
            title: `第 ${j + 1} 行把累加变量 \`${resetMatch[1]}\` 放在了循环内部清零`,
            step1Question: `注意看 **第 ${i + 1}～${j + 1} 行** 的结构：\n\`\`\`${lang}\n${lines[i]}\n${lines[j]}\n\`\`\`\n如果你用笔在纸上模拟第 1 轮循环、第 2 轮循环……每次循环刚开始都执行一次 \`${lines[j].trim()}\`，以前攒下来的结果会怎样？`,
            step1Keywords: ["清零", "归零", "没了", "覆盖", "重置", "只剩最后一个", "白加", "0", "丢失"],
            step1Hint: "就像往存钱罐里存钱，如果每投一枚硬币之前都先把存钱罐倒空，最后罐子里还剩多少？",
            step2Question: `完全正确！放在循环体里面会导致每一轮都把上一轮的累加成果清零。\n\n那 \`${lines[j].trim()}\` 这句初始化应该挪到哪个位置才对？`,
            step2Keywords: ["外面", "前面", "上方", "之前", "循环外", "for前", "while前"],
            step2Scaffold: `把顺序调整一下，空白处应该放哪一句？\n\`\`\`${lang}\n____  # 循环开始前先准备空存钱罐\n${lines[i].trim()}\n    # 循环内只负责累加\n\`\`\``,
            step3Question: `非常漂亮！**「循环前初始化，循环内做累加，循环后拿结果」**——记住这句口诀，以后写统计求和类题目再也不会踩坑了！`,
          });
        }
      }
    }
  }

  // 5. 下标越界隐患 (range(len(arr) + 1) or i <= len / arr.length or arr[i+1] in full loop)
  lines.forEach((line, idx) => {
    const offByOneRange = line.match(/range\(\s*(?:0\s*,\s*)?len\(\s*(\w+)\s*\)\s*\+\s*1\s*\)/);
    const offByOneC = line.match(/;\s*\w+\s*<=\s*(\w+)\.(length|size)\b/);
    const nextIdxInLoop =
      /\[\s*\w+\s*\+\s*1\s*\]/.test(line) &&
      lines.slice(Math.max(0, idx - 3), idx).some((l) => /range\(\s*len\(/.test(l) && !/-\s*1/.test(l));

    if (offByOneRange || offByOneC || nextIdxInLoop) {
      const arrName = (offByOneRange && offByOneRange[1]) || (offByOneC && offByOneC[1]) || "列表";
      findings.push({
        id: "off_by_one",
        severity: "下标越界 Bug",
        lineNo: idx + 1,
        lineText: line.trim(),
        title: `第 ${idx + 1} 行存在数组/列表下标越界隐患（Off-by-One）`,
        step1Question: `来看看 **第 ${idx + 1} 行** 附近的下标访问：\n\`\`\`${lang}\n${line.trim()}\n\`\`\`\n假设 \`${arrName}\` 里有 **3 个元素**（比如 \`[10, 20, 30]\`），它的合法下标分别是哪几个数字？最大合法下标是多少？`,
        step1Keywords: ["0", "1", "2", "len-1", "长度减1", "长度-1", "没有3", "越界"],
        step1Hint: "编程里下标从 `0` 开始数：第 1 个是 `[0]`，第 2 个是 `[1]`，第 3 个是 `[2]`——那 `[3]` 存在吗？",
        step2Question: `答对了！长度为 \`n\` 的列表，合法下标只到 **\`n - 1\`**。\n\n再回头看你的循环范围（或者 \`[i + 1]\` 访问），当循环走到最后一轮时，它会试图访问下标 \`n\`，触发 \`IndexError\` 越界！你觉得循环的终点应该怎么调整？`,
        step2Keywords: ["- 1", "-1", "< len", "减1", "减一", "range(len"],
        step2Scaffold: nextIdxInLoop
          ? `因为循环体里访问了 \`[i + 1]\`，所以 \`i\` 最多只能走到倒数第二个位置：\n\`\`\`python\nfor i in range(len(${arrName}) - ____):\n\`\`\``
          : `确保下标严格小于长度：\n\`\`\`${lang}\n# Python: range(len(${arrName}))  |  JS/C: i < ${arrName}.length\n\`\`\``,
        step3Question: `精准修复！差一错误（Off-by-One Error）是编程最经典的坑之一，养成**「拿 3 个元素的小数组手算最后一轮下标」**的习惯就能百发百中。`,
      });
    }
  });

  // 6. 递归缺少终止条件 (Base Case)
  const pyFuncMatch = code.match(/def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*:/);
  if (pyFuncMatch) {
    const fnName = pyFuncMatch[1];
    const bodyLines = lines.slice(1).filter((l) => l.trim() && !/^\s*#/.test(l));
    const callsSelf = bodyLines.some((l) => new RegExp(`\\b${fnName}\\s*\\(`).test(l));
    const hasIfGuard = bodyLines.some((l) => /\bif\b/.test(l));
    if (callsSelf && !hasIfGuard) {
      findings.push({
        id: "recursion_no_base",
        severity: "无限递归崩溃",
        lineNo: 1,
        lineText: lines[0].trim(),
        title: `递归函数 \`${fnName}\` 缺少终止条件（Base Case）`,
        step1Question: `我看到你写了一个**递归函数 \`${fnName}\`**（函数自己调用自己）。\n先别运行！想象一下如果传入 \`${pyFuncMatch[2].trim() || "n"} = 2\`，它调用自己，下一次又调用自己……什么时候才会停下来？`,
        step1Keywords: ["停不下来", "不会停", "死循环", "无限", "栈溢出", "RecursionError", "没有终止", "一直"],
        step1Hint: "看看函数里面有没有 `if ...: return ...` 这样的刹车条件？如果没有刹车，递归会一直往下钻到哪里？",
        step2Question: `没错！没有「刹车条件」的递归就像两面镜子对照，会无限调用直到触发 \`RecursionError\`（栈溢出）。\n\n要给 \`${fnName}\` 装上刹车（**递归基 / Base Case**），当参数小到什么程度时，不需要再递归就能直接写出答案？`,
        step2Keywords: ["0", "1", "<=", "==", "if", "return", "终止", "边界"],
        step2Scaffold: `在函数第一行加上刹车条件：\n\`\`\`python\ndef ${fnName}(${pyFuncMatch[2]}):\n    if ____:  # 最小规模时直接刹车返回\n        return ____\n\`\`\``,
        step3Question: `漂亮！写递归永远记住两步法：**① 先写最小规模的终止条件（刹车）；② 再写往终止条件靠近的递推式**。`,
      });
    }
  }

  // 7. eval() 危险执行或 int(input()) 未校验
  lines.forEach((line, idx) => {
    if (/\beval\s*\(/.test(line) && !/^\s*#/.test(line)) {
      findings.push({
        id: "dangerous_eval",
        severity: "高危安全隐患",
        lineNo: idx + 1,
        lineText: line.trim(),
        title: `第 ${idx + 1} 行使用了高危函数 \`eval()\``,
        step1Question: `请看 **第 ${idx + 1} 行**：\n\`\`\`${lang}\n${line.trim()}\n\`\`\`\n很多初学者喜欢用 \`eval(input())\` 来把输入转成数字。但如果用户输入的不是数字，而是一句系统删除命令 \`__import__('os').system('...')\`，\`eval\` 会干什么？`,
        step1Keywords: ["执行", "运行", "命令", "危险", "漏洞", "删", "代码", "任意"],
        step1Hint: "`eval` 的作用是把任何字符串当成真正的 Python 代码直接执行！不管是数字还是危险代码它都照单全收。",
        step2Question: `太清醒了！\`eval()\` 会无条件执行任意代码，在作业和生产环境里都是大忌。\n\n如果你只是想把用户输入的字符串转成整数或浮点数（或者安全解析字面量），应该用什么安全的内置函数替代 \`eval\`？`,
        step2Keywords: ["int", "float", "literal_eval", "isdigit", "try", "except"],
        step2Scaffold: `按实际需要的类型转换，并加上异常处理更稳妥：\n\`\`\`python\ntry:\n    num = ____(input("请输入数字："))\nexcept ValueError:\n    print("输入格式不正确")\n\`\`\``,
        step3Question: `满分答案！用明确的 \`int()\` / \`float()\` 配合 \`try...except ValueError\`（或 \`ast.literal_eval\`），既安全又不会因为用户手滑输错字母而崩溃。`,
      });
    }
  });

  // 8. 函数计算了结果却忘记写 return
  if (pyFuncMatch && findings.length === 0) {
    const fnName = pyFuncMatch[1];
    const hasReturnOrPrint = lines.slice(1).some((l) => /\b(return|print|yield)\b/.test(l));
    const assignMatch = lines
      .slice(1)
      .reverse()
      .map((l) => l.match(/^\s+([a-zA-Z_]\w*)\s*[+\-*\/]?=/))
      .find(Boolean);
    if (!hasReturnOrPrint && assignMatch) {
      const resVar = assignMatch[1];
      findings.push({
        id: "missing_return",
        severity: "常见逻辑遗漏",
        lineNo: lines.length,
        lineText: lines[lines.length - 1].trim(),
        title: `函数 \`${fnName}\` 算出了 \`${resVar}\`，但末尾没有 \`return\``,
        step1Question: `看你的函数 \`${fnName}\`：里面的计算逻辑都在认真更新 \`${resVar}\`，但如果我在外面调用 \`ans = ${fnName}(...)\` 然后 \`print(ans)\`，屏幕会打印出什么？`,
        step1Keywords: ["None", "空", "没有返回", "没return", "null", "undefined"],
        step1Hint: "在 Python 里，如果一个函数结束时没有写 `return` 语句，它默认返回什么特殊值？",
        step2Question: `完全正确！没有 \`return\` 的 Python 函数默认返回 \`None\`，辛辛苦苦算出来的 \`${resVar}\` 留在函数局部变量里丢掉了。\n\n那在函数最后应该补上哪一句（注意缩进要在哪个层级）？`,
        step2Keywords: ["return", resVar, "外层", "函数末尾", "对齐", "缩进"],
        step2Scaffold: `注意缩进要和循环对齐（不能缩进到循环里面提前退出哦）：\n\`\`\`python\n    return ____\n\`\`\``,
        step3Question: `搞定！加上 \`return ${resVar}\` 且缩进放在循环外层，函数就能把完整计算结果交出去了。`,
      });
    }
  }

  // 如果发现了具体 Bug / 安全隐患，取最重要的一项（并提示其余项）开启 3 步诊断引导
  if (findings.length > 0) {
    const primary = findings[0];
    const extraNote =
      findings.length > 1
        ? `\n\n*(注：我一共在你的代码里扫出了 **${findings.length} 处**值得注意的地方，我们先集中攻克最关键的第 1 处：**${primary.severity}**)*`
        : "";
    return {
      type: "bug_guided",
      lang,
      code,
      findings,
      primary,
      extraNote,
    };
  }

  // 9. 如果代码本身没有明显语法/安全 Bug —— 进入「苏格拉底答辩考官模式（防抄懂代码闯关）」！
  const fnMatch =
    code.match(/def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)/) ||
    code.match(/function\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)/) ||
    code.match(/(?:int|void|double|String)\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)/);

  const fnName = fnMatch ? fnMatch[1] : "这段程序";
  const fnParams = fnMatch && fnMatch[2].trim() ? fnMatch[2].trim() : "输入数据";
  const loopLineIdx = lines.findIndex((l) => /\b(for|while)\b/.test(l));
  const ifLineIdx = lines.findIndex((l) => /\bif\b/.test(l));
  const returnLineIdx = lines.findIndex((l) => /\breturn\b/.test(l));
  const isRecursive = fnMatch && lines.slice(1).some((l) => new RegExp(`\\b${fnName}\\s*\\(`).test(l));

  const keyLineIdx =
    isRecursive
      ? lines.findIndex((l, idx) => idx > 0 && new RegExp(`\\b${fnName}\\s*\\(`).test(l))
      : loopLineIdx >= 0
      ? loopLineIdx
      : ifLineIdx >= 0
      ? ifLineIdx
      : Math.min(1, lines.length - 1);
  const keyLineText = (lines[keyLineIdx] || lines[0]).trim();

  return {
    type: "comprehension_viva",
    lang,
    code,
    fnName,
    fnParams,
    isRecursive,
    keyLineNo: keyLineIdx + 1,
    keyLineText,
    returnLineNo: returnLineIdx >= 0 ? returnLineIdx + 1 : lines.length,
    returnLineText: (lines[returnLineIdx >= 0 ? returnLineIdx : lines.length - 1] || "").trim(),
  };
}
