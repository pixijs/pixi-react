import {
    type Key,
    type ReactPortal,
} from 'react';
import { isPortalTarget } from '../helpers/hostChildren';
import { type PixiReactChildNode } from '../typedefs/PixiReactChildNode';
import { type PortalTargets } from '../typedefs/PortalTargets';
import { reconciler } from './reconciler';

/**
 * Renders children into a container outside their parent, such as one React didn't create.
 * React removes and destroys the children, never the container.
 */
export function createPortal(
    /** @description The elements to render. */
    children: PixiReactChildNode,

    /** @description The node that will hold the elements. */
    container: PortalTargets[keyof PortalTargets],

    /** @description A key that tells this portal apart from its siblings. */
    key?: Key | null,
): ReactPortal
{
    if (!isPortalTarget(container))
    {
        throw new Error('@pixi/react: `createPortal` needs a pixi.js Container or a 3D node to render into. '
            + 'A ref is still `null` during the first render, so keep the container in state instead.');
    }

    return (reconciler as any).createPortal(children, container, null, key);
}
