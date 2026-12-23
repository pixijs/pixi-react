import {
    AlphaFilter,
    Application,
    Container,
    type Filter,
} from 'pixi.js';
import {
    createRef,
    StrictMode,
    Suspense,
    use,
    useEffect,
    useInsertionEffect,
    useLayoutEffect,
    useState,
} from 'react';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ContextProvider } from '../../../src/components/Context';
import { applyProps } from '../../../src/helpers/applyProps';
import { extend } from '../../../src/helpers/extend';
import { useTick } from '../../../src/hooks/useTick';
import { createTestRoot } from '../../utils/createTestRoot';
import { Activity } from '../../utils/reactFeatures';

extend({ AlphaFilter, Container });

type Mode = 'hidden' | 'visible';

const never = new Promise<void>(() => { /* noop */ });

/** Logs `I`, `L` and `P` for its insertion, layout and passive effects: `+` on setup, `-` on cleanup. */
function Effects({ log }: { log: string[] })
{
    useInsertionEffect(() =>
    {
        log.push('I+');

        return () => { log.push('I-'); };
    }, [log]);
    useLayoutEffect(() =>
    {
        log.push('L+');

        return () => { log.push('L-'); };
    }, [log]);
    useEffect(() =>
    {
        log.push('P+');

        return () => { log.push('P-'); };
    }, [log]);

    return <pixiContainer label="effects" />;
}

function Suspend({ until }: { until: Promise<unknown> | null })
{
    if (until)
    {
        use(until);
    }

    return null;
}

/** Hides its children with Suspense rather than Activity. */
function SuspenseBoundary({ mode, children }: { mode: Mode, children: React.ReactNode })
{
    return (
        <Suspense fallback={null}>
            {children}
            <Suspend until={mode === 'hidden' ? never : null} />
        </Suspense>
    );
}

/** Runs `step` and returns what it logged. */
function during(log: string[], step: () => void)
{
    log.length = 0;
    step();

    return log.join('');
}

