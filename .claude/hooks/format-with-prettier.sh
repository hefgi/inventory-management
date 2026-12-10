#!/bin/bash
# PostToolUse hook (Edit|Write): format the edited file with the client's Prettier.
# Claude Code passes the tool call as JSON on stdin; the path is in tool_input.file_path.
# Only files under client/ with an extension Prettier handles are formatted.
# Never blocks the tool call: always exits 0.

FILE_PATH=$(jq -r '.tool_input.file_path // empty')
[ -z "$FILE_PATH" ] && exit 0

PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(pwd)}"
CLIENT_DIR="$PROJECT_DIR/client"
PRETTIER="$CLIENT_DIR/node_modules/.bin/prettier"

case "$FILE_PATH" in
  "$CLIENT_DIR"/node_modules/*) exit 0 ;;
  "$CLIENT_DIR"/*) ;;
  *) exit 0 ;;
esac

case "$FILE_PATH" in
  *.js|*.mjs|*.cjs|*.jsx|*.ts|*.tsx|*.vue|*.css|*.scss|*.less|*.html|*.json|*.md|*.yaml|*.yml) ;;
  *) exit 0 ;;
esac

[ -x "$PRETTIER" ] && [ -f "$FILE_PATH" ] || exit 0

# Run from client/ so .prettierrc.json is picked up.
(cd "$CLIENT_DIR" && "$PRETTIER" --write --log-level warn "$FILE_PATH") >&2
exit 0
