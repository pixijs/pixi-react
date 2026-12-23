import React, { type ComponentType, type PropsWithChildren } from 'react';

type ActivityComponent = ComponentType<PropsWithChildren<{ mode?: 'hidden' | 'visible' }>>;

/** `undefined` before React 19.2, which the peer range admits. */
export const Activity = (React as { Activity?: unknown }).Activity as ActivityComponent;

/** `undefined` before React 19.2, which the peer range admits. */
export const useEffectEvent = (React as { useEffectEvent?: unknown }).useEffectEvent as
    (<T extends (...args: any[]) => unknown>(callback: T) => T) | undefined;
