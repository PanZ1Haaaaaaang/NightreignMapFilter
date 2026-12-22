#!/usr/bin/env bash
# 只发布 self-deploy 的已提交快照，全程不切换分支，也不改工作区和暂存区。
set -euo pipefail
cd -- "$(dirname -- "$0")"

fail() {
    printf '发布中止：%s\n' "$1" >&2
    exit 1
}

if (( $# > 1 )) || [[ $# == 1 && $1 != --dry-run ]]; then
    fail '用法：bash ./publish.sh [--dry-run]'
fi

[[ $(git branch --show-current) == self-deploy ]] || fail '请从 self-deploy 分支运行。'
source_id=$(git rev-parse HEAD)
changes=$(git status --porcelain)
[[ -z "$changes" ]] || fail '工作区有未提交的改动，请先用 git status 检查。'

remote=$(git remote get-url origin)
push_url=$(git remote get-url --push --all origin)
[[ "$remote" == "$push_url" ]] || fail 'origin 的拉取和推送地址不一致，请先核对 git remote -v。'

node tools/verify_app_logic.js
node tools/build_previews.mjs --check

# 明确从 origin 获取已有历史，不依赖本地 gh-pages 或同名的上游分支。
git fetch --no-tags origin \
    refs/heads/self-deploy:refs/remotes/origin/self-deploy \
    refs/heads/gh-pages:refs/remotes/origin/gh-pages
remote_source=$(git rev-parse refs/remotes/origin/self-deploy)
pages_id=$(git rev-parse refs/remotes/origin/gh-pages)
git merge-base --is-ancestor "$remote_source" "$source_id" || fail '请先合并 origin/self-deploy 的新提交。'

# 从 Git 对象直接构造完整的站点目录，复用所有图片，无需复制或覆盖本地文件。
files=(index.html styles.css script.js data.js assets manifest.json favicon.ico robots.txt LICENSE)
for path in "${files[@]}"; do
    git cat-file -e "$source_id:$path" || fail "缺少站点文件 $path"
done
site=$(git ls-tree "$source_id" -- "${files[@]}")
domain=$(git ls-tree "$pages_id" -- CNAME)
if [[ -n "$domain" ]]; then
    site+=$'\n'"$domain"
fi
empty=$(git hash-object -w --stdin </dev/null)
tree=$(printf '%s\n100644 blob %s\t.nojekyll\n' "$site" "$empty" | git mktree)
short_id=$(git rev-parse --short "$source_id")
printf '源码 self-deploy@%s，目标 origin/gh-pages\n' "$short_id"
git diff --shortstat "$pages_id" "$tree"

if [[ ${1:-} == --dry-run ]]; then
    echo '预检通过，未推送。'
    exit 0
fi

refs=("$source_id:refs/heads/self-deploy")
release=
previous_tree=$(git rev-parse "$pages_id^{tree}")
if [[ "$tree" != "$previous_tree" ]]; then
    release=$(git commit-tree "$tree" -p "$pages_id" -m "chore(pages): 发布地图筛选器 $short_id")
    refs+=("$release:refs/heads/gh-pages")
else
    echo '站点内容未变，仅同步源码。'
fi

# 源码已核对祖先关系，站点提交直接继承 pages_id，两者只做快进更新。
# 固定预检时的两个提交号，若推送时分支被隐藏、删除或已有新提交则拒绝更新。
git push --atomic --no-follow-tags \
    --force-with-lease="refs/heads/self-deploy:$remote_source" \
    --force-with-lease="refs/heads/gh-pages:$pages_id" \
    origin "${refs[@]}"
if [[ -n "$release" ]]; then
    echo "已推送 gh-pages@${release:0:7}，请在 GitHub Actions 查看部署结果。"
fi
