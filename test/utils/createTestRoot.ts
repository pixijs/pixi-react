import { Container } from 'pixi.js';
import { type ReactNode } from 'react';
import { reconciler } from '../../src/core/reconciler';
import { prepareInstance } from '../../src/helpers/prepareInstance';

/** Renders elements into a stage through the real reconciler, without an application. */
export function createTestRoot({ strict = false } = {})
{
    const stage = prepareInstance(new Container()) as unknown as Container;
    const root = (reconciler as any).createContainer(
        stage, 1, null, strict, null, '', console.error, console.error, console.error, null,
    );

    return {
        stage,
        find: (label: string) => stage.getChildByLabel(label, true)!,
        render(element: ReactNode)
        {
            (reconciler as any).updateContainerSync(element, root, null, null);
            (reconciler as any).flushSyncWork();
            (reconciler as any).flushPassiveEffects();
        },
    };
}
