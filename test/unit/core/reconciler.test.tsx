import { Container } from 'pixi.js';
import {
    startTransition,
    useEffect,
    useLayoutEffect,
    useState,
} from 'react';
import { useFormStatus } from 'react-dom';
import {
    describe,
    expect,
    it,
} from 'vitest';
import { extend } from '../../../src/helpers/extend';
import { createTestRoot } from '../../utils/createTestRoot';
import {
    addTransitionType,
    ViewTransition,
} from '../../utils/reactFeatures';

extend({ Container });

describe('reconciler', () =>
{
    it('supports `useFormStatus`', () =>
    {
        const { find, render } = createTestRoot();

        function Test()
        {
            const { pending } = useFormStatus();

            return <pixiContainer label={pending ? 'pending' : 'idle'} />;
        }

        render(<Test />);

        expect(!!find('idle')).toBe(true);
    });

    it('runs a transition while another is pending', async () =>
    {
        const errors: string[] = [];
        const onError = (event: ErrorEvent) =>
        {
            event.preventDefault();
            errors.push(event.message);
        };
        const { find, render } = createTestRoot();
        let setStep!: (update: (step: number) => number) => void;

        function Test()
        {
            const [step, set] = useState(0);

            setStep = set;

            return <pixiContainer label={`step ${step}`} />;
        }

        window.addEventListener('error', onError);
        render(<Test />);
        startTransition(() => setStep((step) => step + 1));
        startTransition(() => setStep((step) => step + 1));

        await expect.poll(() => !!find('step 2')).toBe(true);
        window.removeEventListener('error', onError);
        expect(errors).toEqual([]);
    });

    describe.skipIf(!ViewTransition)('ViewTransition', () =>
    {
        it('mounts, updates and unmounts its children', async () =>
        {
            const log: string[] = [];
            const { find, render, stage } = createTestRoot();
            let setStep!: (step: number) => void;

            function Test()
            {
                const [step, set] = useState(0);

                setStep = set;
                useLayoutEffect(() =>
                {
                    log.push(`layout ${step}`);
                }, [step]);
                useEffect(() =>
                {
                    log.push(`passive ${step}`);
                }, [step]);

                return step === 0 ? null : (
                    <ViewTransition name="node" update="slide"><pixiContainer label={`step ${step}`} /></ViewTransition>
                );
            }

            render(<Test />);
            startTransition(() => setStep(1));
            await expect.poll(() => !!find('step 1')).toBe(true);

            startTransition(() =>
            {
                addTransitionType('slide');
                setStep(2);
            });
            await expect.poll(() => !!find('step 2')).toBe(true);
            await expect.poll(() => log.join()).toBe('layout 0,passive 0,layout 1,passive 1,layout 2,passive 2');

            startTransition(() => setStep(0));
            await expect.poll(() => stage.children.length).toBe(0);
        });
    });
});
