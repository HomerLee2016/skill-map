import type { ReactNode } from 'react';

interface CategorySectionProps {
  title: string;
  onAddFolder?: () => void;
  onAssignItem?: () => void;
  /** Icon buttons that open or close every folder in the tree below. */
  onExpandAll?: () => void;
  onCollapseAll?: () => void;
  children: ReactNode;
}

const chevrons = (d: string[]) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d.map((path) => <path key={path} d={path} />)}
  </svg>
);

export function CategorySection({
  title,
  onAddFolder,
  onAssignItem,
  onExpandAll,
  onCollapseAll,
  children,
}: CategorySectionProps) {
  return (
    <section className="tree-section">
      <div className="tree-section-header">
        <div className="tree-category-title">
          <span>{title}</span>
        </div>
        {onCollapseAll && (
          <button type="button" className="tree-assign-item" title="Collapse all folders" aria-label="Collapse all folders" onClick={onCollapseAll}>
            {chevrons(['m7 11 5-5 5 5', 'm7 18 5-5 5 5'])}
          </button>
        )}
        {onExpandAll && (
          <button type="button" className="tree-assign-item" title="Expand all folders" aria-label="Expand all folders" onClick={onExpandAll}>
            {chevrons(['m7 6 5 5 5-5', 'm7 13 5 5 5-5'])}
          </button>
        )}
        {onAssignItem && (
          <button
            type="button"
            className="tree-assign-item"
            title="Assign item to folder"
            onClick={onAssignItem}
          >
            ⤵
          </button>
        )}
        {onAddFolder && (
          <button
            type="button"
            className="tree-add-folder"
            title="Add folder"
            onClick={onAddFolder}
          >
            +
          </button>
        )}
      </div>
      <div className="tree-section-body">{children}</div>
    </section>
  );
}

