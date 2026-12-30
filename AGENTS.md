# Publishing to GitHub

Commit and push at every major milestone (a finished feature, fix or visual pass that has been checked), without waiting to be asked. Pushing to `main` deploys the live game, so:

- Check the exact staged files before pushing: every script parses (`node --check`) and a `tools/capture-frame.sh <png> 'auto&view=0&car=0' ready` run reports no `scriptErrors`. To test only what is staged, export it with `git checkout-index -a --prefix=<dir>/` and set `CAPTURE_DIST=<dir>/dist`.
- Push with `git push origin HEAD:main`. Never force-push.
- Several agents may edit this folder. Do not commit another agent's half-finished work; coordinate first.
- The repository is public. Never add `dist/models/local/`, ripped or unlicensed assets, secrets or local file paths. Credit every new model in `CREDITS.md`.
