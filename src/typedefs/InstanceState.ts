import { type Filter } from 'pixi.js';
import { type HostConfig } from './HostConfig';

export interface InstanceState
{
    autoRemovedBeforeAppend?: boolean;
    filters: Filter[],
    /** Whether Activity or Suspense hides this instance. */
    isHidden?: boolean;
    parent: null | HostConfig['containerInstance'];
    root: HostConfig['containerInstance'];
    type: string;
    /** The `visible` (or a filter's `enabled`) to set again once React reveals this instance. */
    visibilityToRestore?: unknown;
}
