import { build } from 'esbuild';
import path from 'node:path';
import esbuild from 'rollup-plugin-esbuild';
import injectProcessEnv from 'rollup-plugin-inject-process-env';
import peerDepsExternalPlugin from 'rollup-plugin-peer-deps-external';
import sourcemaps from 'rollup-plugin-sourcemaps';
import repo from './package.json' with { type: 'json' };
import commonjs from '@rollup/plugin-commonjs';
import json from '@rollup/plugin-json';
import resolve from '@rollup/plugin-node-resolve';

const moduleTarget = 'es2020';
const paths = {
    distributable: path.join(process.cwd(), 'dist'),
    library: path.join(process.cwd(), 'lib'),
    source: path.join(process.cwd(), 'src'),
};

const {
    dependencies = {},
} = repo;

/**
 * Inlines each `react-reconciler` entry into one minified module, as React Three Fiber does. Both the development and
 * the production reconciler stay in it, and `NODE_ENV` picks one in the app.
 */
const inlineReconciler = {
    name: 'inline-reconciler',
    async load(id)
    {
        if (!(/node_modules[\\/]react-reconciler[\\/]\w+\.js$/).test(id))
        {
            return null;
        }

        const { outputFiles: [{ text }] } = await build({
            bundle: true,
            entryPoints: [id],
            external: ['react', 'scheduler'],
            format: 'cjs',
            minify: true,
            // The browser platform would replace `NODE_ENV` with "production"
            platform: 'neutral',
            target: moduleTarget,
            write: false,
        });

        return text;
    },
};

const plugins = ({ env, esmExternals = false } = {}) => [
    // `dist` is one file already, with `NODE_ENV` set
    ...(env ? [] : [inlineReconciler]),
    json(),
    esbuild({ target: moduleTarget, minify: env === 'production' }),
    sourcemaps(),
    commonjs({ esmExternals }),
    ...(env ? [injectProcessEnv({
        NODE_ENV: env
    })] : []),
    resolve({
        browser: true,
        preferBuiltins: false,
    }),
    peerDepsExternalPlugin(),
];

/**
 * Escapes the `RegExp` special characters.
 * @param {string} str
 */
function escapeRegExp(str)
{
    return str.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&');
}

/**
 * Convert the name of a package to a `RegExp` that matches the package's export names.
 * @param {string} packageName
 */
function convertPackageNameToRegExp(packageName)
{
    return new RegExp(`^${escapeRegExp(packageName)}(/.+)?$`);
}

// `react-reconciler` is a dev dependency, so it isn't external and ends up in the build
const external = ({ bundleDeps = false } = {}) => (bundleDeps ? [] : Object.keys(dependencies).map(convertPackageNameToRegExp));

/**
 * Bundled packages go in `vendor`: a bare import in `lib` would resolve to a `node_modules` folder there before the app's.
 * @param {string} extension
 */
const libraryFileNames = (extension) => ({ name }) => `${name.replaceAll('node_modules', 'vendor')}.${extension}`;

/** Bundled packages are minified, so their source maps would only add to the download. */
const omitVendorSourcemaps = {
    name: 'omit-vendor-sourcemaps',
    generateBundle(_options, bundle)
    {
        for (const [fileName, output] of Object.entries(bundle))
        {
            if (output.type !== 'chunk' || !fileName.startsWith('vendor/'))
            {
                continue;
            }

            output.code = output.code.replace(/\n\/\/# sourceMappingURL=.*\n?$/, '\n');
            delete bundle[output.sourcemapFileName];
        }
    },
};

const targets = {
    lib: {
        path: paths.library,
        entryFileNames: libraryFileNames,
        env: undefined,
        external: external(),
        preserveModules: true,
        esmExternals: false,
    },
    'dist-dev': {
        path: paths.distributable,
        entryFileNames: (extension) => `pixi-react.${extension}`,
        env: 'development',
        external: external({ bundleDeps: true }),
        preserveModules: false,
        esmExternals: true,
    },
    'dist-prod': {
        path: paths.distributable,
        entryFileNames: (extension) => `pixi-react.min.${extension}`,
        env: 'production',
        external: external({ bundleDeps: true }),
        preserveModules: false,
        esmExternals: true,
    },
};

const builds = ['lib', 'dist-dev', 'dist-prod'].map((target) =>
    ({
        input: 'src/index.ts',
        output: [
            {
                dir: targets[target].path,
                entryFileNames: targets[target].entryFileNames('js'),
                exports: 'named',
                format: 'cjs',
                preserveModules: targets[target].preserveModules,
                preserveModulesRoot: paths.source,
                plugins: [omitVendorSourcemaps],
                sourcemap: true,
            },
            {
                dir: targets[target].path,
                entryFileNames: targets[target].entryFileNames('mjs'),
                exports: 'named',
                format: 'esm',
                preserveModules: targets[target].preserveModules,
                preserveModulesRoot: paths.source,
                plugins: [omitVendorSourcemaps],
                sourcemap: true,
            },
        ],
        plugins: plugins({ env: targets[target].env, esmExternals: targets[target].esmExternals }),
        external: targets[target].external,
        treeshake: false
    }));

// `@pixi/react/3d`: ESM only, like `@pixi/3d`. Its modules land beside the main entry's in `lib`,
// so both entries share the same internal state.
builds.push({
    input: 'src/3d/index.ts',
    output: {
        dir: paths.library,
        entryFileNames: libraryFileNames('mjs'),
        exports: 'named',
        format: 'esm',
        preserveModules: true,
        preserveModulesRoot: paths.source,
        plugins: [omitVendorSourcemaps],
        sourcemap: true,
    },
    plugins: plugins(),
    external: targets.lib.external,
    treeshake: false,
});

export default builds;
