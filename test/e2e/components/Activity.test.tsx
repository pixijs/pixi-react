import {
    type Application as PixiApplication,
    Container,
    Graphics,
} from 'pixi.js';
import {
    createRef,
    Suspense,
    use,
    useRef,
} from 'react';
import {
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { Application } from '../../../src/components/Application';
import { createRoot } from '../../../src/core/createRoot';
import { roots } from '../../../src/core/roots';
import { extend } from '../../../src/helpers/extend';
import { useApplication } from '../../../src/hooks/useApplication';
import { useTick } from '../../../src/hooks/useTick';
import { type ApplicationRef } from '../../../src/typedefs/ApplicationRef';
import { Activity } from '../../utils/reactFeatures';
import {
    act,
    configure,
    render,
} from '@testing-library/react';

type Mode = 'hidden' | 'visible';

const never = new Promise<void>(() => { /* noop */ });

const drawSquare = (graphics: Graphics) => graphics.clear().rect(0, 0, 10, 10).fill(0xff0000);

/** The colour the application draws at the canvas's top left. */
function drawnColor(app: PixiApplication)
{
    const copy = document.createElement('canvas').getContext('2d')!;

    // The browser may clear the drawing buffer once this task ends, so copy it right after rendering
    app.render();
    copy.drawImage(app.canvas, 0, 0);

    return [...copy.getImageData(5, 5, 1, 1).data].join();
}

const RED = '255,0,0,255';
const BLACK = '0,0,0,255';

function Suspend({ suspended }: { suspended: boolean })
{
    if (suspended)
    {
        use(never);
    }

    return null;
}

describe.skipIf(!Activity)('Activity', () =>
{
    beforeAll(() => extend({ Container, Graphics }));

    describe('around an application', () =>
    {
        it('keeps the application, and hides its scene until it\'s shown again', async () =>
        {
            const onInit = vi.fn();
            const onTick = vi.fn();
            const ref = createRef<Graphics>();

            const Scene = () =>
            {
                useTick(onTick);

                return <pixiGraphics ref={ref} label="square" draw={drawSquare} />;
            };

            const scene = (mode: Mode) => (
                <Activity mode={mode}>
                    <Application width={20} height={20} onInit={onInit}><Scene /></Application>
                </Activity>
            );

            const { rerender, unmount } = await act(async () => render(scene('visible')));

            await expect.poll(() => onTick.mock.calls.length).toBeGreaterThan(0);

            const app: PixiApplication = onInit.mock.lastCall![0];
            const square = app.stage.getChildByLabel('square')!;
            const canvas = app.canvas;
            const renderer = app.renderer;
            const destroy = vi.spyOn(app, 'destroy');

            expect(drawnColor(app)).toBe(RED);

            await act(async () => rerender(scene('hidden')));
            await expect.poll(() => square.visible).toBe(false);

            const ticks = onTick.mock.calls.length;

            app.ticker.update();
            expect(onTick.mock.calls.length).toBe(ticks);
            expect(ref.current === null).toBe(true);
            expect(roots.size).toBe(1);
            expect(app.renderer).toBe(renderer);
            expect(app.canvas).toBe(canvas);
            expect(destroy).not.toHaveBeenCalled();
            expect(drawnColor(app)).toBe(BLACK);

            await act(async () => rerender(scene('visible')));
            await expect.poll(() => square.visible).toBe(true);

            expect(onInit).toHaveBeenCalledTimes(1);
            expect(ref.current === square).toBe(true);
            expect(document.querySelector('canvas')).toBe(canvas);
            expect(app.renderer).toBe(renderer);
            expect(drawnColor(app)).toBe(RED);
            await expect.poll(() => onTick.mock.calls.length).toBeGreaterThan(ticks);

            await act(async () => unmount());
            await expect.poll(() => roots.size).toBe(0);
            expect(destroy).toHaveBeenCalledTimes(1);
            expect(canvas.isConnected).toBe(false);
        });

        it('applies changes made while hidden', async () =>
        {
            const onInit = vi.fn();
            const scene = (mode: Mode, label: string) => (
                <Activity mode={mode}>
                    <Application onInit={onInit}><pixiContainer label={label} /></Application>
                </Activity>
            );
            const { rerender } = await act(async () => render(scene('visible', 'first')));

            await expect.poll(() => onInit.mock.calls.length).toBe(1);

            const app: PixiApplication = onInit.mock.lastCall![0];

            await expect.poll(() => app.stage.children[0]?.label).toBe('first');
            await act(async () => rerender(scene('hidden', 'first')));
            await act(async () => rerender(scene('hidden', 'second')));
            await act(async () => rerender(scene('visible', 'second')));
            await expect.poll(() => app.stage.children[0].label).toBe('second');

            expect(app.stage.children[0].visible).toBe(true);
        });

        it('fits a `resizeTo` ref that was resized while hidden', async () =>
        {
            const onInit = vi.fn();

            const Test = ({ width }: { width: number }) =>
            {
                const ref = useRef<HTMLDivElement>(null);

                return <div ref={ref} style={{ width, height: 50 }}><Application resizeTo={ref} onInit={onInit} /></div>;
            };

            const scene = (mode: Mode, width: number) => <Activity mode={mode}><Test width={width} /></Activity>;
            const { rerender } = await act(async () => render(scene('visible', 100)));

            await expect.poll(() => onInit.mock.calls.length).toBe(1);

            const app: PixiApplication = onInit.mock.lastCall![0];

            await expect.poll(() => app.screen.width).toBe(100);
            await act(async () => rerender(scene('hidden', 100)));
            await act(async () => rerender(scene('visible', 200)));
            await expect.poll(() => app.screen.width).toBe(200);
        });

        it('creates an initially hidden application once it\'s shown', async () =>
        {
            const onInit = vi.fn();
            const scene = (mode: Mode) => <Activity mode={mode}><Application onInit={onInit} /></Activity>;
            const { container, rerender } = await act(async () => render(scene('hidden')));

            await expect.poll(() => !!container.querySelector('canvas')).toBe(true);
            expect(roots.size).toBe(0);

            await act(async () => rerender(scene('visible')));
            await expect.poll(() => onInit.mock.calls.length).toBe(1);
            expect(roots.size).toBe(1);
        });

        it('destroys an application that\'s removed while hidden', async () =>
        {
            const onInit = vi.fn();
            const ref = createRef<ApplicationRef>();
            const scene = (mode: Mode) => <Activity mode={mode}><Application ref={ref} onInit={onInit} /></Activity>;
            const { rerender } = await act(async () => render(scene('visible')));

            await expect.poll(() => onInit.mock.calls.length).toBe(1);

            const app: PixiApplication = onInit.mock.lastCall![0];

            await act(async () => rerender(scene('hidden')));
            expect(ref.current === null).toBe(true);
            expect(!!app.renderer).toBe(true);

            await act(async () => rerender(null));
            await expect.poll(() => roots.size).toBe(0);
            expect(!!app.renderer).toBe(false);
        });
    });

    it('hides and shows part of an application\'s scene', async () =>
    {
        const onInit = vi.fn();
        const scene = (mode: Mode) => (
            <Application width={20} height={20} onInit={onInit}>
                <Activity mode={mode}><pixiGraphics label="square" draw={drawSquare} /></Activity>
            </Application>
        );
        const { rerender, unmount } = await act(async () => render(scene('visible')));

        await expect.poll(() => onInit.mock.calls.length).toBe(1);

        const app: PixiApplication = onInit.mock.lastCall![0];
        const canvas = app.canvas;
        const renderer = app.renderer;
        const destroy = vi.spyOn(app, 'destroy');

        await expect.poll(() => drawnColor(app)).toBe(RED);
        await act(async () => rerender(scene('hidden')));
        await expect.poll(() => drawnColor(app)).toBe(BLACK);
        await act(async () => rerender(scene('visible')));
        await expect.poll(() => drawnColor(app)).toBe(RED);
        expect(app.renderer).toBe(renderer);
        expect(app.canvas).toBe(canvas);
        expect(onInit).toHaveBeenCalledTimes(1);
        expect(destroy).not.toHaveBeenCalled();

        await act(async () => unmount());
        await expect.poll(() => roots.size).toBe(0);
        expect(destroy).toHaveBeenCalledTimes(1);
    });

    it('works in a root made with `createRoot`', async () =>
    {
        const canvas = document.body.appendChild(document.createElement('canvas'));
        const otherCanvas = document.createElement('canvas');
        const root = createRoot(canvas);
        let receivedApp: PixiApplication | undefined;

        const Test = () =>
        {
            receivedApp = useApplication().app;

            return <pixiGraphics label="square" draw={drawSquare} />;
        };

        const scene = (mode: Mode) => <Activity mode={mode}><Test /></Activity>;
        const app: PixiApplication = await act(() => root.render(scene('visible'), {
            width: 20,
            height: 20,
            canvas: otherCanvas,
            view: otherCanvas,
        }));

        expect(app.canvas).toBe(canvas);

        await expect.poll(() => drawnColor(app)).toBe(RED);
        expect(receivedApp === app).toBe(true);
        await act(() => root.render(scene('hidden'), {}));
        await expect.poll(() => drawnColor(app)).toBe(BLACK);
        await act(() => root.render(scene('visible'), {}));
        await expect.poll(() => drawnColor(app)).toBe(RED);

        await act(async () => root.internalState.unmount());
        await expect.poll(() => roots.size).toBe(0);
        expect(canvas.isConnected).toBe(true);
        canvas.remove();
    });
});

describe('Suspense', () =>
{
    it('fits a `resizeTo` element that was resized while hidden', async () =>
    {
        const onInit = vi.fn();
        const target = document.createElement('div');

        target.style.cssText = 'width: 100px; height: 50px';
        document.body.append(target);

        const scene = (suspended: boolean) => (
            <Suspense fallback={null}>
                <Application resizeTo={target} onInit={onInit} />
                <Suspend suspended={suspended} />
            </Suspense>
        );

        // StrictMode also runs passive effects again when showing the tree, which Suspense alone doesn't
        configure({ reactStrictMode: false });

        try
        {
            const { rerender } = await act(async () => render(scene(false)));

            await expect.poll(() => onInit.mock.calls.length).toBe(1);

            const app: PixiApplication = onInit.mock.lastCall![0];

            await expect.poll(() => app.screen.width).toBe(100);
            await act(async () => rerender(scene(true)));
            target.style.width = '200px';
            await act(async () => rerender(scene(false)));
            await expect.poll(() => app.screen.width).toBe(200);
        }
        finally
        {
            configure({ reactStrictMode: true });
            target.remove();
        }
    });

    it('keeps the application while it\'s hidden, and destroys it if it\'s removed then', async () =>
    {
        const onInit = vi.fn();
        const scene = (suspended: boolean) => (
            <Suspense fallback={null}>
                <Application onInit={onInit} />
                <Suspend suspended={suspended} />
            </Suspense>
        );
        const { rerender } = await act(async () => render(scene(false)));

        await expect.poll(() => onInit.mock.calls.length).toBe(1);

        const app: PixiApplication = onInit.mock.lastCall![0];

        await act(async () => rerender(scene(true)));
        expect(!!app.renderer).toBe(true);

        await act(async () => rerender(null));
        await expect.poll(() => roots.size).toBe(0);
        expect(!!app.renderer).toBe(false);
    });
});
