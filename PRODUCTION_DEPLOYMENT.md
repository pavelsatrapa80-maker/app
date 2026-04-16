# 🚀 Production Deployment Guide

## ⚠️ CRITICAL: Playwright Browser Setup

This application requires Playwright browsers for web scraping. **Without them, 13 out of 14 scrapers will fail.**

---

## 📋 Deployment Checklist

### ✅ Before Deployment

1. **Environment Variables** (already configured in `.env`):
   ```bash
   PLAYWRIGHT_BROWSERS_PATH=/pw-browsers
   MONGO_URL=mongodb://localhost:27017
   NEXT_PUBLIC_BASE_URL=https://akcevysocina.cz
   ADMIN_USER=admin
   ADMIN_PASS=Zizkov2Zizkov-
   ```

2. **Dependencies**:
   ```bash
   yarn install
   ```

3. **Playwright Browsers**:
   ```bash
   npx playwright install chromium
   ```

---

## 🔧 Automated Setup (Recommended)

### Option 1: Use Setup Script

Add to your deployment process or container startup:

```bash
# Run before starting the app
/app/scripts/setup-browsers.sh
```

This script will:
- ✅ Install Playwright browsers if missing
- ✅ Copy them to `/pw-browsers/`
- ✅ Verify installation

### Option 2: Docker/Kubernetes Init Container

```yaml
initContainers:
  - name: setup-browsers
    image: your-app-image
    command: ["/bin/bash", "/app/scripts/setup-browsers.sh"]
    volumeMounts:
      - name: browsers
        mountPath: /pw-browsers
```

### Option 3: Supervisor Startup

Modify `/etc/supervisor/conf.d/nextjs.conf`:

```ini
[program:nextjs]
command=/bin/bash -c "/app/scripts/setup-browsers.sh && cd /app/app && yarn dev"
directory=/app/app
autostart=true
autorestart=true
```

---

## 🧪 Manual Setup (If Automated Fails)

### Step 1: SSH to Production Server

```bash
ssh your-production-server
```

### Step 2: Install Browsers

```bash
cd /app
npx playwright install chromium
```

### Step 3: Copy to Correct Location

```bash
mkdir -p /pw-browsers
cp -r /root/.cache/ms-playwright/chromium-1217 /pw-browsers/
cp -r /root/.cache/ms-playwright/chromium_headless_shell-1217 /pw-browsers/
```

### Step 4: Verify

```bash
ls -la /pw-browsers/
# Should show:
# - chromium-1217/
# - chromium_headless_shell-1217/
```

### Step 5: Restart Application

```bash
sudo supervisorctl restart nextjs
```

---

## ✅ Verification

### 1. Check Browser Installation

```bash
ls -la /pw-browsers/chromium-1217/chrome-linux/chrome
# Should exist and be executable
```

### 2. Test a Scraper via API

```bash
curl -X POST https://akcevysocina.cz/api/admin/sources/YOUR_SCRAPER_ID/run \
  -u admin:Zizkov2Zizkov- \
  -H "Content-Type: application/json"
```

Should return:
```json
{
  "success": true,
  "eventsFound": 50
}
```

### 3. Check Admin UI

Visit: https://akcevysocina.cz/admin

All scrapers should show "Success" status after running.

### 4. Check Events on Homepage

Visit: https://akcevysocina.cz/

Should show 500+ events (not just 27).

---

## 🎯 Expected Results After Deployment

### Before Fix:
- ❌ 1/14 scrapers working (only Cheerio scraper)
- ❌ Only ~27 events in database
- ❌ Most scrapers fail with "Executable doesn't exist"

### After Fix:
- ✅ 14+/14 scrapers working (100%)
- ✅ 500+ events in database
- ✅ All scrapers run successfully
- ✅ Timezone correct (10:00 instead of 6:00)

---

## 🐛 Troubleshooting

### Issue: "Executable doesn't exist at /pw-browsers/..."

**Solution:**
```bash
cd /app
/app/scripts/setup-browsers.sh
sudo supervisorctl restart nextjs
```

### Issue: Browsers in wrong location

Check `PLAYWRIGHT_BROWSERS_PATH`:
```bash
echo $PLAYWRIGHT_BROWSERS_PATH
# Should be: /pw-browsers
```

If not set, add to `.env`:
```bash
PLAYWRIGHT_BROWSERS_PATH=/pw-browsers
```

### Issue: Permission denied

```bash
chmod -R 755 /pw-browsers
chown -R root:root /pw-browsers
```

---

## 📞 Support

If deployment fails:
1. Check logs: `tail -f /var/log/supervisor/nextjs.out.log`
2. Verify browsers: `ls -la /pw-browsers/`
3. Test manually: `/app/scripts/setup-browsers.sh`
4. Check environment: `cat /app/.env | grep PLAYWRIGHT`

---

## 🎊 Success Indicators

After successful deployment, you should see:

1. ✅ Admin UI shows all scrapers with "Success" status
2. ✅ Homepage displays 500+ events
3. ✅ Event times are correct (e.g., 10:00 not 6:00)
4. ✅ No "Executable doesn't exist" errors in logs
5. ✅ Automatic daily scraping works (runs at 02:00 UTC)

---

**Current Status:**
- **Preview Environment:** ✅ Working (516 events, 15/15 scrapers)
- **Production:** ⏳ Needs browser setup

**After deployment:** Both should be fully operational! 🚀
