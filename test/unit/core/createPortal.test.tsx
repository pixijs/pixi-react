import {
    AlphaFilter,
    BlurFilter,
    Container,
    Sprite,
} from 'pixi.js';
import {
    createContext,
    StrictMode,
    Suspense,
    use,
    useContext,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    Camera3D,
    Container3D,
    View3D,
} from '@pixi/3d';
import { createPortal } from '../../../src/core/createPortal';
import { reconciler } from '../../../src/core/reconciler';
import { extend } from '../../../src/helpers/extend';
import { prepareInstance } from '../../../src/helpers/prepareInstance';
import '../../../src/3d';

extend({ AlphaFilter, Camera3D, Container, Container3D, Sprite, View3D });

// What any root reported; the tests expect none
const errors: unknown[] = [];

/** Renders elements into a stage through the real reconciler. */
function createTestRoot()
{
    const onError = (error: unknown) => errors.push(error);
    const stage = prepareInstance(new Container()) as unknown as Container;
    const root = (reconciler as any).createContainer(
        stage, 1, null, false, null, '', onError, onError, onError, null,
    );

    return {
        stage,
        render(element: any)
        {
            (reconciler as any).updateContainerSync(element, root, null, null);
            (reconciler as any).flushSyncWork();
        },
    };
}

const labels = (node: { children: { label: string | null }[] }) => node.children.map((child) => child.label);

