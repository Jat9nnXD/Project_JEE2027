import React, { useEffect, useRef, useState } from 'react';
import { Copy, Check, Search } from 'lucide-react';

interface FloatingSelectionToolbarProps {
  containerRef: React.RefObject<HTMLElement | null>;
  onSearch?: (text: string) => void;
}

interface ToolbarPos {
  top: number;
  left: number;
  text: string;
}

export const FloatingSelectionToolbar: React.FC<FloatingSelectionToolbarProps> = ({
  containerRef,
  onSearch,
}) => {
  const [pos, setPos] = useState<ToolbarPos | null>(null);
  const [copied, setCopied] = useState(false);
  const toolbarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleSelectionChange = () => {
      const container = containerRef.current;
      const sel = window.getSelection();
      if (!container || !sel || sel.isCollapsed || !sel.rangeCount) {
        setPos(null);
        return;
      }

      const text = sel.toString().trim();
      if (text.length < 3) {
        setPos(null);
        return;
      }

      const range = sel.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) {
        setPos(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setPos(null);
        return;
      }

      const left = Math.max(76, Math.min(window.innerWidth - 76, rect.left + rect.width / 2));
      const top = Math.max(16, rect.top - 44);
      setCopied(false);
      setPos({ top, left, text });
    };

    const handleScrollOrResize = () => setPos(null);

    document.addEventListener('mouseup', handleSelectionChange);
    document.addEventListener('keyup', handleSelectionChange);
    window.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });

    return () => {
      document.removeEventListener('mouseup', handleSelectionChange);
      document.removeEventListener('keyup', handleSelectionChange);
      window.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [containerRef]);

  if (!pos) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pos.text);
      setCopied(true);
      window.setTimeout(() => {
        setPos(null);
        window.getSelection()?.removeAllRanges();
      }, 650);
    } catch {
      setPos(null);
    }
  };

  return (
    <div
      ref={toolbarRef}
      className="floating-selection-toolbar"
      style={{ top: pos.top, left: pos.left }}
      role="toolbar"
      aria-label="Selection actions"
      onMouseDown={(e) => e.preventDefault()}
    >
      <button type="button" className="floating-toolbar-btn" onClick={handleCopy}>
        {copied ? <Check size={13} /> : <Copy size={13} />}
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>
      {onSearch && (
        <>
          <span className="floating-toolbar-divider" aria-hidden="true" />
          <button
            type="button"
            className="floating-toolbar-btn"
            onClick={() => {
              onSearch(pos.text);
              setPos(null);
            }}
          >
            <Search size={13} />
            <span>Look up</span>
          </button>
        </>
      )}
    </div>
  );
};
