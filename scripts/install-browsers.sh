#!/bin/bash

# Playwright Browser Installation Script
# This script ensures Playwright browsers are installed before running the app

echo "================================================"
echo "🎭 Playwright Browser Setup"
echo "================================================"
echo ""

# Check if browsers are already installed
if [ -d "/pw-browsers/chromium_headless_shell-1208" ]; then
  echo "✅ Playwright browsers already installed"
  echo "   Location: /pw-browsers/chromium_headless_shell-1208"
else
  echo "📦 Installing Playwright Chromium browser..."
  echo ""
  
  # Install chromium browser
  npx playwright install chromium --with-deps
  
  if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Playwright Chromium installed successfully"
  else
    echo ""
    echo "⚠️  Playwright installation had issues, but continuing..."
    echo "   Scrapers may fail until browsers are properly installed"
  fi
fi

echo ""
echo "================================================"
echo "✅ Browser setup complete"
echo "================================================"
echo ""
