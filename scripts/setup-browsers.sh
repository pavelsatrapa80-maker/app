#!/bin/bash

# Playwright Browser Setup Script for Production
# This script runs on container startup to ensure browsers are available

set -e

echo "================================================"
echo "🎭 Playwright Browser Setup for Production"
echo "================================================"
echo ""

# Check if PLAYWRIGHT_BROWSERS_PATH is set
if [ -z "$PLAYWRIGHT_BROWSERS_PATH" ]; then
  export PLAYWRIGHT_BROWSERS_PATH="/pw-browsers"
  echo "✅ Set PLAYWRIGHT_BROWSERS_PATH=/pw-browsers"
fi

# Create directory if it doesn't exist
mkdir -p /pw-browsers
echo "✅ Directory /pw-browsers created/verified"

# Check if browsers are already installed in the correct location
if [ -f "/pw-browsers/chromium_headless_shell-1217/chrome-headless-shell-linux64/chrome-headless-shell" ] || \
   [ -f "/pw-browsers/chromium-1217/chrome-linux/chrome" ]; then
  echo "✅ Playwright browsers already installed in /pw-browsers"
else
  echo "📦 Browsers not found in /pw-browsers, installing..."
  
  # Install Playwright browsers
  cd /app
  npx playwright install chromium
  
  echo "📋 Checking browser installation..."
  
  # Check if browsers were installed to default cache location
  if [ -d "/root/.cache/ms-playwright/chromium-1217" ]; then
    echo "📦 Found browsers in cache, copying to /pw-browsers..."
    
    # Copy chromium
    if [ -d "/root/.cache/ms-playwright/chromium-1217" ]; then
      cp -r /root/.cache/ms-playwright/chromium-1217 /pw-browsers/
      echo "  ✅ chromium-1217 copied"
    fi
    
    # Copy chromium_headless_shell
    if [ -d "/root/.cache/ms-playwright/chromium_headless_shell-1217" ]; then
      cp -r /root/.cache/ms-playwright/chromium_headless_shell-1217 /pw-browsers/
      echo "  ✅ chromium_headless_shell-1217 copied"
    fi
  else
    echo "⚠️  Browsers installed but not found in expected location"
    echo "   This may cause scraper issues"
  fi
fi

# Verify browser installation
if [ -f "/pw-browsers/chromium_headless_shell-1217/chrome-linux/headless_shell" ] || \
   [ -f "/pw-browsers/chromium-1217/chrome-linux/chrome" ]; then
  echo ""
  echo "✅ Playwright browsers verified successfully"
  echo "   Location: /pw-browsers/"
  
  # Test browser version
  if [ -f "/pw-browsers/chromium-1217/chrome-linux/chrome" ]; then
    /pw-browsers/chromium-1217/chrome-linux/chrome --version 2>/dev/null || echo "   (version check skipped)"
  fi
else
  echo ""
  echo "⚠️  WARNING: Playwright browsers may not be properly installed"
  echo "   Scrapers using Playwright may fail"
  echo "   Manual installation may be required: npx playwright install chromium"
fi

echo ""
echo "================================================"
echo "✅ Browser setup complete"
echo "================================================"
echo ""
