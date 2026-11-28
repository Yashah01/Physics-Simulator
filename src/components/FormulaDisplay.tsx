import React, { useMemo } from 'react';
import katex from 'katex';

interface FormulaDisplayProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export const FormulaDisplay: React.FC<FormulaDisplayProps> = ({
  latex,
  displayMode = false,
  className = '',
}) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }, [latex, displayMode]);

  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
};
