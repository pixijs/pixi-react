import { type GraphicsContext, type Texture } from 'pixi.js';
import { type ConstructorOverrides } from './ConstructorOverrides';

type ConstructorOptionExcludes = GraphicsContext | Texture;
type ConstructorOverride<T> = Extract<ConstructorOverrides, { 0: T }>;

/**
 * Override deprecated constructor overloads when needed.
 * Test for an absent override directly. With strictNullChecks off, even unknown
 * can extend an options type whose properties are all optional.
 * @see https://github.com/pixijs/pixi-react/issues/500
 */
export type ConstructorOptions<T extends new (...args: any[]) => any> =
    [ConstructorOverride<T>] extends [never]
        ? NonNullable<Exclude<ConstructorParameters<T>[0], ConstructorOptionExcludes>>
        : ConstructorOverride<T>[1];