describe.skipIf(!Activity)('Activity', () =>
{
    describe('effects', () =>
    {
        it('run in order as the tree is hidden, shown and unmounted', () =>
        {
            const log: string[] = [];
            const { render } = createTestRoot();
            const scene = (mode: Mode) => <Activity mode={mode}><Effects log={log} /></Activity>;

            expect(during(log, () => render(scene('visible')))).toBe('I+L+P+');
            expect(during(log, () => render(scene('hidden')))).toBe('L-P-');
            expect(during(log, () => render(scene('visible')))).toBe('L+P+');
            expect(during(log, () => render(null))).toBe('I-L-P-');
        });

        it('clean up when the tree is removed while hidden', async () =>
        {
            const log: string[] = [];
            const { find, render } = createTestRoot();

            log.length = 0;
            render(<Activity mode="hidden"><Effects log={log} /></Activity>);
            // React renders hidden trees at a lower priority
            await expect.poll(() => !!find('effects')).toBe(true);

            expect(log.join('')).toBe('I+');
            expect(during(log, () => render(null))).toBe('I-');
        });

        it('are replayed by StrictMode, except insertion effects', () =>
        {
            const log: string[] = [];
            const { render } = createTestRoot();
            const scene = (mode: Mode) => <StrictMode><Activity mode={mode}><Effects log={log} /></Activity></StrictMode>;

            expect(during(log, () => render(scene('visible')))).toBe('I+L+P+L-P-L+P+');
            expect(during(log, () => render(scene('hidden')))).toBe('L-P-');
            expect(during(log, () => render(scene('visible')))).toMatch(/^L\+P\+/);
            expect(during(log, () => render(null))).toBe('I-L-P-');
        });
    });

    it('renders an initially hidden tree without showing it', async () =>
    {
        const ref = createRef<Container>();
        const { find, render } = createTestRoot();
        const scene = (mode: Mode) => (
            <Activity mode={mode}>
                <pixiContainer ref={ref} label="node"><pixiContainer label="child" /></pixiContainer>
            </Activity>
        );

        render(scene('hidden'));
        await expect.poll(() => !!find('node')).toBe(true);

        const node = find('node');

        expect(node.visible).toBe(false);
        expect(ref.current === null).toBe(true);

        render(scene('visible'));

        expect(find('node') === node).toBe(true);
        expect(ref.current === node).toBe(true);
        expect(node.visible).toBe(true);
        expect(find('child').visible).toBe(true);
    });

    it('destroys a tree removed while hidden', () =>
    {
        const { find, render, stage } = createTestRoot();

        render(<Activity><pixiContainer label="node" /></Activity>);

        const node = find('node');

        render(<Activity mode="hidden"><pixiContainer label="node" /></Activity>);

        expect(node.destroyed).toBe(false);

        render(null);

        expect(node.destroyed).toBe(true);
        expect(stage.children).toHaveLength(0);
    });

    it('stops `useTick` callbacks while hidden', () =>
    {
        const ticker = { add: vi.fn(), remove: vi.fn() };
        const callback = vi.fn();
        const application = { app: Object.assign(new Application(), { ticker }), isInitialised: true } as any;
        const { render } = createTestRoot();

        function Test()
        {
            useTick(callback);

            return null;
        }

        const scene = (mode: Mode) => (
            <ContextProvider value={application}><Activity mode={mode}><Test /></Activity></ContextProvider>
        );

        render(scene('visible'));
        expect([ticker.add.mock.calls.length, ticker.remove.mock.calls.length]).toEqual([1, 0]);

        render(scene('hidden'));
        expect([ticker.add.mock.calls.length, ticker.remove.mock.calls.length]).toEqual([1, 1]);

        render(scene('visible'));
        expect([ticker.add.mock.calls.length, ticker.remove.mock.calls.length]).toEqual([2, 1]);
    });

    it('keeps event handlers, including ones changed while hidden', async () =>
    {
        const first = vi.fn();
        const second = vi.fn();
        const { find, render } = createTestRoot();
        const scene = (mode: Mode, onPointerTap: () => void) => (
            <Activity mode={mode}><pixiContainer label="node" onPointerTap={onPointerTap} /></Activity>
        );

        render(scene('visible', first));
        render(scene('hidden', first));
        render(scene('hidden', second));
        await expect.poll(() => find('node').onpointertap === second).toBe(true);
        render(scene('visible', second));

        expect(find('node').onpointertap === second).toBe(true);
    });

    describe('nested', () =>
    {
        const scene = (outer: Mode, inner: Mode) => (
            <Activity mode={outer}>
                <pixiContainer label="outer" />
                <Activity mode={inner}><pixiContainer label="inner" /></Activity>
            </Activity>
        );

        it('keeps the inner tree hidden when only the outer one is shown', () =>
        {
            const { find, render } = createTestRoot();

            render(scene('visible', 'visible'));
            render(scene('visible', 'hidden'));
            render(scene('hidden', 'hidden'));
            render(scene('visible', 'hidden'));

            expect([find('outer').visible, find('inner').visible]).toEqual([true, false]);

            render(scene('visible', 'visible'));

            expect([find('outer').visible, find('inner').visible]).toEqual([true, true]);
        });

        it('keeps the inner tree hidden when it is shown inside a hidden one', async () =>
        {
            const { find, render } = createTestRoot();

            render(scene('visible', 'hidden'));
            await expect.poll(() => !!find('inner')).toBe(true);
            render(scene('hidden', 'hidden'));
            render(scene('hidden', 'visible'));
            await new Promise((resolve) => setTimeout(resolve, 100));

            expect([find('outer').visible, find('inner').visible]).toEqual([false, false]);

            render(scene('visible', 'visible'));

            expect([find('outer').visible, find('inner').visible]).toEqual([true, true]);
        });
    });
});

