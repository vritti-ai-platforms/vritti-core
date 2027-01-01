import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as Repack from '@callstack/repack';
import { ReanimatedPlugin } from '@callstack/repack-plugin-reanimated';
import { envSchema } from './env.schema.mjs';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceRoot = path.resolve(__dirname, '../../');
const quantumUiNative = path.resolve(__dirname, '../../..', 'quantum-ui-native');

// ---------------------------------------------------------------------------
// Env loading
// ---------------------------------------------------------------------------

// Every value comes from Infisical — the app is always started through `infisical run`, so there is
// no file cascade to fall back on and no way for a stale local file to shadow the real value.
const appEnv = process.env.APP_ENV ?? 'development';

// Validate with zod — throws a descriptive error on missing/malformed keys
const env = envSchema.parse({
  APP_ENV: process.env.APP_ENV ?? appEnv,
  DEV_HOST: process.env.DEV_HOST,
  API_BASE_URL: process.env.API_BASE_URL,
  DEPLOYMENTS_API_BASE_URL: process.env.DEPLOYMENTS_API_BASE_URL,
});

// Asset URLs are baked into the dev bundle by publicPath, which is resolved here at bundle time —
// unlike the Module Federation remotes, it cannot be derived from the bundle's own origin at
// runtime. Detecting the LAN address keeps a device build working without configuration; DEV_HOST
// overrides it when the bundle is served from a different machine.
function detectLanHost() {
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family === 'IPv4' && !address.internal) return address.address;
    }
  }
  return 'localhost';
}

const devHost = env.DEV_HOST ?? detectLanHost();

// Passes /core-api/<organization>/… on to core-server at the organization's own address, as the web's dev server does for
// /api. A device can't look up the local address or trust its certificate, but it always reaches this server
function coreServerProxy(coreServerUrl) {
  const { host } = new URL(coreServerUrl);
  const organizationPath = /^\/core-api\/([a-z0-9-]+)(?=\/)/;

  return {
    pathFilter: (pathname) => organizationPath.test(pathname),
    target: coreServerUrl,
    secure: false, // The local certificate is self-signed
    pathRewrite: (requestPath) => requestPath.replace(organizationPath, ''),
    on: {
      proxyReq: (proxyReq, req) => {
        const [, organization] = organizationPath.exec(req.originalUrl ?? req.url);
        proxyReq.setHeader('host', `${organization}.${host}`);
        proxyReq.setHeader('x-forwarded-host', `${organization}.${host}`);
      },
    },
  };
}

// The version of an installed package, for the packages Module Federation can't read one from. Read from its own file, as
// some packages don't export package.json
function installedVersion(name) {
  const folders = [__dirname, workspaceRoot, quantumUiNative].map((root) => path.join(root, 'node_modules', name));
  const folder = folders.find((candidate) => fs.existsSync(path.join(candidate, 'package.json')));
  if (!folder) throw new Error(`${name} is not installed`);
  return JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8')).version;
}

// ---------------------------------------------------------------------------
// react-native-css subpath aliases (hoisted monorepo packages)
// ---------------------------------------------------------------------------

const rnCssRoot = path.dirname(require.resolve('react-native-css/package.json'));
const rnCssAliases = {
  'react-native-css/native-internal': path.join(rnCssRoot, 'dist/commonjs/native-internal/index.js'),
  'react-native-css/utilities': path.join(rnCssRoot, 'dist/commonjs/utilities/index.js'),
  'react-native-css/compiler': path.join(rnCssRoot, 'dist/commonjs/compiler/index.js'),
  'react-native-css/native': path.join(rnCssRoot, 'dist/commonjs/native/index.js'),
};
const rnCssComponentsPath = path.join(rnCssRoot, 'dist/commonjs/components/index.cjs');

// ---------------------------------------------------------------------------
// @vritti/quantum-ui-native subpath aliases → source files
// ---------------------------------------------------------------------------

