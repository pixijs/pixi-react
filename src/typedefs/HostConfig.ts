import {
    type Container,
    type Filter,
} from 'pixi.js';
import { type PixiElements } from './PixiElements';
import { type PixiReactNode } from './PixiReactNode';

export interface HostConfig
{
    activityInstance: never;
    childSet: never;
    containerInstance: PixiReactNode<typeof Container>;
    filterInstance: PixiReactNode<typeof Filter>;
    formInstance: never,
    formStateMarkerInstance: never;
    hostContext: Record<string, unknown>;
    hoistableRoot: never;
    hydratableInstance: never;
    instance: PixiReactNode;
    noTimeout: number;
    props: Record<string, unknown>;
    publicInstance: PixiReactNode;
    rendererInspectionConfig: null;
    resource: never;
    suspendedState: null;
    suspenseInstance: PixiReactNode;
    textInstance: PixiReactNode;
    timeoutHandle: number;
    type: keyof PixiElements;
    updatePayload: object;
    transitionStatus: { pending: false, data: null, method: null, action: null },
}
