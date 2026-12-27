import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface MathTextProps {
  text: string;
  className?: string;
}

// Bounded in-memory cache so revisiting questions or re-rendering parents is O(1)
const MAX_CACHE_ENTRIES = 600;
const katexCache = new Map<string, string>();

function renderKatexCached(expr: string, displayMode: boolean): string {
  const key = `${displayMode ? 'D' : 'I'}:${expr}`;
  const cached = katexCache.get(key);
  if (cached !== undefined) return cached;

  const html = katex.renderToString(expr, {
    displayMode,
    throwOnError: false,
    strict: false,
    trust: false,
    maxExpand: 1000,
  });

  if (katexCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = katexCache.keys().next().value;
    if (oldestKey !== undefined) {
      katexCache.delete(oldestKey);
    }
  }
  katexCache.set(key, html);
  return html;
}

/**
 * Safely renders mixed plain text and LaTeX math ($...$ inline, $$...$$ display)
 * using KaTeX without executing raw HTML in prose.
 * Memoized + cached for zero-jank rendering during timed exams.
 */
const MathTextInner: React.FC<MathTextProps> = ({ text, className }) => {
  const nodes = useMemo(() => {
    if (!text) return null;

    // Fast path: skip regex splitting when there is no LaTeX delimiter
    if (!text.includes('$')) {
      return text;
    }

    // Split by $$...$$ first, then $...$
    const tokens = text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);

    return tokens.map((token, idx) => {
      if (token.startsWith('$$') && token.endsWith('$$') && token.length > 4) {
        const expr = token.slice(2, -2).trim();
        const html = renderKatexCached(expr, true);
        return (
          <span
            key={idx}
            className="math-display"
            style={{ display: 'block', margin: '0.5rem 0', overflowX: 'auto' }}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      }
      if (token.startsWith('$') && token.endsWith('$') && token.length > 2) {
        const expr = token.slice(1, -1).trim();
        const html = renderKatexCached(expr, false);
        return <span key={idx} dangerouslySetInnerHTML={{ __html: html }} />;
      }
      return <React.Fragment key={idx}>{token}</React.Fragment>;
    });
  }, [text]);

  if (!text) return null;

  return <span className={className}>{nodes}</span>;
};

export const MathText = React.memo(MathTextInner);
MathText.displayName = 'MathText';
