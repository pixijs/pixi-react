import { Application as PixiApplication, type DestroyOptions, extensions as PixiExtensions, ExtensionType, type RendererDestroyOptions } from 'pixi.js';
import {
    createContext,
    createRef,
    useContext,
    useEffect,
} from 'react';
import { createRoot as createDOMRoot } from 'react-dom/client';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { Application } from '../../../src/components/Application';
import { createRoot } from '../../../src/core/createRoot';
import { roots } from '../../../src/core/roots';
import { useApplication } from '../../../src/hooks/useApplication';
import { type ApplicationRef } from '../../../src/typedefs/ApplicationRef';
import { isAppMounted } from '../../utils/isAppMounted';
import { useEffectEvent } from '../../utils/reactFeatures';
import {
    act,
    render,
} from '@testing-library/react';

describe('Application', () =>
{
    it('mounts correctly', async () =>
    {
        const renderer = await act(async () => render(<Application />));

        expect(renderer.container).toMatchSnapshot();
    });

    it('forwards its ref', async () =>
    {
        const onInitSpy = vi.fn();
        const ref = createRef<ApplicationRef>();

        await act(async () => render((
            <Application
                ref={ref}
                onInit={onInitSpy} />
        )));

        await expect.poll(() => onInitSpy.mock.calls.length).toEqual(1);

        expect(ref.current?.getApplication()).toBeInstanceOf(PixiApplication);
        expect(ref.current?.getCanvas()).toBeInstanceOf(HTMLCanvasElement);
    });

    it('forwards context', async () =>
    {
        const onInitSpy = vi.fn();
        const ParentContext = createContext<boolean>(null!);
        let receivedValue!: boolean;

        function Test()
        {
            receivedValue = useContext(ParentContext);

            return null;
        }

        await act(async () => render((
            <ParentContext.Provider value={true}>
                <Application onInit={onInitSpy}>
                    <Test />
                </Application>
            </ParentContext.Provider>
        )));

        await expect.poll(() => onInitSpy.mock.calls.length).toEqual(1);

        expect(receivedValue).toBe(true);
    });

    describe('onInit', () =>
    {
        it('runs the callback once', async () =>
        {
            const onInitSpy = vi.fn();

            const TestComponent = () => (
                <Application onInit={onInitSpy} />
            );

            await act(async () => render((
                <TestComponent />
            )));

            await expect.poll(() => onInitSpy.mock.calls.length).toEqual(1);
        });
    });

    describe('unmount', () =>
    {
        it('unmounts after init', async () =>
        {
            let testApp = null as any as PixiApplication;
            let testAppIsInitialised = false;

            const TestChildComponent = () =>
            {
                const {
                    app,
                    isInitialised,
                } = useApplication();

                useEffect(() =>
                {
                    testApp = app;
                    testAppIsInitialised = isInitialised;

                    return () =>
                    {
                        testApp = app;
                        testAppIsInitialised = isInitialised;
                    };
                }, [
                    app,
                    isInitialised,
                ]);

                return null;
            };

            const TestComponent = () => (
                <Application>
                    <TestChildComponent />
                </Application>
            );

            expect(roots.size).toEqual(0);

            const { unmount } = await act(() => render(<TestComponent />));

            expect(roots.size).toEqual(1);

            await expect.poll(() => testAppIsInitialised).toEqual(true);

            unmount();

            await expect.poll(() => roots.size).toBe(0);
            expect(isAppMounted(testApp)).toBe(false);
        });

        it('unmounts with destroyOptions', async () =>
        {
            let testApp = null as any as PixiApplication;
            let testAppIsInitialised = false;

            const destroyOptions: DestroyOptions = { children: true };

            const TestChildComponent = () =>
            {
                const {
                    app,
                    isInitialised,
                } = useApplication();

                useEffect(() =>
                {
                    testApp = app;
                    testAppIsInitialised = isInitialised;

                    return () =>
                    {
                        testApp = app;
                        testAppIsInitialised = isInitialised;
                    };
                }, [
                    app,
                    isInitialised,
                ]);

                return null;
            };

            const TestComponent = () => (
                <Application destroyOptions={destroyOptions}>
                    <TestChildComponent />
                </Application>
            );

            expect(roots.size).toEqual(0);

            const { unmount } = await act(() => render(<TestComponent />));

            expect(roots.size).toEqual(1);

            await expect.poll(() => testAppIsInitialised).toEqual(true);

            const destroySpy = vi.spyOn(testApp, 'destroy');

            unmount();

            await expect.poll(() => roots.size).toBe(0);
            expect(isAppMounted(testApp)).toBe(false);

            expect(destroySpy).toHaveBeenCalledTimes(1);
            expect(destroySpy).toHaveBeenCalledWith(undefined, destroyOptions);
        });

        it.each([
            { given: { removeView: true, releaseGlobalResources: false }, forwarded: { removeView: false, releaseGlobalResources: false } },
            { given: true, forwarded: { removeView: false, releaseGlobalResources: true } },
        ] satisfies { given: RendererDestroyOptions; forwarded: RendererDestroyOptions }[])(
            'preserves resource destruction options for a React-owned canvas ($given)',
            async ({ given, forwarded }) =>
            {
                let testApp = null as any as PixiApplication;
                let testAppIsInitialised = false;

                const TestChildComponent = () =>
                {
                    const {
                        app,
                        isInitialised,
                    } = useApplication();

                    useEffect(() =>
                    {
                        testApp = app;
                        testAppIsInitialised = isInitialised;

                        return () =>
                        {
                            testApp = app;
                            testAppIsInitialised = isInitialised;
                        };
                    }, [
                        app,
                        isInitialised,
                    ]);

                    return null;
                };

                const TestComponent = () => (
                    <Application rendererDestroyOptions={given}>
                        <TestChildComponent />
                    </Application>
                );

                expect(roots.size).toEqual(0);

                const { unmount } = await act(() => render(<TestComponent />));

                expect(roots.size).toEqual(1);

                await expect.poll(() => testAppIsInitialised).toEqual(true);

                const destroySpy = vi.spyOn(testApp, 'destroy');

                unmount();

                await expect.poll(() => roots.size).toBe(0);
                expect(isAppMounted(testApp)).toBe(false);

                expect(destroySpy).toHaveBeenCalledTimes(1);
                expect(destroySpy).toHaveBeenCalledWith(forwarded, undefined);
            });

        it('unmounts during init without committing the scene', async () =>
        {
            const onInit = vi.fn();
            const committed = vi.fn();
            const init = PixiApplication.prototype.init;
            const { promise, resolve } = Promise.withResolvers<void>();
            const initialized = Promise.withResolvers<void>();
            const initSpy = vi.spyOn(PixiApplication.prototype, 'init').mockImplementation(async function gatedInit(
                this: PixiApplication,
                ...args: Parameters<PixiApplication['init']>
            )
            {
                await promise;
                await init.apply(this, args);
                initialized.resolve();
            });
            const destroy = vi.spyOn(PixiApplication.prototype, 'destroy');

            function Scene()
            {
                useEffect(committed, []);

                return null;
            }

            try
            {
                const { unmount } = await act(async () => render(<Application onInit={onInit}><Scene /></Application>));

                expect(roots.size).toBe(1);
                expect(onInit).not.toHaveBeenCalled();

                await act(async () =>
                {
                    unmount();
                    resolve();
                    await initialized.promise;
                });

                await expect.poll(() => roots.size).toBe(0);
                expect(onInit).not.toHaveBeenCalled();
                expect(destroy).toHaveBeenCalledTimes(1);
                expect(committed).not.toHaveBeenCalled();
                expect(isAppMounted(destroy.mock.contexts[0] as PixiApplication)).toBe(false);
            }
            finally
            {
                resolve();
                destroy.mockRestore();
                initSpy.mockRestore();
            }
        });

        it('commits only the last render submitted during init', async () =>
        {
            const appInit = PixiApplication.prototype.init;
            const { promise, resolve } = Promise.withResolvers<void>();
            const init = vi.spyOn(PixiApplication.prototype, 'init').mockImplementation(async function gatedInit(
                this: PixiApplication,
                ...args: Parameters<PixiApplication['init']>
            )
            {
                await promise;
                await appInit.apply(this, args);
            });
            const target = document.createElement('div');
            const unrelated = target.appendChild(document.createElement('span'));
            const root = createRoot(target);
            const committed = vi.fn();

            function Scene({ label }: { label: string })
            {
                useEffect(() => { committed(label); }, [label]);

                return null;
            }

            try
            {
                const first = root.render(<Scene label="first" />, {});
                const last = root.render(<Scene label="last" />, {});

                expect(committed).not.toHaveBeenCalled();
                resolve();
                await act(async () => Promise.all([first, last]));
                await expect.poll(() => committed.mock.calls).toEqual([['last']]);
                expect(init).toHaveBeenCalledTimes(1);
            }
            finally
            {
                resolve();
                await act(async () => root.internalState.unmount());
                init.mockRestore();
            }

            await expect.poll(() => roots.size).toBe(0);
            expect(Array.from(target.children)).toEqual([unrelated]);
        });

        it('keeps the renderer and ticker alive during scene passive cleanup', async () =>
        {
            const root = createRoot(document.createElement('canvas'));
            const ready = vi.fn();
            const cleanup = vi.fn();

            function Scene()
            {
                const { app } = useApplication();

                useEffect(() =>
                {
                    ready();

                    return () => cleanup(!!app.renderer, !!app.stage, !!app.ticker);
                }, [app]);

                return null;
            }

            const app = await act(() => root.render(<Scene />));
            const destroy = vi.spyOn(app, 'destroy');

            try
            {
                await expect.poll(() => ready.mock.calls.length).toBe(1);
                await act(async () => root.internalState.unmount());

                await expect.poll(() => cleanup.mock.calls).toEqual([[true, true, true]]);
                await expect.poll(() => roots.size).toBe(0);
                expect(destroy).toHaveBeenCalledTimes(1);
            }
            finally
            {
                destroy.mockRestore();
            }
        });

        it('keeps the application until effects around it are cleaned up', async () =>
        {
            const scope = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
            const wasActEnvironment = scope.IS_REACT_ACT_ENVIRONMENT;

            // `act` runs passive cleanups synchronously, which hides the order they run in
            scope.IS_REACT_ACT_ENVIRONMENT = false;

            const onCleanup = vi.fn();
            const root = createDOMRoot(document.createElement('div'));
            let testApp: PixiApplication | undefined;

            function Test()
            {
                useEffect(() => () => onCleanup(!!testApp?.renderer), []);

                return <Application onInit={(app) => { testApp = app; }} />;
            }

            try
            {
                root.render(<Test />);
                await expect.poll(() => !!testApp?.renderer).toBe(true);

                root.render(null);
                await expect.poll(() => onCleanup.mock.calls).toEqual([[true]]);
                await expect.poll(() => roots.size).toBe(0);
                expect(!!testApp?.renderer).toBe(false);
            }
            finally
            {
                root.unmount();
                scope.IS_REACT_ACT_ENVIRONMENT = wasActEnvironment;
            }
        });
    });

    it('loads extensions provided in the extensions prop', async () =>
    {
        const customLoader = {
            extension: {
                type: ExtensionType.LoadParser,
                name: 'custom-loader',
                priority: 100,
            },
        };

        const addSpy = vi.spyOn(PixiExtensions, 'add');

        await act(async () => render((
            <Application extensions={[customLoader]} />
        )));

        expect(addSpy).toHaveBeenCalledWith(customLoader);
        addSpy.mockRestore();
    });

    it.skipIf(!useEffectEvent)('supports `useEffectEvent`', async () =>
    {
        const onEvent = vi.fn();

        function Test()
        {
            const handleEvent = useEffectEvent(onEvent);

            useEffect(() =>
            {
                handleEvent();
                // eslint-disable-next-line react-hooks/exhaustive-deps -- Effect events aren't dependencies
            }, []);

            return null;
        }

        await act(async () => render((
            <Application>
                <Test />
            </Application>
        )));

        await expect.poll(() => onEvent.mock.calls.length).toBeGreaterThan(0);
    });
});
