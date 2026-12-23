import { Container } from 'pixi.js';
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
});
