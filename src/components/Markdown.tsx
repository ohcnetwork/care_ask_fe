import React from "react";

/**
 * Minimal markdown renderer for assistant chat replies.
 *
 * Supports the subset GPT routinely emits:
 *   - **bold**, *italic* / _italic_, `inline code`
 *   - # / ## / ### headings
 *   - - / * bullet lists, 1. numbered lists
 *   - blank-line separated paragraphs
 *
 * Intentionally NOT a full CommonMark implementation — keeps the bundle
 * small and avoids needing dangerouslySetInnerHTML.
 */

type Inline = string | React.ReactElement;

const INLINE_RE =
  /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`]+`|https?:\/\/[^\s)]+)/g;

function renderInline(text: string): Inline[] {
  const parts: Inline[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  INLINE_RE.lastIndex = 0;
  while ((match = INLINE_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `i-${i++}`;
    if (token.startsWith("**") || token.startsWith("__")) {
      parts.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      parts.push(
        <code
          key={key}
          className="rounded bg-gray-200 px-1 py-0.5 font-mono text-[11px] text-gray-800"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("http")) {
      parts.push(
        <a
          key={key}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="text-orange-700 underline hover:text-orange-800"
        >
          {token}
        </a>,
      );
    } else {
      // *italic* or _italic_
      parts.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

interface Block {
  type: "p" | "h1" | "h2" | "h3" | "ul" | "ol";
  lines: string[];
}

function parseBlocks(src: string): Block[] {
  const blocks: Block[] = [];
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length as 1 | 2 | 3;
      blocks.push({
        type: `h${level}` as Block["type"],
        lines: [heading[2]],
      });
      i++;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", lines: items });
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", lines: items });
      continue;
    }

    // Paragraph: collect consecutive non-empty, non-special lines.
    const paragraph: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s+|\s*[-*]\s+|\s*\d+\.\s+)/.test(lines[i])
    ) {
      paragraph.push(lines[i]);
      i++;
    }
    blocks.push({ type: "p", lines: paragraph });
  }
  return blocks;
}

export default function Markdown({ text }: { text: string }) {
  const blocks = React.useMemo(() => parseBlocks(text), [text]);
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {blocks.map((block, idx) => {
        const key = `b-${idx}`;
        switch (block.type) {
          case "h1":
            return (
              <h3 key={key} className="text-base font-semibold text-gray-900">
                {renderInline(block.lines[0])}
              </h3>
            );
          case "h2":
            return (
              <h4 key={key} className="text-sm font-semibold text-gray-900">
                {renderInline(block.lines[0])}
              </h4>
            );
          case "h3":
            return (
              <h5
                key={key}
                className="text-xs font-semibold tracking-wide text-gray-700 uppercase"
              >
                {renderInline(block.lines[0])}
              </h5>
            );
          case "ul":
            return (
              <ul key={key} className="list-disc space-y-1 pl-5">
                {block.lines.map((item, j) => (
                  <li key={j}>{renderInline(item)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={key} className="list-decimal space-y-1 pl-5">
                {block.lines.map((item, j) => (
                  <li key={j}>{renderInline(item)}</li>
                ))}
              </ol>
            );
          case "p":
          default:
            return (
              <p key={key} className="whitespace-pre-wrap">
                {renderInline(block.lines.join(" "))}
              </p>
            );
        }
      })}
    </div>
  );
}
