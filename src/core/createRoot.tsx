import { Application } from 'pixi.js';
import { type ApplicationOptions } from 'pixi.js';
import { type ReactNode, useEffect } from 'react';
import { ConcurrentRoot } from 'react-reconciler/constants.js';
import { ContextProvider } from '../components/Context';
import { isReadOnlyProperty } from '../helpers/isReadOnlyProperty';
import { log } from '../helpers/log';
import { prepareInstance } from '../helpers/prepareInstance';
import { type ApplicationState } from '../typedefs/ApplicationState';
import { type CreateRootOptions } from '../typedefs/CreateRootOptions';
import { type HostConfig } from '../typedefs/HostConfig';
import { type Root } from '../typedefs/Root';
import { reconciler } from './reconciler';
import { roots } from './roots';

// The canvas is the root identity. A container is only an alternate way to find the canvas we appended for it.
const containerCanvases = new WeakMap<HTMLElement, HTMLCanvasElement>();

function FinishUnmount({ destroy }: { destroy: () => void })
{
    // React runs the removed scene's passive cleanups before mounting this passive effect.
    useEffect(destroy, [destroy]);

    return null;
}

/** Creates a new root for a Pixi React app. */
export function createRoot(
    /** @description An existing canvas, or a container to which the root appends its own canvas. */
    target: HTMLElement | HTMLCanvasElement,
    /** @description Options to configure the tree. */
    options: CreateRootOptions = {},
): Root
{
    const Canvas = target.ownerDocument.defaultView?.HTMLCanvasElement ?? HTMLCanvasElement;
    const targetCanvas = target instanceof Canvas ? target : undefined;
    const ownedCanvas = targetCanvas === undefined;
    const existingCanvas = targetCanvas ?? containerCanvases.get(target);
    const existingRoot = existingCanvas && roots.get(existingCanvas);

    if (existingRoot)
    {
        log('warn', 'createRoot should only be called once!');

        return existingRoot;
    }

    const canvas = existingCanvas ?? target.ownerDocument.createElement('canvas');

    if (ownedCanvas)
    {
        target.appendChild(canvas);
        containerCanvases.set(target, canvas);
    }

    const app = new Application();
    const applicationState = {
        app,
        destroyOptions: options.destroyOptions,
        isInitialised: false,
        isInitialising: false,
        rendererDestroyOptions: options.rendererDestroyOptions,
    } as ApplicationState;
    const rootContainer = prepareInstance(app.stage) as HostConfig['containerInstance'];
    const fiber = (reconciler as any).createContainer(
        rootContainer, // container
        ConcurrentRoot, // tag
        null, // hydration callbacks
        false, // isStrictMode
        null, // concurrentUpdatesByDefaultOverride
        '', // identifierPrefix
        console.error, // onUncaughtError
        console.error, // onCaughtError
        console.error, // onRecoverableError
        () => undefined, // onDefaultTransitionIndicator
        null, // transitionCallbacks
    );

    let contextState = applicationState;
    let initialization: Promise<void> | undefined;
    let renderVersion = 0;
    let unmounting = false;

    async function initialize(applicationOptions: Partial<ApplicationOptions>)
    {
        applicationState.isInitialising = true;

        try
        {
            await app.init({ ...applicationOptions, canvas });
        }
        catch (error)
        {
            unmount();
            throw error;
        }
        finally
        {
            applicationState.isInitialising = false;
        }

        applicationState.isInitialised = true;
        contextState = { ...applicationState };
        if (!unmounting) options.onInit?.(app);
    }

    async function render(children: ReactNode, applicationOptions: Partial<ApplicationOptions> = {})
    {
        if (unmounting) return app;

        const version = ++renderVersion;
        // Pixi also accepts the legacy `view` alias, which would take precedence over our canvas.
        const { canvas: _canvas, view: _view, ...properties } = applicationOptions;

        if (!applicationState.isInitialised)
        {
            initialization ??= initialize(properties);
            await initialization;
        }

        if (unmounting || version !== renderVersion) return app;

        Object.entries(properties).forEach(([key, value]) =>
        {
            const typedKey = key as keyof ApplicationOptions;

            if (isReadOnlyProperty(app as unknown as Record<string, unknown>, typedKey)) return;

            // @ts-expect-error TypeScript does not know which application properties are writable.
            app[typedKey] = value;
        });

        reconciler.updateContainer(
            <ContextProvider value={contextState}>{children}</ContextProvider>,
            fiber,
            null,
            () => undefined,
        );

        return app;
    }

    const root: Root = {
        applicationState,
        fiber,
        internalState: { canvas, rootContainer, unmount },
        render,
    };

    function unmount()
    {
        if (unmounting) return;

        unmounting = true;

        const destroyRoot = () =>
        {
            try
            {
                if (app.renderer) app.destroy(options.rendererDestroyOptions, options.destroyOptions);
                else app.stage.destroy(options.destroyOptions);
            }
            finally
            {
                if (roots.get(canvas) === root)
                {
                    roots.delete(canvas);

                    if (ownedCanvas)
                    {
                        containerCanvases.delete(target);
                        canvas.remove();
                    }
                }
            }
        };

        if (applicationState.isInitialising && initialization)
        {
            // No scene has been submitted. Wait only for Pixi to finish setting up its renderer.
            void initialization.then(destroyRoot, destroyRoot);
        }
        else if (applicationState.isInitialised)
        {
            reconciler.updateContainer(<FinishUnmount destroy={destroyRoot} />, fiber, null, null);
        }
        else
        {
            destroyRoot();
        }
    }

    roots.set(canvas, root);

    return root;
}