const componentDirs = fs
  .readdirSync(path.join(quantumUiNative, 'lib/components'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const quantumAliases = {
  // Non-component subpaths
  '@vritti/quantum-ui-native/apollo': path.join(quantumUiNative, 'lib/apollo/index.ts'),
  '@vritti/quantum-ui-native/zod': path.join(quantumUiNative, 'lib/utils/zod.ts'),
  '@vritti/quantum-ui-native/utils': path.join(quantumUiNative, 'lib/utils/index.ts'),
  '@vritti/quantum-ui-native/hooks': path.join(quantumUiNative, 'lib/hooks/index.ts'),
  '@vritti/quantum-ui-native/config': path.join(quantumUiNative, 'lib/config/index.ts'),
  '@vritti/quantum-ui-native/context': path.join(quantumUiNative, 'lib/context/index.ts'),
  '@vritti/quantum-ui-native/theme': path.join(quantumUiNative, 'lib/theme/index.ts'),
  '@vritti/quantum-ui-native/types': path.join(quantumUiNative, 'lib/types/index.ts'),
  // Component subpaths
  ...Object.fromEntries(
    componentDirs.map((dir) => [
      `@vritti/quantum-ui-native/${dir}`,
      path.join(quantumUiNative, `lib/components/${dir}`),
    ]),
  ),
  // Main entry (must come AFTER subpath aliases)
  '@vritti/quantum-ui-native': path.join(quantumUiNative, 'lib/index.tsx'),
};

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

/** @type {(env: import('@callstack/repack').EnvOptions) => import('@rspack/core').Configuration} */
export default (rspackEnv) => {
  const { platform, mode } = rspackEnv;
  const isNative = platform !== 'web';
  const rspack = require('@rspack/core');
  const isDev = env.APP_ENV === 'development';

  return {
    mode,
    context: __dirname,
    entry: './src/host/index.tsx',
    devtool: mode === 'development' ? 'source-map' : false,
    ...(isDev ? { devServer: { proxy: [coreServerProxy(env.API_BASE_URL)] } } : {}),

    // Silence benign third-party warnings: react-native-worklets' bundleMode overrides use dynamic
    // require() the bundler can't statically analyze (works fine at runtime). Mirrors core-web's config.
    ignoreWarnings: [
      /Critical dependency: the request of a dependency is an expression/,
      /Critical dependency: require function is used in a way in which dependencies cannot be statically extracted/,
    ],

    resolve: {
      // React Native and Module Federation name their inner files in `exports`
      ...Repack.getResolveOptions(platform, { enablePackageExports: true }),
      conditionNames: ['react-native', 'require', 'import', 'node', 'default'],
      modules: [
        path.resolve(__dirname, 'node_modules'),
        path.resolve(workspaceRoot, 'node_modules'),
        path.resolve(quantumUiNative, 'node_modules'),
        'node_modules',
      ],
      alias: {
        ...quantumAliases,
        ...rnCssAliases,
        'react-native-css/components': path.join(rnCssRoot, 'dist/commonjs/components'),
        'colorjs.io/fn': require.resolve('colorjs.io/fn'),
        '@react-navigation/elements/internal': path.join(
          path.dirname(require.resolve('@react-navigation/elements/package.json')),
          'lib/module/internal.js',
        ),
      },
    },

    resolveLoader: {
      modules: [
        path.resolve(workspaceRoot, 'node_modules'),
        path.resolve(quantumUiNative, 'node_modules'),
        'node_modules',
      ],
    },

    output: {
      path: '[context]/build/host-app/[platform]',
      uniqueName: 'vritti-core-app',
      ...(isDev ? { publicPath: `http://${devHost}:8081/[platform]/` } : {}),
    },

    module: {
      rules: [
        {
          test: /\.[cm]?[jt]sx?$/,
          type: 'javascript/auto',
          use: {
            loader: '@callstack/repack/babel-swc-loader',
            parallel: true,
            options: {},
          },
        },

        // Assets
        ...Repack.getAssetTransformRules(),

        // CSS: PostCSS (Tailwind v4) -> rn-css-loader (react-native-css compiler)
        ...(isNative
          ? [
              {
                test: /\.css$/,
                use: [
                  {
                    loader: path.resolve(__dirname, 'rn-css-loader.js'),
                    options: { projectRoot: __dirname },
                  },
                  {
                    loader: 'postcss-loader',
                    options: {
                      postcssOptions: {
                        plugins: { '@tailwindcss/postcss': {} },
                      },
                    },
                  },
                ],
              },
            ]
          : []),
      ],
    },

    plugins: [
      new rspack.DefinePlugin({
        __APP_CONFIG__: JSON.stringify({
          appEnv: env.APP_ENV,
          devHost: isDev ? devHost : undefined,
          apiBaseUrl: env.API_BASE_URL,
          deploymentsApiBaseUrl: env.DEPLOYMENTS_API_BASE_URL,
        }),
      }),
      new Repack.RepackPlugin({
        extraChunks: [
          {
            include: /.*/,
            type: 'remote',
            outputPath: `build/host-app/${platform}/output-remote`,
          },
        ],
      }),
      new ReanimatedPlugin({ unstable_disableTransform: true }),

      new Repack.plugins.ModuleFederationPluginV2({
        name: 'vritti_core_app',
        filename: 'vritti_core_app.container.js.bundle',
        dts: false,
        shared: {
          react: { singleton: true, eager: true, requiredVersion: installedVersion('react') },
          'react-native': { singleton: true, eager: true, requiredVersion: installedVersion('react-native') },
          // version pinned — MF can't auto-detect it from these packages' subpath package.json; >=0.0.0-0 matches prereleases
          '@react-navigation/native': {
            singleton: true,
            eager: true,
            version: installedVersion('@react-navigation/native'),
            requiredVersion: '>=0.0.0-0',
          },
          '@react-navigation/native-stack': {
            singleton: true,
            eager: true,
            version: installedVersion('@react-navigation/native-stack'),
            requiredVersion: '>=0.0.0-0',
          },
          '@react-navigation/elements': {
            singleton: true,
            eager: true,
            version: installedVersion('@react-navigation/elements'),
            requiredVersion: '>=0.0.0-0',
          },
          // iOS native tab bar (SwiftUI) that quantum's BottomNavigation.ios uses for the iOS 26 detached
          // search-role capsule. react-native-bottom-tabs is a NATIVE module, so it MUST be one shared
          // singleton — the import now lives in quantum source (bundled via alias), and an unshared copy
          // would duplicate the native-view wrapper. Host imports it via BottomNavigation, so eager is safe.
          'react-native-bottom-tabs': {
            singleton: true,
            eager: true,
            version: installedVersion('react-native-bottom-tabs'),
            requiredVersion: '>=0.0.0-0',
          },
          '@bottom-tabs/react-navigation': {
            singleton: true,
            eager: true,
            version: installedVersion('@bottom-tabs/react-navigation'),
            requiredVersion: '>=0.0.0-0',
          },
          'react-native-safe-area-context': { singleton: true, eager: true, requiredVersion: '>=5.11.0' },
          'react-native-screens': { singleton: true, eager: true, requiredVersion: '>=4.31.0' },
          axios: { singleton: true, eager: true },
          // Apollo is the host's data layer. Shared as eager singletons so every micro-app shares
          // ONE Apollo cache and one client instance from the host. The subpaths Apollo v4 splits
          // its API across must each be shared so they resolve to the same singleton.
          '@apollo/client': { singleton: true, eager: true },
          '@apollo/client/react': { singleton: true, eager: true },
          '@apollo/client/link/error': { singleton: true, eager: true },
          '@apollo/client/link/context': { singleton: true, eager: true },
          // relayStylePagination (used by the runtime type-policy registry) lives here — must resolve
          // to the same singleton as the host cache.
          '@apollo/client/utilities': { singleton: true, eager: true },
          graphql: { singleton: true, eager: true },
          // Carries the CachePersistor the host constructs for MMKV cache persistence.
          'apollo3-cache-persist': { singleton: true, eager: true },
          '@gorhom/bottom-sheet': { singleton: true, eager: true },
          '@vritti/quantum-ui-native': {
            singleton: true,
            eager: true,
            version: '0.1.0',
            requiredVersion: '>=0.0.0-0',
          },
          // Host-owned so the one Apollo client + its type-policy registry are a single instance the
          // whole federation shares (createApolloClient runs here; remotes register their policies + run
          // cache surgery against this same module).
          '@vritti/quantum-ui-native/apollo': {
            singleton: true,
            eager: true,
            version: '0.1.0',
            requiredVersion: '>=0.0.0-0',
          },
          '@vritti/quantum-ui-native/BottomSheet': {
            singleton: true,
            eager: true,
            version: '0.1.0',
            requiredVersion: '>=0.0.0-0',
          },
          // Shared (host-owned) so micro-apps use the host's configured + authenticated axios
          // and the host's portal store — see @vritti/quantum-ui-native/BottomSheet pattern.
          '@vritti/quantum-ui-native/Select': {
            singleton: true,
            eager: true,
            version: '0.1.0',
            requiredVersion: '>=0.0.0-0',
          },
          // Host-owned so direct `axios`/config imports in micro-apps use the host's configured +
          // authenticated instance (baseURL set via configureMobileAxios). Without this a remote
          // bundles its own copy with the default relative '/api' → requests resolve to file:///api/...
          '@vritti/quantum-ui-native/utils': {
            singleton: true,
            eager: true,
            version: '0.1.0',
            requiredVersion: '>=0.0.0-0',
          },
          '@vritti/quantum-ui-native/config': {
            singleton: true,
            eager: true,
            version: '0.1.0',
            requiredVersion: '>=0.0.0-0',
          },
          // Single portal store app-wide so the host <PortalHost> renders popovers from any container.
          // version pinned — MF can't auto-detect it (installed under quantum-ui-native/node_modules).
          '@rn-primitives/portal': {
            singleton: true,
            eager: true,
            version: installedVersion('@rn-primitives/portal'),
            requiredVersion: '>=0.0.0-0',
          },
          'react-native-reanimated': {
            singleton: true,
            eager: true,
            version: installedVersion('react-native-reanimated'),
            requiredVersion: '>=0.0.0-0',
          },
          'react-native-worklets': {
            singleton: true,
            eager: true,
            version: installedVersion('react-native-worklets'),
            requiredVersion: '>=0.0.0-0',
          },
          nativewind: { singleton: true, eager: true, version: '5.0.0-preview.3', requiredVersion: '>=0.0.0-0' },
          // native modules — must be singletons so each registers its native views exactly once
          // (@react-native-community/datetimepicker is intentionally NOT shared — the host doesn't render
          // date pickers, so it can't provide it; the commerce-ma remote bundles its own copy.)
          'react-native-svg': {
            singleton: true,
            eager: true,
            version: installedVersion('react-native-svg'),
            requiredVersion: '>=0.0.0-0',
          },
          'react-native-sfsymbols': {
            singleton: true,
            eager: true,
            version: installedVersion('react-native-sfsymbols'),
            requiredVersion: '>=0.0.0-0',
          },
          // ScreenHeader tabs render tab content through a native pager (UIPageViewController / ViewPager2).
          'react-native-pager-view': {
            singleton: true,
            eager: true,
            version: installedVersion('react-native-pager-view'),
            requiredVersion: '>=0.0.0-0',
          },
          // NOTE: MenuButton's native menu module (@react-native-menu/menu) is intentionally NOT shared here — the host renders no menu, so it
          // can't provide them (a host-provided share the host doesn't import throws "getter is not a
          // function" in the remote). commerce-ma bundles its own JS copy; the native views still register
          // once in the host binary (via the pods). Share them only if the host itself starts rendering a menu.
          '@callstack/liquid-glass': {
            singleton: true,
            eager: true,
            version: installedVersion('@callstack/liquid-glass'),
            requiredVersion: '>=0.0.0-0',
          },
          'react-native-gesture-handler': {
            singleton: true,
            eager: true,
            version: installedVersion('react-native-gesture-handler'),
            requiredVersion: '>=0.0.0-0',
          },
          'react-native-nitro-modules': {
            singleton: true,
            eager: true,
            version: installedVersion('react-native-nitro-modules'),
            requiredVersion: '>=0.0.0-0',
          },
        },
      }),

      // react-native-css component resolution fixes
      ...(isNative
        ? [
            new rspack.NormalModuleReplacementPlugin(/^react-native-css\/components\/.+$/, (resource) => {
              resource.request = rnCssComponentsPath;
            }),
            new rspack.NormalModuleReplacementPlugin(/^react-native-css\/react-native$/, (resource) => {
              resource.request = rnCssComponentsPath;
            }),
            // Stub out Metro setup check — not needed with Re.Pack
            new rspack.NormalModuleReplacementPlugin(/react-native-css-metro-override/, require.resolve('./noop.js')),
          ]
        : []),
    ],
  };
};
