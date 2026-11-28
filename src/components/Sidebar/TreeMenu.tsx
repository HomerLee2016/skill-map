import { PopoverMenu } from '../sharing/PopoverMenu';

interface TreeMenuProps {
  /** "lesson" or "test": names the manage action. */
  itemName: string;
  onAddFolder: () => void;
  onAssignItem: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
}

const kebab = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" />
  </svg>
);

/** ⋮ menu in a sidebar title row: folder and tree actions for Lessons and Tests. */
export function TreeMenu({ itemName, onAddFolder, onAssignItem, onExpandAll, onCollapseAll }: TreeMenuProps) {
  return (
    <PopoverMenu label={`${itemName[0].toUpperCase()}${itemName.slice(1)} folder actions`} icon={kebab} align="right" closeOnSelect>
      <button type="button" className="menu-list-item" onClick={onAddFolder}>Add folder</button>
      <button type="button" className="menu-list-item" onClick={onAssignItem}>Manage {itemName}</button>
      <button type="button" className="menu-list-item" onClick={onCollapseAll}>Collapse all folders</button>
      <button type="button" className="menu-list-item" onClick={onExpandAll}>Expand all folders</button>
    </PopoverMenu>
  );
}
