# Blood modules

[Blood](https://github.com/anomalyco/blood) source for the parts of MIDImancy that run as WebAssembly, and the modules built from it. The page and its tests use the stored modules, so a compiler is needed only to change one.

```sh
node blood/build.mjs setup      # fetch the pinned compiler and blood-sound into blood/vendor/
node blood/build.mjs            # build every module into blood/modules/
node blood/build.mjs --check    # build and compare with the stored modules
```

Linking needs LLVM's `wasm-ld`. Set `BLOOD_HOME` or `BLOOD_SOUND` to use a compiler or checkout you already have.

- `toolchain.json` pins the compiler by version and archive checksum, the standard library that ships beside it, and the blood-sound revision.
- `modules.json` names each module, its package and its build flags.
- `<name>/` holds a package of our own. `modules/manifest.json` records the size and checksum of every module, and the page refuses a module that differs.
- `meter/` measures a render and draws its sheet. It is small enough to travel in the page. `voice/` hears and repairs one voice, and loads from beside the page on first use. [How well it hears](../spectrum/README.md#which-listener-to-trust) is measured.
- A module asks the host for nothing. [`src/shared/blood.js`](../src/shared/blood.js) starts one, and [`src/page/blood/modules.js`](../src/page/blood/modules.js) finds, checks and unpacks it.

## Upgrading

Both projects are early and change without notice. Read the compiler's upgrade notes and blood-sound's changelog, then change the pins and checksums together, run `setup`, rebuild everything, and listen to the result before committing. Builds are byte-identical from one folder to another with the same compiler and linker. Copy the new license and notices into [`LICENSES/`](../LICENSES).

## Hear it all

`node demos/blood/render.mjs` writes `renders/blood-demo/`: the song *Six Rooms* as a mix and 31 stems, a phrase on each of the 74 instruments, a groove on each kit, and a page to play with them. It needs FFmpeg and takes about four minutes. Serve the folder over HTTP to open the page. The [score](../demos/blood/song.mjs) is plain data: change an instrument's id there and run it again.

`node demos/blood/render.mjs --score duath` does the same for Duath Maethor: the opening and verse of transcription V3 and the chorus of V4, with six bands in turn. The page and files go to `renders/blood-duath/`. Its [score](../demos/blood/duath.mjs) also needs Python 3.