describe('createPortal', () =>
{
    afterEach(() =>
    {
        vi.restoreAllMocks();
        expect(errors.splice(0)).toEqual([]);
    });

    it('renders into a container React did not create, and leaves its other children alone', () =>
    {
        const { stage, render } = createTestRoot();
        const target = new Container();
        const own = target.addChild(new Container({ label: 'own' }));

        render(<pixiContainer label="parent">{createPortal(<pixiContainer label="a" />, target)}</pixiContainer>);
        expect(labels(stage)).toEqual(['parent']);
        expect(labels(stage.children[0])).toEqual([]);
        expect(labels(target)).toEqual(['own', 'a']);

        const child = target.children[1];

        render(<pixiContainer label="parent">{createPortal(<pixiContainer label="b" />, target)}</pixiContainer>);
        expect(target.children[1]).toBe(child);
        expect(labels(target)).toEqual(['own', 'b']);

        render(null);
        expect(target.children).toEqual([own]);
        expect(child.destroyed).toBe(true);
        expect(target.destroyed).toBe(false);
    });

    it('keeps keyed children in React order', () =>
    {
        const { render } = createTestRoot();
        const target = new Container();
        const list = (keys: string[]) => createPortal(keys.map((key) => <pixiContainer key={key} label={key} />), target);

        render(list(['a', 'b', 'c']));
        render(list(['c', 'd', 'a']));
        expect(labels(target)).toEqual(['c', 'd', 'a']);
    });

    it('does not affect the order of its siblings', () =>
    {
        const { stage, render } = createTestRoot();
        const target = new Container();
        const scene = (first: boolean) => (
            <>
                {first && <pixiContainer label="first" />}
                {createPortal(<pixiContainer label="portaled" />, target)}
                <pixiContainer label="last" />
            </>
        );

        render(scene(false));
        render(scene(true));
        expect(labels(stage)).toEqual(['first', 'last']);
        expect(labels(target)).toEqual(['portaled']);
    });

    it('adds filter elements to the container\'s own filters', () =>
    {
        const { render } = createTestRoot();
        const own = new BlurFilter();
        const target = new Container({ filters: [own] });

        render(createPortal(<pixiAlphaFilter alpha={0.5} />, target));
        expect(target.filters).toHaveLength(2);
        expect(target.filters![0]).toBe(own);
        expect(target.filters![1]).toBeInstanceOf(AlphaFilter);

        render(null);
        expect(target.filters).toEqual([own]);
    });

    it('lets two portals share a container', () =>
    {
        const { render } = createTestRoot();
        const target = new Container();
        const scene = (both: boolean) => (
            <>
                {createPortal(<><pixiAlphaFilter alpha={1} /><pixiContainer label="a" /></>, target)}
                {both && createPortal(<><pixiAlphaFilter alpha={1} /><pixiContainer label="b" /></>, target)}
            </>
        );

        render(scene(true));
        expect(labels(target)).toEqual(['a', 'b']);
        expect(target.filters).toHaveLength(2);

        render(scene(false));
        expect(labels(target)).toEqual(['a']);
        expect(target.filters).toHaveLength(1);
    });

    it('renders into another element', () =>
    {
        const { stage, render } = createTestRoot();

        function Scene()
        {
            const [target, setTarget] = useState<Container | null>(null);

            return (
                <>
                    <pixiContainer ref={setTarget as any} label="target"><pixiAlphaFilter alpha={1} /></pixiContainer>
                    {target && createPortal(<><pixiAlphaFilter alpha={1} /><pixiContainer label="child" /></>, target)}
                </>
            );
        }

        render(<Scene />);
        expect(labels(stage)).toEqual(['target']);
        expect(labels(stage.children[0])).toEqual(['child']);
        expect(stage.children[0].filters).toHaveLength(2);

        render(null);
        expect(stage.children).toHaveLength(0);
    });

    it('moves to a new container', () =>
    {
        const { render } = createTestRoot();
        const first = new Container();
        const second = new Container();

        render(createPortal(<pixiContainer label="child" />, first));
        render(createPortal(<pixiContainer label="child" />, second));
        expect(first.children).toHaveLength(0);
        expect(labels(second)).toEqual(['child']);
    });

    it('passes context to its children', () =>
    {
        const { render } = createTestRoot();
        const target = new Container();
        const Label = createContext('default');
        const Child = () => <pixiContainer label={useContext(Label)} />;

        render(<Label.Provider value="provided">{createPortal(<Child />, target)}</Label.Provider>);
        expect(labels(target)).toEqual(['provided']);
    });

    it('leaves one set of children under StrictMode, with a container a component owns', () =>
    {
        const { render } = createTestRoot();
        const targets = new Set<Container>();

        function Owner()
        {
            const [target] = useState(() => new Container());
            const child = useRef<Container>(null);

            useLayoutEffect(() =>
            {
                expect(child.current).toBe(target.children[0]);
                targets.add(target);
            });

            return createPortal(<><pixiAlphaFilter alpha={1} /><pixiContainer ref={child as any} label="child" /></>, target);
        }

        render(<StrictMode><Owner /></StrictMode>);
        expect(targets.size).toBe(1);

        const [target] = targets;

        expect(labels(target)).toEqual(['child']);
        expect(target.filters).toHaveLength(1);

        render(null);
        expect(target.children).toHaveLength(0);
    });

    it('hides its children while a Suspense boundary around it waits', async () =>
    {
        const { stage, render } = createTestRoot();
        const target = new Container();
        let resolve!: () => void;
        const promise = new Promise<void>((done) => { resolve = done; });
        const Waits = () =>
        {
            use(promise);

            return <pixiContainer label="ready" />;
        };
        const scene = (waiting: boolean) => (
            <Suspense fallback={<pixiContainer label="fallback" />}>
                {createPortal(<pixiContainer label="child" />, target)}
                {waiting && <Waits />}
            </Suspense>
        );

        render(scene(false));
        render(scene(true));
        expect(labels(stage)).toEqual(['fallback']);
        expect(target.children[0].visible).toBe(false);

        resolve();
        await vi.waitFor(() => expect(labels(stage)).toEqual(['ready']));
        expect(target.children[0].visible).toBe(true);
    });

    it.each([false, true])('unmounts after the app destroyed the container (children: %s)', (children) =>
    {
        const { stage, render } = createTestRoot();
        const target = new Container({ filters: [new BlurFilter()] });
        const scene = (portal: boolean) => (
            <>
                <pixiContainer label="sibling" />
                {portal && createPortal(
                    <><pixiAlphaFilter alpha={1} /><pixiAlphaFilter alpha={1} /><pixiSprite label="child" /></>, target,
                )}
            </>
        );

        render(scene(true));

        const child = target.children[0];

        target.destroy({ children });
        render(scene(false));
        expect(child.destroyed).toBe(true);
        expect(labels(stage)).toEqual(['sibling']);
    });

    it('ignores a filter added after the app destroyed the container', () =>
    {
        const { stage, render } = createTestRoot();
        const target = new Container();
        const scene = (filter: boolean) => (
            <>
                <pixiContainer label="sibling" />
                {createPortal(filter && <pixiAlphaFilter alpha={1} />, target)}
            </>
        );

        render(scene(false));
        target.destroy();
        render(scene(true));
        render(null);
        render(scene(false));
        expect(labels(stage)).toEqual(['sibling']);
    });

    it('unmounts after React removed the element it renders into', () =>
    {
        const { stage, render } = createTestRoot();

        function Scene({ target: hasTarget }: { target: boolean })
        {
            const [target, setTarget] = useState<Container | null>(null);

            return (
                <>
                    <pixiContainer label="sibling" />
                    {hasTarget && <pixiContainer ref={setTarget as any}><pixiAlphaFilter alpha={1} /></pixiContainer>}
                    {target && createPortal(<><pixiAlphaFilter alpha={1} /><pixiContainer /></>, target)}
                </>
            );
        }

        render(<Scene target />);
        render(<Scene target={false} />);
        expect(labels(stage)).toEqual(['sibling']);
    });

    it('keeps filters the app sets while the portal is mounted, and after', () =>
    {
        const { render } = createTestRoot();
        const target = new Container({ filters: [new BlurFilter()] });
        const own = new BlurFilter();
        const portal = (filter: boolean) => createPortal(filter && <pixiAlphaFilter alpha={1} />, target);

        render(portal(false));
        target.filters = [own];
        render(portal(true));
        expect(target.filters).toEqual([own, expect.any(AlphaFilter)]);

        const last = new BlurFilter();

        target.filters = [...target.filters!, last];
        render(null);
        expect(target.filters).toEqual([own, last]);

        target.filters = [last];
        render(portal(true));
        expect(target.filters).toEqual([last, expect.any(AlphaFilter)]);
    });

    it('inserts children after the app removed others', () =>
    {
        const { render } = createTestRoot();
        const target = new Container();
        const list = (keys: string[]) => createPortal(keys.map((key) => <pixiContainer key={key} label={key} />), target);

        render(list(['a', 'b']));
        target.removeChild(target.children[0]);
        render(list(['c', 'a', 'b']));
        expect(labels(target)).toEqual(['c', 'b']);

        target.removeChildren();
        render(list(['d', 'c', 'a', 'b']));
        expect(labels(target)).toEqual(['d']);
    });

    it('gives the app\'s view its camera back when a portaled one is removed', () =>
    {
        const { render } = createTestRoot();
        const own = new Camera3D();
        const view = new View3D({ camera: own });
        const node = view.root.addChild(new Container3D());
        const use3D = (camera: any) =>
        {
            if (camera) view.camera = camera;
        };

        const portal = (child: boolean) => createPortal(<><pixiCamera3D ref={use3D} />{child && <pixiContainer3D />}</>, node);

        render(portal(false));
        render(portal(true));
        expect(view.camera).not.toBe(own);

        render(null);
        expect(view.camera).toBe(own);
    });

    it('gives the app\'s view back the camera the app last set', () =>
    {
        const { render } = createTestRoot();
        const view = new View3D();
        const own = new Camera3D();
        const last = <pixiContainer3D key="last" />;
        const use3D = (camera: any) =>
        {
            if (camera) view.camera = camera;
        };

        render(createPortal([last], view));
        view.camera = own;
        render(createPortal([<pixiCamera3D key="camera" ref={use3D} />, last], view));
        expect(view.camera).not.toBe(own);

        render(null);
        expect(view.camera).toBe(own);
    });

    it('keeps the `camera` prop on a React view\'s own camera after the app sets another', () =>
    {
        const { stage, render } = createTestRoot();
        const scene = (z: number, ...keys: string[]) => render(
            <pixiView3D camera={{ 'position-z': z } as any}>{keys.map((key) => <pixiContainer3D key={key} />)}</pixiView3D>,
        );

        scene(5, 'a');

        const view = stage.children[0] as unknown as View3D;
        const own = view.camera;
        const other = new Camera3D();

        view.camera = other;
        scene(7, 'a', 'b');
        expect(own.position.z).toBe(7);
        expect(other.position.z).not.toBe(7);
    });

    it('renders into a view the app destroyed', () =>
    {
        const { render } = createTestRoot();
        const view = new View3D();

        render(createPortal(<pixiContainer3D key="a" />, view));
        view.destroy();
        render(createPortal([<pixiContainer3D key="b" />, <pixiContainer3D key="a" />], view));
        render(null);
    });

    it('keeps its filters when the `filters` prop of the element it renders into changes', () =>
    {
        const { stage, render } = createTestRoot();

        function Scene()
        {
            const [target, setTarget] = useState<Container | null>(null);

            return (
                <>
                    <pixiContainer ref={setTarget as any} filters={[new BlurFilter()]} />
                    {target && createPortal(<pixiAlphaFilter alpha={1} />, target)}
                </>
            );
        }

        render(<Scene />);
        render(<Scene />);
        expect(stage.children[0].filters).toEqual([expect.any(BlurFilter), expect.any(AlphaFilter)]);
    });

    it('renders 3D elements into a 3D node or a view', () =>
    {
        const { stage, render } = createTestRoot();
        const node = new Container3D();
        const view = new View3D();

        render(
            <>
                {createPortal(<pixiContainer3D label="in node" />, node)}
                {createPortal(<><pixiAlphaFilter alpha={1} /><pixiContainer3D label="in view" /></>, view)}
            </>,
        );
        expect(stage.children).toHaveLength(0);
        expect(labels(node)).toEqual(['in node']);
        expect(labels(view.root)).toContain('in view');
        expect(view.filters).toHaveLength(1);

        render(null);
        expect(node.children).toHaveLength(0);
        expect(labels(view.root)).not.toContain('in view');
        expect(view.filters ?? []).toHaveLength(0);
    });

    it('renders 2D elements into a container from inside a 3D scene', () =>
    {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const { render } = createTestRoot();
        const target = new Container();

        render(
            <pixiView3D>
                <pixiContainer3D>{createPortal(<pixiSprite label="ui" />, target)}</pixiContainer3D>
            </pixiView3D>,
        );
        expect(labels(target)).toEqual(['ui']);
        expect(warn).not.toHaveBeenCalled();
    });

    it('sets its key', () =>
    {
        expect(createPortal(null, new Container(), 'a').key).toBe('a');
        expect(createPortal(null, new Container()).key).toBeNull();
    });

    it.each([null, undefined, {}, new AlphaFilter()])('throws for a target that can\'t hold children', (target) =>
    {
        expect(() => createPortal(null, target as any)).toThrow('`createPortal` needs a pixi.js Container');
    });
});
