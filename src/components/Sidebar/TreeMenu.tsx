import { PopoverMenu } from '../sharing/PopoverMenu';

interface TreeMenuProps {
  /** "lesson" or "test": names the manage action. */
  itemName: string;
  onAddFolder: () => void;
  onAssignItem: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
}

const chevrons = (d: string[]) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d.map((path) => <path key={path} d={path} />)}
  </svg>
);

const kebab = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" />
  </svg>
);

/** Title-row tools for Lessons and Tests: collapse/expand icons, then a ⋮ menu with the folder actions. */
export function TreeMenu({ itemName, onAddFolder, onAssignItem, onExpandAll, onCollapseAll }: TreeMenuProps) {
  return (
    <div className="tree-menu">
      <button type="button" className="icon-btn" title="Collapse all folders" aria-label="Collapse all folders" onClick={onCollapseAll}>
        {chevrons(['m7 11 5-5 5 5', 'm7 18 5-5 5 5'])}
      </button>
      <button type="button" className="icon-btn" title="Expand all folders" aria-label="Expand all folders" onClick={onExpandAll}>
        {chevrons(['m7 6 5 5 5-5', 'm7 13 5 5 5-5'])}
      </button>
      <PopoverMenu label={`${itemName[0].toUpperCase()}${itemName.slice(1)} folder actions`} icon={kebab} align="right" closeOnSelect>
        <button type="button" className="menu-list-item" onClick={onAddFolder}>Add folder</button>
        <button type="button" className="menu-list-item" onClick={onAssignItem}>Manage {itemName}</button>
      </PopoverMenu>
    </div>
  );
}
