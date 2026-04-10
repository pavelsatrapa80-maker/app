#!/bin/bash

# Scraper scheduler - spouští scrapery každý den ve 2:00 ráno
LOG_FILE="/var/log/supervisor/scraper-scheduler.log"
LOCK_FILE="/tmp/scraper-scheduler.lock"
TARGET_HOUR="02"

echo "[$(date)] Scraper scheduler started"

# Funkce pro výpočet sekund do příštího spuštění (2:00 AM)
calculate_seconds_until_next_run() {
    NOW=$(date +%s)
    TODAY_TARGET=$(date -d "today ${TARGET_HOUR}:00:00" +%s)
    TOMORROW_TARGET=$(date -d "tomorrow ${TARGET_HOUR}:00:00" +%s)
    
    if [ $NOW -lt $TODAY_TARGET ]; then
        # Ještě nebylo 2:00 dnes
        echo $((TODAY_TARGET - NOW))
    else
        # Už bylo 2:00 dnes, další běh zítra
        echo $((TOMORROW_TARGET - NOW))
    fi
}

while true; do
    # Zkontroluj, jestli už dnes běžel (lock soubor)
    TODAY=$(date +%Y-%m-%d)
    
    if [ -f "$LOCK_FILE" ]; then
        LOCK_DATE=$(cat "$LOCK_FILE")
        if [ "$LOCK_DATE" = "$TODAY" ]; then
            # Už dnes běžel, počkej do zítřka
            SECONDS_UNTIL_NEXT=$(calculate_seconds_until_next_run)
            NEXT_RUN=$(date -d "+${SECONDS_UNTIL_NEXT} seconds" "+%a %b %d %H:%M:%S %Z %Y")
            echo "[$(date)] Already ran today. Waiting $SECONDS_UNTIL_NEXT seconds until next run at $NEXT_RUN"
            sleep $SECONDS_UNTIL_NEXT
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
        
        # Počkej do zítřka
        SECONDS_UNTIL_NEXT=$(calculate_seconds_until_next_run)
        NEXT_RUN=$(date -d "+${SECONDS_UNTIL_NEXT} seconds" "+%a %b %d %H:%M:%S %Z %Y")
        echo "[$(date)] Waiting $SECONDS_UNTIL_NEXT seconds until next run at $NEXT_RUN"
        sleep $SECONDS_UNTIL_NEXT
    else
        # Není ještě čas, počkej do 2:00
        SECONDS_UNTIL_NEXT=$(calculate_seconds_until_next_run)
        NEXT_RUN=$(date -d "+${SECONDS_UNTIL_NEXT} seconds" "+%a %b %d %H:%M:%S %Z %Y")
        echo "[$(date)] Waiting $SECONDS_UNTIL_NEXT seconds until next run at $NEXT_RUN"
        sleep $SECONDS_UNTIL_NEXT
    fi
done
