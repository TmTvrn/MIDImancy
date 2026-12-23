# Working on MIDImancy

## Design Kit

The [Design Kit](https://github.com/stevencasteel/design-kit) is a separate checkout in `kits/design-kit`. Git ignores it and it never goes into the build.

- At the start of a session, one agent runs this from the repository root before anyone uses the kit. Keep that revision for the whole session. If it reports a problem, pass that on and carry on with work that doesn't need the kit.

  ```sh
  bash tools/refresh-design-kit.sh
  ```

- For a design review, read [README.md](README.md) for the brief and [DESIGN.md](DESIGN.md) for this project's own rules, then `kits/design-kit/START.md`. Where they disagree, DESIGN.md wins. A review ends with findings unless changes were requested.
