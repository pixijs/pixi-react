import { type HostConfig } from '../typedefs/HostConfig';
import { log } from './log';

/**
 * React hands over the whole commit when a transition changes a `<ViewTransition>`. There's nothing to animate between
 * commits here, so commit right away, as `react-dom` does in browsers without `document.startViewTransition`.
 */
export function startViewTransition(
    _suspendedState: null,
    _rootContainer: HostConfig['containerInstance'],
    _transitionTypes: string[] | null,
    mutationCallback: () => void,
    layoutCallback: () => void,
    _afterMutationCallback: () => void,
    spawnedWorkCallback: () => void,
    _passiveCallback: () => void,
    _errorCallback: (error: unknown) => void,
    _blockedCallback: ((reason: string) => void) | null,
    /** Only in development. */
    finishedAnimation: (() => void) | null,
)
{
    log('info', 'lifecycle::startViewTransition');

    mutationCallback();
    layoutCallback();
    finishedAnimation?.();
    spawnedWorkCallback();

    return null;
}
