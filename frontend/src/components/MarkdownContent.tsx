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
        compact ? "text-small text-ink-2" : "text-body text-ink"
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
            <h1 className="mb-2 mt-3 text-read first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mb-2 mt-3 text-body first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mb-1 mt-2 text-body first:mt-0">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="mb-2 last:mb-0">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="mb-2 list-disc space-y-1 pl-5 text-ink-2 last:mb-0">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-2 list-decimal space-y-1 pl-5 text-ink-2 last:mb-0">{children}</ol>
          ),
          li: ({ children }) => <li>{children}</li>,
          strong: ({ children }) => (
            <strong className="font-medium text-ink">
              {children}
            </strong>
          ),
          em: ({ children }) => (
            <em className="italic">{children}</em>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-line-2 py-1 pl-3 text-ink-2">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-3 border-line" />,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-2 hover:no-underline"
            >
              {children}
            </a>
          ),
          pre: ({ children }) => (
            <pre className="scroll my-2 overflow-x-auto rounded-md border border-line bg-surface-page p-3 font-mono text-meta last:mb-0">
              {children}
            </pre>
          ),
          code: ({ className, children }) => {
            const rawText = String(children ?? "");
            const isBlock = Boolean(className) || rawText.includes("\n");
            if (isBlock) {
              return <code className="font-mono text-meta">{children}</code>;
            }
            return (
              <code className="rounded-xs bg-surface-raised px-1 font-mono text-meta text-ink">
                {children}
              </code>
            );
          },
          table: ({ children }) => (
            <div className="scroll my-2 overflow-x-auto rounded-md border border-line last:mb-0">
              <table className="w-full border-collapse text-left text-meta">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-surface-raised">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="border-b border-line-2 px-3 py-1 font-medium">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-line px-3 py-1 text-ink-2">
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
