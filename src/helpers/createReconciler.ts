import Reconciler from 'react-reconciler';
import { normalizeTransitions } from './normalizeTransitions';

export function createReconciler<
    Type,
    Props,
    Container,
    Instance,
    TextInstance,
    ActivityInstance,
    SuspenseInstance,
    HydratableInstance,
    FormInstance,
    PublicInstance,
    HostContext,
    ChildSet,
    TimeoutHandle,
    NoTimeout,
    TransitionStatus,
    SuspendedState,
    RendererInspectionConfig,
    FormStateMarkerInstance,
    HoistableRoot,
    Resource
>(
    config: Reconciler.HostConfig<
        Type,
        Props,
        Container,
        Instance,
        TextInstance,
        ActivityInstance,
        SuspenseInstance,
        HydratableInstance,
        FormInstance,
        PublicInstance,
        HostContext,
        ChildSet,
        TimeoutHandle,
        NoTimeout,
        TransitionStatus,
        SuspendedState,
        RendererInspectionConfig,
        FormStateMarkerInstance,
        HoistableRoot,
        Resource
    >
): Reconciler.Reconciler<
        Container,
        Instance,
        TextInstance,
        SuspenseInstance,
        FormInstance,
        PublicInstance
    >
{
    const reconciler = Reconciler(config);

    normalizeTransitions();

    reconciler.injectIntoDevTools();

    return reconciler as any;
}
