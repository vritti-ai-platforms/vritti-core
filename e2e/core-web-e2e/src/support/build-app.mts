import { createRsbuild, loadConfig, mergeRsbuildConfig } from '@rsbuild/core';

// Builds the web app it is run in as a release does, into the folder named, so the app's own dist stays as it is
const [, , out] = process.argv;
const cwd = process.cwd();
const { content } = await loadConfig({ cwd });
const rsbuild = await createRsbuild({
  cwd,
  config: mergeRsbuildConfig(content, { output: { distPath: { root: out } }, performance: { printFileSize: false } }),
});
await rsbuild.build();
