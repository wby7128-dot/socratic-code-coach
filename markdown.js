/**
 * 零依赖轻量 Markdown 与代码语法高亮渲染器
 * 支持：代码块（带语言栏 + 复制按钮 + ____ 填空高亮）、提示引用块、标题、有序/无序列表、行内代码、加粗、分隔线。
 */

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function highlightCode(rawCode) {
  let html = escapeHtml(rawCode);
  // 占位保护：先处理注释和字符串，再处理关键词和 ____ 填空符
  const tokens = [];
  const stash = (cls, text) => {
    const id = `\u0000TOK${tokens.length}\u0000`;
    tokens.push(`<span class="${cls}">${text}</span>`);
    return id;
  };

  // Comments (# ... or // ...)
  html = html.replace(/(#[^\n]*|\/\/[^\n]*)/g, (m) => stash("tok-cmt", m));
  // Strings
  html = html.replace(/(&quot;[^&]*?&quot;|'[^'\n]*?')/g, (m) => stash("tok-str", m));
  // Fill-in-the-blank ____
  html = html.replace(/____/g, () => stash("tok-blank", "____"));
  // Keywords
  html = html.replace(
    /\b(def|return|if|elif|else|for|while|in|not|and|or|import|from|try|except|break|continue|True|False|None|function|const|let|var|int|void|SELECT|FROM|WHERE|AND|OR)\b/g,
    (m) => stash("tok-kw", m)
  );
  // Numbers
  html = html.replace(/\b(\d+(?:\.\d+)?)\b/g, (m) => stash("tok-num", m));

  return html.replace(/\u0000TOK(\d+)\u0000/g, (_, idx) => tokens[Number(idx)]);
}

const LATEX_SYMBOLS = {
  nabla: "∇", partial: "∂", cdot: "·", times: "×", div: "÷", pm: "±", mp: "∓",
  le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈", equiv: "≡",
  infty: "∞", to: "→", rightarrow: "→", leftarrow: "←", Rightarrow: "⇒", Leftarrow: "⇐",
  leftrightarrow: "↔", Leftrightarrow: "⇔", mapsto: "↦",
  sum: "∑", prod: "∏", int: "∫", iint: "∬", iiint: "∭", oint: "∮",
  in: "∈", notin: "∉", subset: "⊂", subseteq: "⊆", supset: "⊃", cup: "∪", cap: "∩",
  emptyset: "∅", forall: "∀", exists: "∃", neg: "¬", land: "∧", lor: "∨",
  cdots: "⋯", ldots: "…", dots: "…", ddots: "⋱", vdots: "⋮",
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε",
  zeta: "ζ", eta: "η", theta: "θ", vartheta: "ϑ", iota: "ι", kappa: "κ",
  lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ", sigma: "σ",
  tau: "τ", upsilon: "υ", phi: "φ", varphi: "φ", chi: "χ", psi: "ψ", omega: "ω",
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π",
  Sigma: "Σ", Phi: "Φ", Psi: "Ψ", Omega: "Ω",
  langle: "⟨", rangle: "⟩", lfloor: "⌊", rfloor: "⌋", lceil: "⌈", rceil: "⌉",
  circ: "∘", star: "★", angle: "∠", perp: "⊥", parallel: "∥", propto: "∝",
};

function readBalancedGroup(src, startIdx) {
  if (src[startIdx] !== "{") return null;
  let depth = 0;
  for (let i = startIdx; i < src.length; i++) {
    if (src[i] === "{" && src[i - 1] !== "\\") depth += 1;
    else if (src[i] === "}" && src[i - 1] !== "\\") {
      depth -= 1;
      if (depth === 0) {
        return { content: src.slice(startIdx + 1, i), nextIdx: i + 1 };
      }
    }
  }
  return null;
}

function renderLatexExpr(raw) {
  let s = raw.trim();
  // 去掉尺寸修饰符和排版空白命令
  s = s.replace(/\\(?:left|right|big|Big|bigg|Bigg)\b/g, "");
  s = s.replace(/\\(?:,|;|:|!|quad|qquad)\b/g, " ");
  s = s.replace(/\\,/g, " ").replace(/\\;/g, " ").replace(/\\:/g, " ").replace(/\\!/g, "");

  let out = "";
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === "\\") {
      const cmdMatch = s.slice(i + 1).match(/^([a-zA-Z]+|.)/);
      if (!cmdMatch) {
        i += 1;
        continue;
      }
      const cmd = cmdMatch[1];
      let next = i + 1 + cmd.length;
      while (next < s.length && s[next] === " ") next += 1;

      if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac") {
        const g1 = readBalancedGroup(s, next);
        if (g1) {
          let n2 = g1.nextIdx;
          while (n2 < s.length && s[n2] === " ") n2 += 1;
          const g2 = readBalancedGroup(s, n2);
          if (g2) {
            out += `<span class="m-frac"><span class="m-num">${renderLatexExpr(g1.content)}</span><span class="m-den">${renderLatexExpr(g2.content)}</span></span>`;
            i = g2.nextIdx;
            continue;
          }
        }
      }
      if (cmd === "sqrt") {
        const g1 = readBalancedGroup(s, next);
        if (g1) {
          out += `<span class="m-sqrt">√<span class="m-rad">${renderLatexExpr(g1.content)}</span></span>`;
          i = g1.nextIdx;
          continue;
        }
      }
      if (cmd === "mathbf" || cmd === "boldsymbol" || cmd === "bm") {
        const g1 = readBalancedGroup(s, next);
        if (g1) {
          out += `<strong class="m-bf">${renderLatexExpr(g1.content)}</strong>`;
          i = g1.nextIdx;
          continue;
        }
      }
      if (cmd === "vec") {
        const g1 = readBalancedGroup(s, next);
        if (g1) {
          out += `<span class="m-vec">${renderLatexExpr(g1.content)}</span>`;
          i = g1.nextIdx;
          continue;
        }
      }
      if (cmd === "text" || cmd === "mathrm" || cmd === "operatorname") {
        const g1 = readBalancedGroup(s, next);
        if (g1) {
          out += `<span class="m-rm">${escapeHtml(g1.content)}</span>`;
          i = g1.nextIdx;
          continue;
        }
      }
      if (LATEX_SYMBOLS[cmd]) {
        out += LATEX_SYMBOLS[cmd];
        i = i + 1 + cmd.length;
        continue;
      }
      if (cmd === "{" || cmd === "}" || cmd === "%") {
        out += escapeHtml(cmd);
        i = i + 1 + cmd.length;
        continue;
      }
      if (cmd === "\\") {
        out += "<br>";
        i = i + 2;
        continue;
      }
      i = i + 1 + cmd.length;
      continue;
    }

    if (ch === "_" || ch === "^") {
      const tag = ch === "_" ? "sub" : "sup";
      let next = i + 1;
      if (s[next] === "{") {
        const g = readBalancedGroup(s, next);
        if (g) {
          out += `<${tag}>${renderLatexExpr(g.content)}</${tag}>`;
          i = g.nextIdx;
          continue;
        }
      } else if (next < s.length) {
        out += `<${tag}>${escapeHtml(s[next])}</${tag}>`;
        i = next + 1;
        continue;
      }
    }

    if (ch === "{" || ch === "}") {
      i += 1;
      continue;
    }

    out += escapeHtml(ch);
    i += 1;
  }
  return out;
}

