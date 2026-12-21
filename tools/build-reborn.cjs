'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {performance} = require('node:perf_hooks');
const root = path.resolve(__dirname, '..');
const manifest = require('../package.json');
const {randomBytes}=require('node:crypto');
const vm=require('node:vm');
const Notices=require('./release-notices.cjs');

// Flow annotations must be stripped before esbuild reads the original JSX.
// Do not transpile the simulation's JS to ES5 or transform node_modules.
function flowPlugin(babel, stripFlow) {
    const cache = new Map();
    let transformed = 0;
    return {
        name: 'legacy-flow',
        setup(build) {
            build.onLoad({filter: /\.js$/}, async ({path: filename}) => {
                const relative = path.relative(path.join(root, 'src/js'), filename);
                if (relative.startsWith('..') || path.isAbsolute(relative)) return;
                const folder = relative.split(path.sep)[0];
                if (!['ui', 'worker', 'common', 'data'].includes(folder)) return;
                if (!cache.has(filename)) {
                    cache.set(filename, (async () => {
                        const source = await fs.readFile(filename, 'utf8');
                        const result = await babel.transformAsync(source, {
                            filename,
                            babelrc: false,
                            configFile: false,
                            sourceType: 'unambiguous',
                            parserOpts: {plugins: ['jsx']},
                            plugins: [[stripFlow, {all: true, allowDeclareFields: false}]],
                            sourceMaps: 'inline',
                            compact: false,
                            comments: true,
                        });
                        transformed++;
                        if (transformed % 40 === 0) console.log(`  Flow/JSX source modules processed: ${transformed}`);
                        return {contents: result.code, loader: 'jsx', resolveDir: path.dirname(filename)};
                    })());
                }
                return cache.get(filename);
            });
        },
    };
}

