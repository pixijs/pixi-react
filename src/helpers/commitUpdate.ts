import { applyProps } from '../helpers/applyProps';
import { log } from '../helpers/log';
import { type HostConfig } from '../typedefs/HostConfig';
import { attach } from './attach';
import { detach } from './detach';
import {
    applySceneOwnProps,
    getFilterChildren,
    sceneNodeChanged,
} from './hostChildren';
import { splitOwnChanges } from './ownProps';
import { prepareUpdate } from './prepareUpdate';

export function commitUpdate(
    instance: HostConfig['instance'],
    type: HostConfig['type'],
    oldProps: HostConfig['props'],
    newProps: HostConfig['props'],
)
{
    log('info', 'lifecycle::commitUpdate');

    const diff = prepareUpdate(
        instance,
        type,
        oldProps,
        newProps,
    );

    if (!diff)
    {
        return;
    }

    const [changes, ownProps] = splitOwnChanges(instance.constructor, diff.changes);

    if (changes.length)
    {
        // Setting `filters` also replaces the filter children, so add those back
        const filterChildren = changes.some(([key]) => key === 'filters') ? getFilterChildren(instance) : [];

        applyProps(instance, { ...diff, changes });

        for (const child of filterChildren)
        {
            detach(child);
            attach(instance, child);
        }

        sceneNodeChanged(instance, changes.map(([key]) => key as string));
    }

    if (ownProps)
    {
        applySceneOwnProps(instance, ownProps);
    }
}
