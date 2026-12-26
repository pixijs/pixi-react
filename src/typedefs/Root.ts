import { type Container } from 'pixi.js';
import { type ApplicationState } from './ApplicationState';
import { type InternalState } from './InternalState';

export interface Root
{
    /** Opaque. `react-reconciler` is bundled, so published types can't import its `Fiber`. */
    fiber: any;
    root?: Container;
    render: (...args: any[]) => any;
    applicationState: ApplicationState;
    internalState: InternalState;
}
