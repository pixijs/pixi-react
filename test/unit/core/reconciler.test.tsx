import { Container } from 'pixi.js';
import {
    startTransition,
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

extend({ Container });

describe('reconciler', () =>
{
    it('supports `useFormStatus`', () =>
    {
        const { find, render } = createTestRoot();

        function Test()
        {
            return <pixiContainer label={useFormStatus()?.pending ? 'pending' : 'idle'} />;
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
});
