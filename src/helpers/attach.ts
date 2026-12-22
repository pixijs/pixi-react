import { Filter } from 'pixi.js';
import { type HostConfig } from '../typedefs/HostConfig';
import { getFilters } from './getFilters';

export function attach(
    parentInstance: HostConfig['containerInstance'],
    childInstance: HostConfig['instance'],
    beforeInstance?: HostConfig['instance'],
)
{
    if (childInstance instanceof Filter)
    {
        (childInstance as unknown as HostConfig['filterInstance']).__pixireact.parent = parentInstance;

        // The app may have destroyed the parent, and setting filters on it would throw
        if (parentInstance.destroyed)
        {
            return;
        }

        // Read the current filters, as the app may have set some of its own
        const filters = getFilters(parentInstance);
        const beforeIndex = filters.indexOf(beforeInstance as unknown as Filter);

        filters.splice(beforeIndex === -1 ? filters.length : beforeIndex, 0, childInstance);
        parentInstance.filters = filters;
    }
}
