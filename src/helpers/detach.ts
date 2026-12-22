import { Filter } from 'pixi.js';
import { type HostConfig } from '../typedefs/HostConfig';
import { getFilters } from './getFilters';

export function detach(
    childInstance: HostConfig['instance'],
)
{
    if (childInstance instanceof Filter)
    {
        const parentInstance = childInstance.__pixireact.parent as HostConfig['instance'];
        const filters = getFilters(parentInstance);

        // The app may have destroyed the parent, which has no filters then, or set other filters
        if (filters.includes(childInstance))
        {
            parentInstance.filters = filters.filter((filter) => filter !== childInstance);
        }

        childInstance.__pixireact.parent = null;
    }
}
