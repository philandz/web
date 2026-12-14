"use client";

import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

/**
 * Markdown as the app's typography. Raw HTML in a note is shown as text (react-markdown does not
 * render it), and unsafe link protocols are dropped by its URL filter.
 */
const components: Components = {
  h1: ({ children }) => <h1 className="mb-3 mt-5 text-2xl font-semibold text-foreground first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="mb-2 mt-5 text-xl font-semibold text-foreground first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mb-2 mt-4 text-base font-semibold text-foreground first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="my-2 leading-relaxed">{children}</p>,
  ul: ({ children, className }) => (
    <ul className={cn("my-2 space-y-1 pl-5", className?.includes("contains-task-list") ? "list-none pl-1" : "list-disc")}>
      {children}
    </ul>
  ),
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed [&>input]:mr-2 [&>input]:align-middle">{children}</li>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l-4 border-border pl-3 text-muted-foreground">{children}</blockquote>
  ),
  code: ({ children, className }) =>
    className ? (
      <code className={cn("font-mono text-[13px]", className)}>{children}</code>
    ) : (
      <code className="rounded bg-muted px-1 py-0.5 font-mono text-[13px]">{children}</code>
    ),
  pre: ({ children }) => <pre className="my-3 overflow-x-auto rounded-xl bg-muted p-3">{children}</pre>,
  hr: () => <hr className="my-4 border-border" />,
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto">
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border border-border bg-muted/60 px-2 py-1 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border border-border px-2 py-1">{children}</td>,
  img: ({ src, alt }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} className="my-2 max-h-96 rounded-lg" loading="lazy" />
  ),
};

export function MarkdownView({ source, className }: { source: string; className?: string }) {
  return (
    <div className={cn("break-words text-sm text-foreground", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
