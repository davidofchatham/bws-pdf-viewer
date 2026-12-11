# Releasing

Pushing a `vX.Y.Z` tag runs `.github/workflows/release.yml`, which runs the committed-content guards, `scripts/check-release.sh`, `npm run lint`, `npm run package`, and an assertion on the zip contents, then publishes a GitHub release with `bws-pdf-viewer-X.Y.Z.zip`. The release body is that version's `CHANGELOG.md` section.

## Prepare the release commit

1. Compare `## [Unreleased]` in `CHANGELOG.md` with the diff since the last tag. [`CLAUDE.md`](../CLAUDE.md) § Working rules says what belongs there.
2. Rename that section to `## [X.Y.Z] - YYYY-MM-DD` and add an empty `## [Unreleased]` above it. The release check requires this heading form, with text under it. New entries follow [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/): group them under `### Added`, `### Changed`, `### Deprecated`, `### Removed`, `### Fixed`, or `### Security`, and update the link references at the bottom (`[Unreleased]` compares the new tag to `HEAD`, and the new version compares the old tag to the new one). Old entries stay as they are.
3. Set the version in every location:
   - `package.json` and `package-lock.json`: `npm version X.Y.Z --no-git-tag-version` sets both. The release check does not read the lock file.
   - `bws-pdf-viewer.php`: the `Version:` header and the `BWS_PDF_VIEWER_VERSION` constant.
   - `readme.txt`: `Stable tag`.
4. Replace each `@since Unreleased` with `X.Y.Z`. The release check finds it only in shipped PHP, so search JavaScript yourself.
5. If a site owner must act on this release, add a `= X.Y.Z =` entry at the top of `== Upgrade Notice ==` in `readme.txt`. Otherwise add none.

Never add a `== Changelog ==` section to `readme.txt`: it would replace the release notes under "View details". The release check refuses it.

A new runtime file also goes in the `include` list of `scripts/package.mjs`. A new runtime folder needs the allowed-paths pattern in `release.yml` too, unless it is under `includes/`, `dist/`, `libs/`, or `languages/`.

## Check, tag, and push

1. Commit, then run `bash scripts/check-release.sh vX.Y.Z <notes-file>`, `npm run lint`, and `npm run package`. The notes file receives the release body; keep it outside the repo.
2. Tag the commit `vX.Y.Z`, then push the commit and the tag.

## Rebuild a failed release

In GitHub Actions, run the Release workflow by hand with the existing tag. This works only for tags that contain `scripts/check-release.sh`; v0.5.2 and earlier do not.

`scripts/check-release.sh` is a copy owned outside this repo. Do not edit it here.
