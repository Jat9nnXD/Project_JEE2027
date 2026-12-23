import React from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Safely renders mixed plain text and LaTeX math ($...$ inline, $$...$$ display)
 * using KaTeX without executing raw HTML in prose.
 */
export const MathText: React.FC<MathTextProps> = ({ text, className }) => {
  if (!text) return null;

  // Split by $$...$$ first, then $...$
  const tokens = text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);

  return (
    <span className={className}>
      {tokens.map((token, idx) => {
        if (token.startsWith('$$') && token.endsWith('$$') && token.length > 4) {
          const expr = token.slice(2, -2).trim();
          const html = katex.renderToString(expr, {
            displayMode: true,
            throwOnError: false,
            strict: false,
          });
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
          const html = katex.renderToString(expr, {
            displayMode: false,
            throwOnError: false,
            strict: false,
          });
          return <span key={idx} dangerouslySetInnerHTML={{ __html: html }} />;
        }
        return <React.Fragment key={idx}>{token}</React.Fragment>;
      })}
    </span>
  );
};
