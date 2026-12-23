import React, { type ComponentType, type PropsWithChildren } from 'react';

// The peer range admits React versions without these, where they're `undefined`
const features = React as unknown as {
    /** Since React 19.2. */
    Activity: ComponentType<PropsWithChildren<{ mode?: 'hidden' | 'visible' }>>;
    /** Since React 19.3. */
    addTransitionType: (type: string) => void;
    /** Since React 19.2. */
    useEffectEvent: <T extends (...args: any[]) => unknown>(callback: T) => T;
    /** Since React 19.3. */
    ViewTransition: ComponentType<PropsWithChildren<{ name?: string, update?: string }>>;
};

export const { Activity, addTransitionType, useEffectEvent, ViewTransition } = features;
