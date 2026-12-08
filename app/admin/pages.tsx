import type { ReactNode } from 'react';
import type { ConsoleSession } from './model';

export interface PageContext {query:URLSearchParams;revision:number;refresh:()=>void}
// Console sections added in Phase 06 sub-phases; each one checks its own permissions on the server.
export function consolePages(_context:PageContext):Record<string,(session:ConsoleSession)=>ReactNode>{
 return {};
}
