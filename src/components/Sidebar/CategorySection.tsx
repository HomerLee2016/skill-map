import type { ReactNode } from 'react';

interface CategorySectionProps {
  /** Section header; leave out when the sidebar title above already names the section. */
  title?: string;
  children: ReactNode;
}

export function CategorySection({ title, children }: CategorySectionProps) {
  return (
    <section className="tree-section">
      {title && (
        <div className="tree-section-header">
          <div className="tree-category-title">
            <span>{title}</span>
          </div>
        </div>
      )}
      <div className="tree-section-body">{children}</div>
    </section>
  );
}
