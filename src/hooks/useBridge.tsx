import {
    useActivityBridge as useFineActivityBridge,
    useContextBridge,
} from 'its-fine';
import {
    Fragment,
    type PropsWithChildren,
    useMemo,
} from 'react';
import { supportsActivity } from '../helpers/supportsActivity';

const useActivityBridge = supportsActivity ? useFineActivityBridge : () => Fragment;

/** Carries context, and whether Activity hides the tree, from the surrounding renderer into the Pixi.js tree. */
export function useBridge()
{
    const ContextBridge = useContextBridge();
    const ActivityBridge = useActivityBridge();

    return useMemo(() => function Bridge({ children }: PropsWithChildren)
    {
        return (
            <ActivityBridge>
                <ContextBridge>{children}</ContextBridge>
            </ActivityBridge>
        );
    }, [ActivityBridge, ContextBridge]);
}
