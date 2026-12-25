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

            expect(roots.size).toEqual(0);

            await expect.poll(() => isAppMounted(testApp)).toBeFalsy();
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

            expect(roots.size).toEqual(0);

            await expect.poll(() => isAppMounted(testApp)).toBeFalsy();

            expect(destroySpy).toHaveBeenCalledTimes(1);
            expect(destroySpy).toHaveBeenCalledWith(undefined, destroyOptions);
        });

        it('unmounts with rendererDestroyOptions', async () =>
        {
            let testApp = null as any as PixiApplication;
            let testAppIsInitialised = false;

            const rendererDestroyOptions: RendererDestroyOptions = { removeView: true };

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
                <Application rendererDestroyOptions={rendererDestroyOptions}>
                    <TestChildComponent />
                </Application>
            );

            expect(roots.size).toEqual(0);

            const { unmount } = await act(() => render(<TestComponent />));

            expect(roots.size).toEqual(1);

            await expect.poll(() => testAppIsInitialised).toEqual(true);

            const destroySpy = vi.spyOn(testApp, 'destroy');

            unmount();

            expect(roots.size).toEqual(0);

            await expect.poll(() => isAppMounted(testApp)).toBeFalsy();

            expect(destroySpy).toHaveBeenCalledTimes(1);
            expect(destroySpy).toHaveBeenCalledWith(rendererDestroyOptions, undefined);
        });

        it('unmounts during init', async () =>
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

            expect(testAppIsInitialised).toBeFalsy();

            unmount();

            await expect.poll(() => isAppMounted(testApp)).toBeFalsy();

            expect(roots.size).toEqual(0);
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
