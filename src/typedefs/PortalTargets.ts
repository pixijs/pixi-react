import { type Container } from 'pixi.js';

/** What `createPortal` can render into. `@pixi/react/3d` adds the 3D nodes. */
export interface PortalTargets
{
    container: Container;
}
