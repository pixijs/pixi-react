import { FiberProvider } from 'its-fine';
import {
    type Application as PixiApplication,
    type ExtensionFormat,
    extensions as PixiExtensions,
    TextStyle,
} from 'pixi.js';
import {
    forwardRef,
    type RefObject,
    useCallback,
    useEffect,
    useImperativeHandle,
    useInsertionEffect,
    useRef,
} from 'react';
import { createRoot } from '../core/createRoot';
import { roots } from '../core/roots';
import { supportsActivity } from '../helpers/supportsActivity';
import { useBridge } from '../hooks/useBridge';
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect';
import { type ApplicationProps } from '../typedefs/ApplicationProps';
import { type ApplicationRef } from '../typedefs/ApplicationRef';
import { type Root } from '../typedefs/Root';

const originalDefaultTextStyle = { ...TextStyle.defaultTextStyle };

const ApplicationImplementation = forwardRef<ApplicationRef, ApplicationProps>(function Application(
    props,
    forwardedRef,
)
{
    const {
        children,
        className,
        defaultTextStyle,
        destroyOptions,
        extensions,
        onInit,
        rendererDestroyOptions,
        resizeTo,
        ...applicationProps
    } = props;

    const Bridge = useBridge();

    const applicationRef: RefObject<PixiApplication | null> = useRef(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    // The canvas ref detaches while Activity hides the tree, but the mounted Pixi root stays.
    const rootRef = useRef<Root | null>(null);
    // Set while our passive effect is active: Activity cleans it up when hiding, Suspense doesn't.
    const hasPassiveEffectRef = useRef(false);
    const isRemovedRef = useRef(false);
    const extensionsRef = useRef<Set<ExtensionFormat>>(new Set());

    useImperativeHandle(forwardedRef, () => ({
        getApplication()
        {
            return applicationRef.current;
        },
        getCanvas()
        {
            return canvasRef.current;
        },
    }));

    const releaseRoot = useCallback(() =>
    {
        const root = rootRef.current;

        rootRef.current = null;
        root?.internalState.unmount();
    }, []);

    // Neither Activity nor StrictMode cleans up insertion effects, so this only runs on removal, even while hidden.
    // The surrounding tree's passive cleanups may still use the application, so if ours is yet to run, it does the release.
    useInsertionEffect(() => () =>
    {
        isRemovedRef.current = true;

        if (!hasPassiveEffectRef.current)
        {
            releaseRoot();
        }
    }, [releaseRoot]);

    const updateResizeTo = useCallback(() =>
    {
        const application = applicationRef.current;

        if (application)
        {
            if (resizeTo)
            {
                if ('current' in resizeTo)
                {
                    if (resizeTo.current instanceof HTMLElement)
                    {
                        application.resizeTo = resizeTo.current;
                    }
                }
                else
                {
                    application.resizeTo = resizeTo;
                }
            }
            else
            {
                // @ts-expect-error Actually `resizeTo` is optional, the types are just wrong. 🤷🏻‍♂️
                application.resizeTo = undefined;
            }
        }
    }, [resizeTo]);

    const handleInit = useCallback((application: PixiApplication) =>
    {
        applicationRef.current = application;
        updateResizeTo();
        onInit?.(application);
    }, [onInit]);

    useIsomorphicLayoutEffect(() =>
    {
        if (extensions)
        {
            const extensionsToHandle = [...extensions];
            const extensionsState = extensionsRef.current;

            // Check for extensions that have been removed from the array
            for (const extension of extensionsState.values())
            {
                const extensionIndex = extensionsToHandle.indexOf(extension);

                // If the extension is no longer in the array, we'll remove it from Pixi.js
                if (extensionIndex === -1)
                {
                    PixiExtensions.remove(extension);
                    extensionsState.delete(extension);
                }

                // Since the extension already existed in the state, we can remove it to prevent any further handling
                extensionsToHandle.splice(extensionIndex, 1);
            }

            // Load any remaining extensions.
            for (const extension of extensionsToHandle)
            {
                PixiExtensions.add(extension);
                extensionsState.add(extension);
            }
        }
    }, [extensions]);

    useIsomorphicLayoutEffect(() =>
    {
        const canvasElement = canvasRef.current;

        if (canvasElement)
        {
            let root = roots.get(canvasElement);

            if (!root)
            {
                // React owns the canvas element and removes it with this component.
                let rendererOptions = rendererDestroyOptions;

                if (rendererOptions === true)
                {
                    rendererOptions = { removeView: false, releaseGlobalResources: true };
                }
                else if (rendererOptions && typeof rendererOptions === 'object')
                {
                    rendererOptions = { ...rendererOptions, removeView: false };
                }

                root = createRoot(canvasElement, {
                    destroyOptions,
                    onInit: handleInit,
                    rendererDestroyOptions: rendererOptions,
                });
            }

            rootRef.current = root;

            // @ts-expect-error The value of `children` is fine, but `PixiReactChildNode` doesn't strictly adhere to the `ReactNode` structure.
            root.render((<Bridge>{children}</Bridge>), applicationProps);
        }
    }, [
        applicationProps,
        children,
        destroyOptions,
        handleInit,
        rendererDestroyOptions,
        resizeTo,
    ]);

    // Suspense only runs layout effects again when it shows us
    useIsomorphicLayoutEffect(() =>
    {
        updateResizeTo();
    }, [resizeTo]);

    // A parent's ref is attached after our layout effects, so check it again
    useEffect(() =>
    {
        updateResizeTo();
    }, [resizeTo]);

    useIsomorphicLayoutEffect(() =>
    {
        if (defaultTextStyle)
        {
            Object.assign(TextStyle.defaultTextStyle, defaultTextStyle);
        }
        else
        {
            Object.assign(TextStyle.defaultTextStyle, originalDefaultTextStyle);
        }
    }, [defaultTextStyle]);

    // eslint-disable-next-line consistent-return
    useEffect(() =>
    {
        const canvasElement = canvasRef.current;

        if (canvasElement)
        {
            hasPassiveEffectRef.current = true;

            return () =>
            {
                hasPassiveEffectRef.current = false;

                // Before React 19.2, removing a tree that Suspense hides skips its insertion effect cleanups
                if (isRemovedRef.current || (!supportsActivity && !canvasElement.isConnected))
                {
                    releaseRoot();
                }
            };
        }
    }, [releaseRoot]);

    return (
        <canvas
            ref={canvasRef}
            className={className} />
    );
});

export const Application = forwardRef<ApplicationRef, ApplicationProps>(function ApplicationWrapper(props, ref)
{
    return (
        <FiberProvider>
            <ApplicationImplementation
                ref={ref}
                {...props} />
        </FiberProvider>
    );
});