describe.each([
    ['Activity', Activity],
    ['Suspense', SuspenseBoundary],
])('visibility under %s', (_name, Boundary) =>
{
    if (!Boundary)
    {
        it.skip('needs React 19.2');

        return;
    }

    it.each([
        [undefined, true],
        [true, true],
        [false, false],
    ])('restores a node with `visible={%s}`', (visible, expected) =>
    {
        const { find, render } = createTestRoot();
        const props = visible === undefined ? {} : { visible };
        const scene = (mode: Mode) => <Boundary mode={mode}><pixiContainer label="node" {...props} /></Boundary>;

        render(scene('visible'));
        expect(find('node').visible).toBe(expected);
        render(scene('hidden'));
        expect(find('node').visible).toBe(false);
        render(scene('visible'));
        expect(find('node').visible).toBe(expected);
    });

    it.each([
        [false, true, true],
        [true, false, false],
        [false, undefined, true],
    ])('applies a `visible` change from %s to %s once shown', async (initial, next, expected) =>
    {
        const { find, render } = createTestRoot();
        const scene = (mode: Mode, visible?: boolean) => (
            <Boundary mode={mode}>
                <pixiContainer label="node" {...(visible === undefined ? {} : { visible })} />
            </Boundary>
        );

        render(scene('visible', initial));
        render(scene('hidden', initial));
        render(scene('hidden', next));
        expect(find('node').visible).toBe(false);
        render(scene('visible', next));
        expect(find('node').visible).toBe(expected);
    });

    it('restores visibility set through a ref', () =>
    {
        const { find, render } = createTestRoot();
        const scene = (mode: Mode) => <Boundary mode={mode}><pixiContainer label="node" /></Boundary>;

        render(scene('visible'));
        find('node').visible = false;
        render(scene('hidden'));
        render(scene('visible'));

        expect(find('node').visible).toBe(false);
    });

    it('does not reveal a node through `applyProps`', () =>
    {
        const { find, render } = createTestRoot();
        const scene = (mode: Mode) => <Boundary mode={mode}><pixiContainer label="node" visible={false} /></Boundary>;

        render(scene('visible'));
        render(scene('hidden'));
        applyProps(find('node') as any, { visible: true });
        expect(find('node').visible).toBe(false);
        render(scene('visible'));
        expect(find('node').visible).toBe(true);
    });

    it.each([
        [undefined, true],
        [false, false],
    ])('restores a filter with `enabled={%s}`', (enabled, expected) =>
    {
        const { render, stage } = createTestRoot();
        const props = enabled === undefined ? {} : { enabled };
        const scene = (mode: Mode) => (
            <pixiContainer><Boundary mode={mode}><pixiAlphaFilter alpha={1} {...props} /></Boundary></pixiContainer>
        );
        const filter = () => (stage.children[0].filters as Filter[])[0];

        render(scene('visible'));
        expect(filter().enabled).toBe(expected);
        render(scene('hidden'));
        expect(filter().enabled).toBe(false);
        render(scene('visible'));
        expect(filter().enabled).toBe(expected);
    });
});

describe('Suspense', () =>
{
    it('runs insertion effect cleanups when the tree is removed while hidden', () =>
    {
        const log: string[] = [];
        const { render } = createTestRoot();
        const scene = (mode: Mode) => <SuspenseBoundary mode={mode}><Effects log={log} /></SuspenseBoundary>;

        expect(during(log, () => render(scene('visible')))).toBe('I+L+P+');
        expect(during(log, () => render(scene('hidden')))).toBe('L-');
        expect(during(log, () => render(null))).toBe('I-P-');
    });

    it('does not reveal nodes that Activity still hides', async () =>
    {
        let setSuspended!: (suspended: boolean) => void;

        function Test()
        {
            const [suspended, set] = useState(false);

            setSuspended = set;

            return (
                <SuspenseBoundary mode={suspended ? 'hidden' : 'visible'}><pixiContainer label="node" /></SuspenseBoundary>
            );
        }

        const { find, render } = createTestRoot();
        const scene = (mode: Mode) => <Activity mode={mode}><Test /></Activity>;

        if (!Activity) return;

        render(scene('visible'));
        setSuspended(true);
        await expect.poll(() => find('node').visible).toBe(false);
        render(scene('hidden'));
        setSuspended(false);
        await new Promise((resolve) => setTimeout(resolve, 100));
        expect(find('node').visible).toBe(false);
        render(scene('visible'));
        expect(find('node').visible).toBe(true);
    });
});
