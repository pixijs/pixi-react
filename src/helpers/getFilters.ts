import {
    Container,
    type Filter,
} from 'pixi.js';

/** A copy of the filters on `node` now. A subclass's own `filters` may hold a single one. */
export function getFilters(node: unknown): Filter[]
{
    const filters = node instanceof Container ? node.filters as Filter | readonly Filter[] | null | undefined : null;

    return filters ? [filters].flat() as Filter[] : [];
}
