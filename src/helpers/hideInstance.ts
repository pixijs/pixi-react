import { type HostConfig } from '../typedefs/HostConfig';
import { getVisibilityProp } from './getVisibilityProp';
import { sceneNodeChanged } from './hostChildren';
import { log } from './log';

/** Hides an instance for Activity or Suspense. React may call this again while it's hidden. */
export function hideInstance(
    instance: HostConfig['instance']
)
{
    log('info', 'lifecycle::hideInstance');

    const prop = getVisibilityProp(instance);
    const state = instance.__pixireact;

    if (!prop || state.isHidden)
    {
        return;
    }

    const target = instance as unknown as Record<string, unknown>;

    state.isHidden = true;
    state.visibilityToRestore = target[prop];
    target[prop] = false;

    sceneNodeChanged(instance, [prop]);
}
