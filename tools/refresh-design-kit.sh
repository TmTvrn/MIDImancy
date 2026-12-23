#!/usr/bin/env bash
# Clones or fast-forwards the Design Kit in kits/design-kit, which Git ignores.
# Anything unexpected there is reported and left alone. Exits 0 when the kit is
# current, 1 when it is usable but freshness is unconfirmed, 2 when it is missing.
set -u
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 2
url=https://github.com/stevencasteel/design-kit.git
kit=kits/design-kit
export GIT_TERMINAL_PROMPT=0
stop(){
 echo "Design Kit: $1" >&2
 if [ -r "$kit/START.md" ];then
  echo "Design Kit: left as it was at $(git -C "$kit" rev-parse --short HEAD 2>/dev/null || echo 'an unknown revision')." >&2;exit 1
 fi
 echo 'Design Kit: unavailable. Continue work that does not need it.' >&2;exit 2
}
for path in kits "$kit" "$kit/.git";do [ -L "$path" ] && stop "$path is a symlink, so it was not refreshed.";done
if [ ! -e "$kit" ];then
 git clone --quiet --branch main --single-branch "$url" "$kit" || stop 'the clone failed.'
else
 # Without its own .git, Git would answer for MIDImancy instead.
 [ -d "$kit/.git" ] || stop "$kit is not a separate checkout."
 origin=$(git -C "$kit" config --get remote.origin.url)
 [ "${origin%.git}" = "${url%.git}" ] || stop "$kit has an unexpected origin."
 [ "$(git -C "$kit" symbolic-ref --quiet --short HEAD)" = main ] || stop "$kit is not on main."
 changes=$(git -C "$kit" status --porcelain) || stop "the state of $kit could not be read."
 [ -z "$changes" ] || stop "$kit has local changes."
 git -C "$kit" fetch --quiet origin main || stop 'the fetch failed, so freshness is unconfirmed.'
 git -C "$kit" merge-base --is-ancestor HEAD FETCH_HEAD || stop "$kit has commits that main does not."
 git -C "$kit" merge --quiet --ff-only FETCH_HEAD || stop 'the fast-forward failed.'
fi
[ -r "$kit/START.md" ] || stop 'START.md is missing.'
echo "Design Kit: current at $(git -C "$kit" log -1 --format='%h, %cs')."
