import { useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

function sanitizeHref(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-[#24324D] bg-[#0B101B]">
      <div className="flex items-center justify-between border-b border-[#1E2A42] px-4 py-2 text-xs text-[#8F9BB3]">
        <span className="font-mono lowercase">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[#9DB4DC] transition-colors hover:bg-[#162036] hover:text-[#EDF1FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A18AFF]"
          aria-label="Copy code block"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#77A9FF]" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="kanth-scroll overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[#DCE7FA]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * Parses safe inline Markdown (links, bold, italic, inline code) into React nodes.
 * Zero dangerouslySetInnerHTML usage.
 */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /(`[^`\n]+`)|(\[[^\]]+\]\([^)\s]+\))|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(\*[^*\n]+\*)|(_[^_\n]+_)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(text);
  let tokenIdx = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded-md bg-[#0C1322] px-1.5 py-0.5 font-mono text-[0.875em] text-[#A9C6FF] border border-[#253554]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const splitIdx = token.indexOf('](');
      const label = token.slice(1, splitIdx);
      const rawUrl = token.slice(splitIdx + 2, -1);
      const safeUrl = sanitizeHref(rawUrl);
      if (safeUrl) {
        nodes.push(
          <a
            key={key}
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#A18AFF] underline decoration-[#A18AFF]/45 underline-offset-4 transition-colors hover:text-[#BEB0FF] hover:decoration-[#BEB0FF]"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(label);
      }
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#99C0FF]">
          {renderInline(token.slice(2, -2), `${key}-b`)}
        </strong>
      );
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      nodes.push(
        <em key={key} className="italic text-[#88B5FF]">
          {renderInline(token.slice(1, -1), `${key}-i`)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
    match = pattern.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(line);
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

/**
 * Pure React Markdown renderer for Kanth answers (#77A9FF).
 * Supports headings, paragraphs, code blocks, lists, blockquotes, tables, and rules.
 */
export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(/^\s*```(\S*)\s*$/);
    if (fenceMatch) {
      const language = fenceMatch[1] || '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing fence if present
      blocks.push(
        <CodeBlock
          key={`code-${blocks.length}`}
          language={language}
          code={codeLines.join('\n')}
        />
      );
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(line)) {
      blocks.push(
        <hr
          key={`hr-${blocks.length}`}
          className="my-5 border-t border-[#24324D]"
        />
      );
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      const key = `h-${blocks.length}`;
      const contentNodes = renderInline(text, key);
      if (level === 1) {
        blocks.push(
          <h2
            key={key}
            className="mt-5 mb-2.5 font-display text-xl font-semibold tracking-tight text-[#A6C8FF] first:mt-0"
          >
            {contentNodes}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h3
            key={key}
            className="mt-5 mb-2 font-display text-lg font-semibold tracking-tight text-[#A0C4FF] first:mt-0"
          >
            {contentNodes}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={key}
            className="mt-4 mb-1.5 text-[15px] font-semibold text-[#9BC0FF] first:mt-0"
          >
            {contentNodes}
          </h4>
        );
      }
      i += 1;
      continue;
    }

    // Markdown table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      const key = `tbl-${blocks.length}`;
      blocks.push(
        <div
          key={key}
          className="kanth-scroll my-4 overflow-x-auto rounded-xl border border-[#24324D] bg-[#0F1729]"
        >
          <table className="w-full border-collapse text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-[#24324D] bg-[#131D33]">
                {headers.map((header, idx) => (
                  <th
                    key={`${key}-th-${idx}`}
                    className="px-3.5 py-2.5 font-semibold text-[#A3C6FF] whitespace-nowrap"
                  >
                    {renderInline(header, `${key}-th-${idx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIdx) => (
                <tr
                  key={`${key}-tr-${rowIdx}`}
                  className="border-b border-[#1D2940] last:border-b-0"
                >
                  {headers.map((_, colIdx) => (
                    <td
                      key={`${key}-td-${rowIdx}-${colIdx}`}
                      className="px-3.5 py-2.5 text-[#77A9FF] tabular-nums align-top"
                    >
                      {renderInline(row[colIdx] ?? '', `${key}-td-${rowIdx}-${colIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote (subtle full hairline frame, no thick left bar)
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      const key = `bq-${blocks.length}`;
      blocks.push(
        <blockquote
          key={key}
          className="my-3.5 rounded-xl border border-[#77A9FF]/20 bg-[#10182B]/70 px-4 py-3 text-[14.5px] leading-relaxed text-[#8EB7FF]"
        >
          {quoteLines.map((qLine, qIdx) => (
            <p key={`${key}-p-${qIdx}`} className={qIdx > 0 ? 'mt-2' : ''}>
              {renderInline(qLine, `${key}-${qIdx}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ''));
        i += 1;
      }
      const key = `ul-${blocks.length}`;
      blocks.push(
        <ul
          key={key}
          className="my-3 list-disc space-y-1.5 pl-5 text-[15px] leading-[1.68] text-[#77A9FF] marker:text-[#5E8CE0]"
        >
          {items.map((item, itemIdx) => (
            <li key={`${key}-${itemIdx}`}>
              {renderInline(item, `${key}-${itemIdx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i += 1;
      }
      const key = `ol-${blocks.length}`;
      blocks.push(
        <ol
          key={key}
          className="my-3 list-decimal space-y-1.5 pl-5 text-[15px] leading-[1.68] text-[#77A9FF] marker:text-[#6694E8] marker:font-medium tabular-nums"
        >
          {items.map((item, itemIdx) => (
            <li key={`${key}-${itemIdx}`}>
              {renderInline(item, `${key}-${itemIdx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (collect consecutive non-special lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*```/.test(lines[i]) &&
      !/^\s*#{1,4}\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(lines[i]) &&
      !(
        lines[i].includes('|') &&
        i + 1 < lines.length &&
        isTableSeparator(lines[i + 1])
      )
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }

    const key = `p-${blocks.length}`;
    blocks.push(
      <p
        key={key}
        className="my-3 text-[15px] leading-[1.7] text-[#77A9FF] first:mt-0 last:mb-0"
      >
        {paraLines.map((pLine, pIdx) => (
          <span key={`${key}-line-${pIdx}`}>
            {pIdx > 0 && <br />}
            {renderInline(pLine, `${key}-${pIdx}`)}
          </span>
        ))}
      </p>
    );
  }

  return <div className="min-w-0 break-words">{blocks}</div>;
}
