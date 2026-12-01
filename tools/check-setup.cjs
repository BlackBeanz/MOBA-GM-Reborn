'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '..');
const manifest = require('../package.json');
const hash = createHash('sha256').update(fs.readFileSync(path.join(root, 'package.json'))).digest('hex');
const stamp = path.join(root, 'node_modules', '.reborn-deps');
const matches = (file, expected) => {try {return fs.readFileSync(file, 'utf8').trim() === expected;} catch {return false;}};
const depsReady = () => matches(stamp, hash) && [...Object.keys(manifest.dependencies), ...Object.keys(manifest.devDependencies)].every(name => fs.existsSync(path.join(root, 'node_modules', name, 'package.json')));
const {buildReady} = require('./server-reborn.cjs');
const buildCurrent = () => buildReady(path.join(root, 'build')) && matches(path.join(root, 'build/gen/reborn-version.txt'), manifest.version);
if (require.main === module) {
    if (process.argv[2] === 'stamp') fs.writeFileSync(stamp, hash + '\n');
    else if (process.argv[2] === 'dependencies') process.exitCode = depsReady() ? 0 : 1;
    else if (process.argv[2] === 'build') process.exitCode = buildCurrent() ? 0 : 1;
    else process.exitCode = 2;
}
module.exports = {depsReady, buildCurrent};
