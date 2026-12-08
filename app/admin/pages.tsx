import type { ReactNode } from 'react';
import type { ConsoleSession } from './model';
import Inbox from './Inbox';
import Rewards from './Rewards';
import Support from './Support';

export interface PageContext {query:URLSearchParams;revision:number;refresh:()=>void}
// Console sections added in Phase 06 sub-phases; each one checks its own permissions on the server.
export function consolePages({query,revision,refresh}:PageContext):Record<string,(session:ConsoleSession)=>ReactNode>{
 return {
  '/admin/inbox':()=><Inbox query={query} revision={revision} refresh={refresh}/>,
  '/admin/rewards':session=><Rewards query={query} revision={revision} refresh={refresh} session={session}/>,
  '/admin/support':session=><Support query={query} revision={revision} refresh={refresh} session={session}/>,
 };
}
