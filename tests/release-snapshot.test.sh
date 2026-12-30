#!/bin/sh
# Exercise the release checker in a disposable clone, never the caller's checkout.
set -eu
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git clone -q --no-local . "$tmp/repo"
cd "$tmp/repo"
git config user.name 'Release test'
git config user.email 'test@example.invalid'

for file in www/speed-results/results-data.js www/speed-results/index.html; do
    case "$file" in
        *.js) echo 'const broken = ;' >> "$file" ;;
        *.html) echo '<script>const broken = ;</script>' >> "$file" ;;
    esac
    # Invalid local edits must not invalidate a good commit.
    node tests/release.test.js
    git commit -qm 'Fixture with invalid syntax' -- "$file"
    git show "HEAD^:$file" > "$file"
    # A local fix must not hide invalid committed syntax.
    if node tests/release.test.js > "$tmp/log" 2>&1; then
        echo "FAIL: missed committed syntax error in $file" >&2
        exit 1
    fi
    grep -Fq "$file" "$tmp/log" && grep -Fq 'SyntaxError' "$tmp/log" || {
        cat "$tmp/log" >&2
        exit 1
    }
    git commit -qm 'Restore fixture' -- "$file"
    echo "PASS: committed syntax takes precedence for $file"
done
