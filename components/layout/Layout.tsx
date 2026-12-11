import type { CSSProperties, ElementType, ReactNode } from 'react';

type Gap = number | string;

interface FlexProps {
  direction?: 'row' | 'column'; align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline';
  justify?: 'start' | 'center' | 'end' | 'between' | 'around'; gap?: Gap; wrap?: boolean;
  as?: ElementType; className?: string; style?: CSSProperties; children?: ReactNode;
}
const J = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between', around: 'space-around' } as const;
const A = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch', baseline: 'baseline' } as const;

/** One-dimensional layout. No business logic. */
export function Flex({ direction = 'row', align = 'stretch', justify = 'start', gap = 12, wrap, as: Tag = 'div', className, style, children }: FlexProps) {
  return <Tag className={className} style={{ display: 'flex', flexDirection: direction, alignItems: A[align], justifyContent: J[justify], gap, flexWrap: wrap ? 'wrap' : 'nowrap', ...style }}>{children}</Tag>;
}

interface GridProps { columns?: number | string; gap?: Gap; minColWidth?: number; className?: string; style?: CSSProperties; children?: ReactNode }

/** Two-dimensional layout. `minColWidth` makes it responsive without breakpoints. */
export function Grid({ columns = 3, gap = 16, minColWidth, className, style, children }: GridProps) {
  const tpl = minColWidth ? `repeat(auto-fill, minmax(${minColWidth}px, 1fr))` : typeof columns === 'number' ? `repeat(${columns}, minmax(0, 1fr))` : columns;
  return <div className={className} style={{ display: 'grid', gridTemplateColumns: tpl, gap, ...style }}>{children}</div>;
}

export function GridItem({ span = 1, children }: { span?: number | 'full'; children?: ReactNode }) {
  return <div style={{ gridColumn: span === 'full' ? '1 / -1' : `span ${span}`, minWidth: 0 }}>{children}</div>;
}

interface ContainerProps { title?: ReactNode; actions?: ReactNode; width?: number | string; padded?: boolean; children?: ReactNode; className?: string }

/** Page/content wrapper: consistent title bar, border and padding. */
export function Container({ title, actions, width, padded = true, children, className = '' }: ContainerProps) {
  return (
    <section className={`container ${className}`} style={{ maxWidth: width }}>
      {(title || actions) && (
        <header className="container__head">
          <h2>{title}</h2>
          {actions && <Flex gap={8} align="center">{actions}</Flex>}
        </header>
      )}
      {padded ? <div className="container__body">{children}</div> : children}
    </section>
  );
}
