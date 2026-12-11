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

function renderInline(text) {
  let s = escapeHtml(text);
  // Inline code
  s = s.replace(/`([^`]+)`/g, (_, code) => {
    if (code.trim() === "____") {
      return `<code class="inline-blank">____</code>`;
    }
    return `<code>${code}</code>`;
  });
  // Bold
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // Italic
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return s;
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
