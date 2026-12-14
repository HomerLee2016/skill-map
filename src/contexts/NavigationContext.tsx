import { createContext, useContext } from 'react';
import type { PageId } from '../types';

/** Lets any page send the user to another page (App owns the unsaved-changes guard). */
export const NavigationContext = createContext<(page: PageId) => void>(() => undefined);

export function usePageNavigation(): (page: PageId) => void {
  return useContext(NavigationContext);
}
