import { type HostConfig } from './HostConfig';

export interface InstanceState
{
    autoRemovedBeforeAppend?: boolean;
    parent: null | HostConfig['containerInstance'];
    root: HostConfig['containerInstance'];
    type: string;
}
