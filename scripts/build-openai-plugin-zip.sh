#!/usr/bin/env bash
# Builds the ZIP uploaded to the OpenAI plugin directory (ChatGPT / Codex) in
# the Codex package format: .codex-plugin/plugin.json + .mcp.json + skills/.
# Only allowlisted files go in, so the upload never contains package.json,
# openapi/ or the development .mcp.json at the repository root.
#
# Usage: build-openai-plugin-zip.sh [--no-skills] <source-ref> <out-zip> [plugin-name]
#   <source-ref> may be any commit-ish. To include uncommitted changes to
#   tracked files, pass "$(git stash create)" (falls back to HEAD when clean).
#   [plugin-name] overrides `name` in the ZIP's plugin.json. The portal rejects
#   an upload whose name differs from the existing plugin's, and a plugin
#   created from an MCP URL gets a generated name (app-...). The name belongs to
#   that portal entry, not to the repository, so it is passed in rather than
#   committed; the repository keeps "freee-mcp" for the Codex marketplace.
#   --no-skills leaves skills/ out and drops `skills` from plugin.json, giving
#   an MCP-only package.
#
# Icons referenced from interface (logo, composerIcon and their dark variants)
# are copied to ./assets/ in the ZIP, the location the package guide
# recommends, and the paths in plugin.json are rewritten to match.
set -euo pipefail

usage="usage: $0 [--no-skills] <source-ref> <out-zip> [plugin-name]"
include_skills=1
args=()
for arg in "$@"; do
  case $arg in
    --no-skills) include_skills=0 ;;
    -*) echo "$usage" >&2; exit 2 ;;
    *) args+=("$arg") ;;
  esac
done
if [ "${#args[@]}" -lt 2 ] || [ "${#args[@]}" -gt 3 ]; then
  echo "$usage" >&2
  exit 2
fi

source_sha=$(git rev-parse --verify "${args[0]}^{commit}")
out_zip=${args[1]}
plugin_name=${args[2]:-}

# Kept in sync with EXCLUDE_FROM_PLUGIN in build-claude-plugin-branch.sh: the
# plugin directories flag the sign recipe's curl example as credential
# forwarding.
EXCLUDE_FROM_PLUGIN=(
  skills/freee-api-skill/recipes/sign-document-operations.md
)
main_blob_url=https://github.com/freee/freee-mcp/blob/main

work_dir=$(mktemp -d)
trap 'rm -rf "$work_dir"' EXIT
export GIT_INDEX_FILE="$work_dir/index"

add_blob() {
  git update-index --add --cacheinfo "100644,$(git rev-parse --verify "$source_sha:$2"),$1"
}

add_text() {
  local blob
  blob=$(printf '%s\n' "$2" | git hash-object -w --stdin)
  git update-index --add --cacheinfo "100644,$blob,$1"
}

# Replaces the code span `<ref>` in <file> with the main URL of <target>.
link_to_main() {
  local file=$1 ref=$2 target=$3
  local needle="\`$ref\`" text blob
  text=$(git cat-file blob "$source_sha:$file"; echo x)
  text=${text%x}
  if [[ "$text" != *"$needle"* ]]; then
    echo "error: $file no longer contains $needle; update link_to_main" >&2
    exit 1
  fi
  blob=$(printf '%s' "${text//"$needle"/"$main_blob_url/$target"}" | git hash-object -w --stdin)
  git update-index --add --cacheinfo "100644,$blob,$file"
}

manifest=$(git cat-file blob "$source_sha:.codex-plugin/plugin.json")
if [ -n "$plugin_name" ]; then
  manifest=$(jq --arg name "$plugin_name" '.name = $name' <<<"$manifest")
fi
mcp_url=$(jq -er '.mcpServers.freee.url' <<<"$manifest")

package_version=$(git cat-file blob "$source_sha:package.json" | jq -r .version)

git read-tree --empty
if [ "$include_skills" -eq 1 ]; then
  git read-tree --prefix=skills/ "$source_sha:skills"
  for path in "${EXCLUDE_FROM_PLUGIN[@]}"; do
    if [ "$(git cat-file -t "$source_sha:$path" 2>/dev/null)" != blob ]; then
      echo "error: $path is in EXCLUDE_FROM_PLUGIN but is not a file in $source_sha" >&2
      exit 1
    fi
  done
  git update-index --force-remove -- "${EXCLUDE_FROM_PLUGIN[@]}"
  link_to_main skills/freee-api-skill/SIGN-GUIDE.md recipes/sign-document-operations.md \
    skills/freee-api-skill/recipes/sign-document-operations.md
  # SKILL.md treats a missing VERSION.md as a development build.
  add_text skills/freee-api-skill/VERSION.md "freee-mcp version: $package_version"
