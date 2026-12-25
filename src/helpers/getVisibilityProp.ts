import { Filter } from 'pixi.js';
import { type HostConfig } from '../typedefs/HostConfig';

/** The prop that hides `instance` when `false`, if it has one. */
export function getVisibilityProp(instance: Partial<HostConfig['instance']>)
{
    if (instance instanceof Filter)
    {
        return 'enabled';
    }

    return typeof (instance as { visible?: unknown }).visible === 'boolean' ? 'visible' : null;
}
