# Working on MIDImancy

## Kits

The [Agent Kit](https://github.com/stevencasteel/agent-kit) and [Design Kit](https://github.com/stevencasteel/design-kit) are separate checkouts in `kits/`. Git ignores them and they never go into the build.

- Before each task, including in an existing chat, one agent runs this from the repository root. Each kit checks for updates at most once per 24 hours after a success. Use the same revision throughout the task. Report refresh failures, keep the cached copies when offline and carry on with independent work.

  ```sh
  node tools/refresh-kits.mjs
  ```

- For coordination, read `kits/agent-kit/START.md`.
- For a design review, read [README.md](README.md) for the brief and [DESIGN.md](DESIGN.md) for this project's own rules, then `kits/design-kit/START.md`. Stop at the findings unless fixes were requested.
- Project instructions take precedence over both kits.