else
  manifest=$(jq 'del(.skills)' <<<"$manifest")
fi

# Copy each icon to assets/<basename> and point plugin.json at the copy.
# Lines of "<dest> <src>" already copied (no associative arrays: macOS bash 3.2).
copied_assets=""
for key in logo logoDark composerIcon composerIconDark; do
  src=$(jq -r --arg k "$key" '.interface[$k] // empty' <<<"$manifest")
  [ -n "$src" ] || continue
  src=${src#./}
  dest=assets/${src##*/}
  prior=$(awk -v d="$dest" '$1 == d { print $2 }' <<<"$copied_assets")
  if [ -z "$prior" ]; then
    add_blob "$dest" "$src"
    copied_assets+="$dest $src"$'\n'
  elif [ "$prior" != "$src" ]; then
    echo "error: $src and $prior would both be copied to $dest" >&2
    exit 1
  fi
  manifest=$(jq --arg k "$key" --arg p "./$dest" '.interface[$k] = $p' <<<"$manifest")
done

# The Codex package format declares MCP servers in a separate .mcp.json that
# plugin.json points at. The repository keeps them inline because its root
# .mcp.json is the development (stdio) config.
add_text .codex-plugin/plugin.json "$(jq '.mcpServers = "./.mcp.json"' <<<"$manifest")"
add_text .mcp.json "$(jq -n --arg url "$mcp_url" '{mcpServers: {freee: {url: $url}}}')"
add_blob LICENSE LICENSE
tree=$(git write-tree)

# Submission rules: no app references, no lifecycle hooks, no $schema in the
# Codex manifest, no server headers, and the listing fields must be present.
failed=0
built_manifest=$(git cat-file blob "$tree:.codex-plugin/plugin.json")
missing=$(jq -r '
  [ "version", "description" ] as $top
  | [ "displayName", "shortDescription", "longDescription", "developerName", "category",
      "capabilities", "websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL",
      "logo", "composerIcon" ] as $iface
  | ($top[] | select(. as $k | $root[$k] == null)),
    (if .author.name == null then "author.name" else empty end),
    ($iface[] | select(. as $k | $root.interface[$k] == null) | "interface." + .)
' --argjson root "$built_manifest" <<<"$built_manifest")
if [ -n "$missing" ]; then
  echo "error: plugin.json is missing required fields:" >&2
  echo "$missing" >&2
  failed=1
fi
if jq -e 'has("$schema") or has("hooks") or has("apps")' <<<"$built_manifest" >/dev/null; then
  echo "error: plugin.json must not declare \$schema, hooks or apps" >&2
  failed=1
fi
if git ls-tree -r --name-only "$tree" | grep -E '(^|/)(\.app\.json|hooks\.json)$'; then
  echo "error: ZIP contains app references or hooks" >&2
  failed=1
fi
plugin_version=$(jq -r .version <<<"$built_manifest")
if [ "$plugin_version" != "$package_version" ]; then
  echo "error: plugin.json version $plugin_version does not match package.json version $package_version" >&2
  failed=1
fi
for path in "${EXCLUDE_FROM_PLUGIN[@]}"; do
  name=${path##*/}
  dangling=$(git grep -I -n -F -e "$name" "$tree" | sed "s#$main_blob_url/$path##g" | grep -F "$name" || true)
  if [ -n "$dangling" ]; then
    echo "error: ZIP still references excluded $path:" >&2
    echo "$dangling" >&2
    failed=1
  fi
done
credential_refs=$(git grep -I -n -E 'sign-tokens\.json|Authorization: Bearer' "$tree" || true)
if [ -n "$credential_refs" ]; then
  echo "error: ZIP reads or forwards credentials:" >&2
  echo "$credential_refs" >&2
  failed=1
fi
if [ "$failed" -ne 0 ]; then
  exit 1
fi

mkdir -p "$(dirname "$out_zip")"
rm -f "$out_zip"
git archive --format=zip -o "$out_zip" "$tree"
echo "$out_zip (v$plugin_version, $(git ls-tree -r --name-only "$tree" | wc -l | tr -d ' ') files, source $source_sha)"
