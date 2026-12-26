import React from 'react';

interface ReactInternals
{
    /** Called by React after each `startTransition`; every reconciler chains its own. */
    S: ((transition: { types?: string[] | null }, returnValue: unknown) => void) | null;
}

/**
 * The bundled reconciler expects `types` on every transition, which React only sets since 19.3. Without it, starting a
 * transition while another is pending throws. Call this once the reconciler has been created.
 */
export function normalizeTransitions()
{
    if ('addTransitionType' in React)
    {
        return;
    }

    const internals = (React as unknown as Record<string, ReactInternals>)
        .__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
    const onStartTransitionFinish = internals.S;

    internals.S = (transition, returnValue) =>
    {
        transition.types ??= null;
        onStartTransitionFinish?.(transition, returnValue);
    };
}
