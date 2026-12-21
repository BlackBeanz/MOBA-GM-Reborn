# Reborn Studio

Reborn Studio is a standalone node-based editor for MOBA GM Reborn. Use it to edit a season calendar, tournament brackets and a starting database, then export the result for the game. The browser keeps the current draft locally. Export a Studio workspace to move a draft between browsers.

## Open the editor

From the repository root, serve the static files with Python 3:

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory experiments/reborn-studio/dist
```

Open http://127.0.0.1:8080/ in your browser. The Studio runs directly from the files in `dist/`.

## Check game compatibility

Run the preset and import checks from the repository root with Node.js 20:

```sh
node experiments/reborn-studio/tests/compatibility.cjs .
```

The checks validate calendar exports, compile available starting databases, send each compiled start through the game's New Career importer, and exercise invalid-bracket rejection and workspace draft recovery.