function renderInline(text) {
  // 先保护行内代码与数学公式，避免被加粗/斜体正则误切
  const slots = [];
  const stash = (html) => {
    const token = `\u0000INL${slots.length}\u0000`;
    slots.push(html);
    return token;
  };

  let raw = text;
  // Inline code `...`
  raw = raw.replace(/`([^`]+)`/g, (_, code) => {
    if (code.trim() === "____") {
      return stash(`<code class="inline-blank">____</code>`);
    }
    return stash(`<code>${escapeHtml(code)}</code>`);
  });
  // Inline LaTeX $...$ 或 \(...\)
  raw = raw.replace(/\$([^$\n]+?)\$/g, (_, expr) => {
    if (/^\s*\d+(\.\d+)?\s*$/.test(expr)) return `$${expr}$`; // 保护纯金额如 $100
    return stash(`<span class="math-inline">${renderLatexExpr(expr)}</span>`);
  });
  raw = raw.replace(/\\\((.+?)\\\)/g, (_, expr) =>
    stash(`<span class="math-inline">${renderLatexExpr(expr)}</span>`)
  );

  let s = escapeHtml(raw);
  // Bold
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // Italic
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return s.replace(/\u0000INL(\d+)\u0000/g, (_, idx) => slots[Number(idx)]);
}

export function renderMarkdown(md) {
  if (!md) return "";
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const startIdx = i;
    const line = lines[i];

    // Fenced code block ```lang (支持 c++ / c# / objective-c 等任意非空白标签)
    const fence = line.match(/^```([^\s`]*)\s*$/);
    if (fence) {
      const lang = fence[1] || "code";
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // consume closing ```
      const rawCode = codeLines.join("\n");
      const highlighted = highlightCode(rawCode);
      const encoded = encodeURIComponent(rawCode);
      out.push(
        `<div class="code-block">` +
          `<div class="code-head"><span>${escapeHtml(lang)}</span>` +
          `<button type="button" class="copy-code-btn" data-code="${encoded}">复制代码</button></div>` +
          `<pre><code>${highlighted}</code></pre>` +
        `</div>`
      );
      continue;
    }

    // Markdown Table (| col1 | col2 | + | --- | --- |)
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const splitRow = (row) =>
        row
          .trim()
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((c) => renderInline(c.trim()));
      const headers = splitRow(line);
      i += 2; // skip header and separator row
      const bodyRows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        bodyRows.push(splitRow(lines[i]));
        i += 1;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
        .join("")}</tbody>`;
      out.push(`<div class="md-table-wrap"><table class="md-table">${thead}${tbody}</table></div>`);
      continue;
    }

    // Display Math block $$ ... $$ 或 \[ ... \]
    const trimmedLine = line.trim();
    if (trimmedLine.startsWith("$$") || trimmedLine.startsWith("\\[")) {
      const isBracket = trimmedLine.startsWith("\\[");
      const openTok = isBracket ? "\\[" : "$$";
      const closeTok = isBracket ? "\\]" : "$$";
      const rest = trimmedLine.slice(openTok.length);
      if (rest.includes(closeTok)) {
        const inner = rest.slice(0, rest.indexOf(closeTok));
        out.push(`<div class="math-block">${renderLatexExpr(inner)}</div>`);
        i += 1;
        continue;
      }
      const mathLines = [];
      if (rest.trim()) mathLines.push(rest);
      i += 1;
      while (i < lines.length) {
        const cur = lines[i];
        const endPos = cur.indexOf(closeTok);
        if (endPos !== -1) {
          if (cur.slice(0, endPos).trim()) mathLines.push(cur.slice(0, endPos));
          i += 1;
          break;
        }
        mathLines.push(cur);
        i += 1;
      }
      out.push(`<div class="math-block">${renderLatexExpr(mathLines.join("\n"))}</div>`);
      continue;
    }

    // Horizontal rule
    if (/^---\s*$/.test(line.trim())) {
      out.push("<hr>");
      i += 1;
      continue;
    }

    // Blockquote (提示框)
    if (/^>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(renderInline(lines[i].replace(/^>\s?/, "")));
        i += 1;
      }
      out.push(`<blockquote class="hint-quote">${quoteLines.join("<br>")}</blockquote>`);
      continue;
    }

    // Headings
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      out.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*]\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*\d+\.\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Paragraph
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^---\s*$/.test(lines[i].trim()) &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !(lines[i].includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1]))
    ) {
      paraLines.push(renderInline(lines[i]));
      i += 1;
    }
    out.push(`<p>${paraLines.join("<br>")}</p>`);

    // 兜底防死循环保险：确保每轮至少推进 1 行
    if (i === startIdx) {
      out.push(`<p>${renderInline(lines[i])}</p>`);
      i += 1;
    }
  }

  return out.join("");
}