async function build() {
    const esbuild = require('esbuild');
    const babel = require('@babel/core');
    const stripFlow = require('@babel/plugin-transform-flow-strip-types');
    const sass = require('sass');
    const stage = path.join(root, 'build-reborn-tmp');
    const destination = path.join(root, 'build');
    const backup = path.join(root, 'build-reborn-backup');
    const started = performance.now();
    const buildId=randomBytes(12).toString('hex');
    await fs.rm(stage, {recursive: true, force: true});
    await fs.mkdir(path.join(stage, 'gen'), {recursive: true});
    try {
        for (const name of await fs.readdir(path.join(root, 'src'))) {
            if (['js', 'css', 'test.html'].includes(name)) continue;
            await fs.cp(path.join(root, 'src', name), path.join(stage, name), {recursive: true});
        }
        // Bundle flags locally; no remote image requests are needed during a career.
        const flagPackage=path.join(root,'node_modules','flag-icons');
        const flagTarget=path.join(stage,'img','flags');
        await fs.mkdir(flagTarget,{recursive:true});
        await fs.cp(path.join(flagPackage,'flags','4x3'),flagTarget,{recursive:true});
        await fs.copyFile(path.join(flagPackage,'LICENSE'),path.join(flagTarget,'LICENSE.txt'));
        const flagIdentity=require('../src/js/common/representativeIdentity.cjs');
        for(const [name] of Object.entries(flagIdentity.countries)){const code=flagIdentity.identity('national',name).flag;if(code)await fs.access(path.join(flagTarget,code+'.svg'));}
        // Package the independently developed Studio; use authoritative editor runtime modules.
        const studio=path.join(stage,'studio');
        await fs.cp(path.join(root,'experiments/reborn-studio/dist'),studio,{recursive:true});
        for(const name of ['tournament','suite-model','ecosystem','live-tournament','engine','international-circuit','historical-international','presets','identity','roster-data','roster-model','database-compiler','graph-ui'])await fs.copyFile(path.join(root,'src/editor',name+'.js'),path.join(studio,'runtime',name+'.js'));
        // Internal development history is retained in source, not exposed in the test UI.
        for(const name of ['ROADMAP.md','roadmap.js'])await fs.rm(path.join(stage,'editor',name),{force:true});
        console.log('Compiling CSS with Dart Sass...');
        const css = sass.compile(path.join(root, 'src/css/bbgm.scss'), {style: 'expanded', quietDeps: true});
        await fs.writeFile(path.join(stage, 'gen/bbgm.css'), css.css);
        const flow = flowPlugin(babel, stripFlow);
        const bundledInputs=new Set();
        for (const name of ['ui', 'worker', 'sim-worker']) {
            const start = performance.now();
            console.log(`Bundling ${name} with esbuild (Flow strip only, native async/await)...`);
            const result = await esbuild.build({
                absWorkingDir: root,
                entryPoints: [name === 'sim-worker' ? 'src/js/worker/sim-worker.mjs' : `src/js/${name}/index.js`],
                outfile: path.join(stage, 'gen', `${name}.js`),
                bundle: true,
                platform: 'browser',
                format: 'iife',
                target: ['chrome100', 'firefox100', 'edge100', 'safari16'],
                define: {'process.env.NODE_ENV': '"production"', global: 'globalThis', __REBorn_BUILD_ID__:JSON.stringify(buildId)},
                inject: [path.join(root, 'tools/browser-globals.mjs')],
                loader: {'.js': 'jsx'},
                jsx: 'transform',
                minify: false,
                sourcemap: 'linked',
                sourcesContent: false,
                legalComments: 'eof',
                metafile: true,
                logLevel: 'warning',
                plugins: [flow],
            });
            for(const input of Object.keys(result.metafile.inputs))bundledInputs.add(input);
            const file = path.join(stage, 'gen', `${name}.js`);
            console.log(`  ${name}: ${(await fs.stat(file)).size.toLocaleString()} bytes, ${Object.keys(result.metafile.inputs).length} modules, ${((performance.now() - start) / 1000).toFixed(1)}s`);
            await fs.writeFile(path.join(stage, 'gen', `${name}-build.json`), JSON.stringify(result.metafile, null, 2));
        }
        await fs.writeFile(path.join(stage, 'gen/reborn-version.txt'), manifest.version + '\n');
        await fs.writeFile(path.join(stage,'gen/runtime-build.json'),JSON.stringify({version:manifest.version,buildId,engineVersions:[1,2,3]}));
        const boot=await fs.readFile(path.join(stage,'boot.js'),'utf8');
        await fs.writeFile(path.join(stage,'boot.js'),boot.replace('__BUILD_ID_PLACEHOLDER__',buildId).replace('__VERSION_PLACEHOLDER__',manifest.version));
        const index=await fs.readFile(path.join(stage,'index.html'),'utf8');
        await fs.writeFile(path.join(stage,'index.html'),index.replace('src="/boot.js"','src="/boot.js?v='+buildId+'"'));
        // Execute the generated browser simulation bundle, not just its source modules.
        const {fixture}=await import('./benchmark-sim.mjs');
        const {pool,jobs}=fixture();const job=jobs()[0];job.game.matchEngineVersion=3;
        let reply;const context=vm.createContext({self:{postMessage:r=>{reply=r;}},console,performance,setTimeout,clearTimeout,structuredClone});
        vm.runInContext(await fs.readFile(path.join(stage,'gen/sim-worker.js'),'utf8'),context,{timeout:10000});
        context.self.onmessage({data:{id:1,chunk:[{index:0,job}],pool}});
        const matchFlow=reply?.results?.[0]?.result?.matchFlow;
        if(reply?.buildId!==buildId||matchFlow?.engineVersion!==3||!['goldDiff10','goldDiff15','goldDiffEnd'].every(k=>Number.isFinite(matchFlow[k])))throw Error('Built simulation worker failed V3 smoke test: '+(reply?.error||JSON.stringify(matchFlow)));
        console.log('Runtime build ID: '+buildId+' · compiled V3 worker verified');
        const notices=await Notices.collect(root,bundledInputs);
        await fs.appendFile(path.join(stage,'THIRD-PARTY-NOTICES.txt'),Notices.format(notices));
        // Preserve any working build until the replacement is complete.
        try {
            await fs.access(backup);
            try { await fs.access(destination); await fs.rm(backup, {recursive: true, force: true}); }
            catch (err) { if (err.code !== 'ENOENT') throw err; await fs.rename(backup, destination); }
        } catch (err) { if (err.code !== 'ENOENT') throw err; }
        let hadPrevious = false;
        try { await fs.rename(destination, backup); hadPrevious = true; }
        catch (err) { if (err.code !== 'ENOENT') throw err; }
        try { await fs.rename(stage, destination); }
        catch (err) { if (hadPrevious) await fs.rename(backup, destination); throw err; }
        if (hadPrevious) await fs.rm(backup, {recursive: true, force: true});
        console.log(`Build complete (${((performance.now() - started) / 1000).toFixed(1)}s). Run npm start.`);
    } catch (error) {
        await fs.rm(stage, {recursive: true, force: true});
        throw error;
    }
}
if (require.main === module) build().catch(error => {console.error('Build failed:', error); process.exitCode = 1;});
module.exports = {build, flowPlugin};
