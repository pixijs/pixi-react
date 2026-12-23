import { type HostConfig } from '../typedefs/HostConfig';
import { log } from './log';

/** Applies a gesture's changes without animating them. React only calls this in its experimental releases. */
export function startGestureTransition(
    _suspendedState: null,
    _rootContainer: HostConfig['containerInstance'],
    _timeline: unknown,
    _rangeStart: number,
    _rangeEnd: number,
    _transitionTypes: string[] | null,
    mutationCallback: () => void,
    animateCallback: () => void,
    _errorCallback: (error: unknown) => void,
    /** Only in development. */
    finishedAnimation: (() => void) | null,
)
{
    log('info', 'lifecycle::startGestureTransition');

    mutationCallback();
    animateCallback();
    finishedAnimation?.();

    return null;
}
