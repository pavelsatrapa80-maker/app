#!/bin/bash

# Scraper scheduler - spouští scrapery každý den ve 2:00 ráno
LOG_FILE="/var/log/supervisor/scraper-scheduler.log"
LOCK_FILE="/tmp/scraper-scheduler.lock"
TARGET_HOUR="02"

echo "[$(date)] Scraper scheduler started"

while true; do
    # Zkontroluj, jestli už dnes běžel (lock soubor)
    TODAY=$(date +%Y-%m-%d)
    
    if [ -f "$LOCK_FILE" ]; then
        LOCK_DATE=$(cat "$LOCK_FILE")
        if [ "$LOCK_DATE" = "$TODAY" ]; then
            # Už dnes běžel, spíme 60 sekund a kontrolujeme znovu
            sleep 60
            continue
        fi
    fi
    
    # Aktuální čas
    CURRENT_HOUR=$(date +%H)
    CURRENT_MINUTE=$(date +%M)
    
    # Pokud je právě 2:00-2:10, spusť scrapers
    if [ "$CURRENT_HOUR" = "$TARGET_HOUR" ] && [ "$CURRENT_MINUTE" -lt "10" ]; then
        echo "[$(date)] Starting scraper run..."
        
        # Zapiš lock soubor
        echo "$TODAY" > "$LOCK_FILE"
        
        # Spusť scrapery
        cd /app && /usr/bin/node scripts/run-scrapers.js
        
        echo "[$(date)] Scraper run completed."
    fi
    
    # Kontroluj každou minutu
    sleep 60
done
