import { type Text, type TextOptions } from 'pixi.js';
import { expectTypeOf, it } from 'vitest';
import { type ConstructorOptions } from '../../../src/typedefs/ConstructorOptions';

it('uses the options override for Text instead of its deprecated string overload', () =>
{
    expectTypeOf<ConstructorOptions<typeof Text>>().toEqualTypeOf<TextOptions>();
});
