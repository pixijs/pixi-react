import { type HostConfig } from '../typedefs/HostConfig';
import { getVisibilityProp } from './getVisibilityProp';
import { sceneNodeChanged } from './hostChildren';
import { log } from './log';

/** Reveals an instance hidden by `hideInstance`, unless its own props hide it. */
export function unhideInstance(
    instance: HostConfig['instance'],
)
{
    log('info', 'lifecycle::unhideInstance');

    const prop = getVisibilityProp(instance);
    const state = instance.__pixireact;

    if (!prop || !state.isHidden)
    {
        return;
    }

    state.isHidden = false;
    (instance as unknown as Record<string, unknown>)[prop] = state.visibilityToRestore;
    state.visibilityToRestore = undefined;

    sceneNodeChanged(instance, [prop]);
}
