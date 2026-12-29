import { type Geometry, type Shader } from 'pixi.js';
import { expectTypeOf, it } from 'vitest';
import { type PixiElements } from '../../../src/typedefs/PixiElements';

it('accepts geometry and shader subclasses beyond the Mesh defaults', () =>
{
    type MeshProps = PixiElements['pixiMesh'];

    expectTypeOf<Geometry>().toMatchTypeOf<NonNullable<MeshProps['geometry']>>();
    expectTypeOf<Shader>().toMatchTypeOf<NonNullable<MeshProps['shader']>>();
});
