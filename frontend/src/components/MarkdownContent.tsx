"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownContentProps {
  content: string;
  compact?: boolean;
}

export function MarkdownContent({ content, compact = false }: MarkdownContentProps) {
  return (
    <div
      className={`markdown-content break-words leading-[1.65] ${
        compact ? "text-[13px] text-ink-2" : "text-sm text-ink"
      }`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        // Security (F3a): LLM output may echo untrusted email text; an <img> would be
        // fetched on render with no click (data-exfiltration channel), so images never render.
        disallowedElements={["img"]}
        unwrapDisallowed
        components={{
          h1: ({ children }) => (
            <h1 className="mb-2 mt-3 text-base first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mb-1.5 mt-2.5 text-[15px] first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mb-1 mt-2 text-sm first:mt-0">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="mb-2 last:mb-0">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="mb-2 list-disc space-y-1 pl-[18px] text-ink-2 last:mb-0">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-2 list-decimal space-y-1 pl-[18px] text-ink-2 last:mb-0">{children}</ol>
          ),
          li: ({ children }) => <li className="">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-medium text-ink">
              {children}
            </strong>
          ),
          em: ({ children }) => (
            <em className="italic">{children}</em>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-teal/50 bg-teal/[0.06] py-1 pl-3 text-ink-2">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-2.5 border-line" />,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal underline underline-offset-2 hover:no-underline"
            >
              {children}
            </a>
          ),
          pre: ({ children }) => (
            <pre className="sleek-scroll my-2 overflow-x-auto rounded-xl border border-line bg-field p-3 font-mono text-xs last:mb-0">
              {children}
            </pre>
          ),
          code: ({ className, children }) => {
            const rawText = String(children ?? "");
            const isBlock = Boolean(className) || rawText.includes("\n");
            if (isBlock) {
              return <code className="font-mono text-xs">{children}</code>;
            }
            return (
              <code className="rounded border border-line bg-glass-2 px-1.5 py-0.5 font-mono text-xs text-teal">
                {children}
              </code>
            );
          },
          table: ({ children }) => (
            <div className="sleek-scroll my-2 overflow-x-auto rounded-lg border border-line last:mb-0">
              <table className="w-full border-collapse text-left text-xs">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-glass-2">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="border-b border-line-2 px-2.5 py-1.5 font-medium">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-line px-2.5 py-1.5 text-ink-2">
              {children}
            </td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
