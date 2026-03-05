#!/bin/bash
# RapidTriage Extension Build Script
# Usage: ./build.sh [SERVER_URL]
# Example: ./build.sh https://api.rapidtriage.me
# Without arg: uses https://api.rapidtriage.me (production default)

set -e

SERVER_URL="${1:-https://api.rapidtriage.me}"
DIST_DIR="dist-extension"
ZIP_NAME="rapidtriage-extension-$(date +%Y%m%d).zip"

echo "🔨 Building RapidTriage Extension"
echo "   Server URL: $SERVER_URL"

# Clean
rm -rf "$DIST_DIR"
mkdir "$DIST_DIR"

# Copy all extension files
cp -r *.js *.html *.png *.json "$DIST_DIR/" 2>/dev/null || true
# Remove build/dev files
rm -f "$DIST_DIR/build.sh" "$DIST_DIR/generate-icons*.js" "$DIST_DIR/create-icons.html"

# Inject server URL into config.js
sed -i.bak "s|__RAPIDTRIAGE_SERVER_URL__|$SERVER_URL|g" "$DIST_DIR/config.js"
rm -f "$DIST_DIR/config.js.bak"

# Verify injection worked
if grep -q "__RAPIDTRIAGE_SERVER_URL__" "$DIST_DIR/config.js"; then
  echo "❌ URL injection failed"
  exit 1
fi

# Create zip for Chrome Web Store upload
cd "$DIST_DIR" && zip -r "../$ZIP_NAME" . -x "*.DS_Store" && cd ..

echo "✅ Built: $ZIP_NAME"
echo "   Files: $(ls $DIST_DIR | wc -l | tr -d ' ')"
echo "   Size:  $(du -sh $ZIP_NAME | cut -f1)"
echo ""
echo "Next: Upload $ZIP_NAME to https://chrome.google.com/webstore/devconsole"
