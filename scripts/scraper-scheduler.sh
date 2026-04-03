#!/bin/bash

# Scraper scheduler - spouští scrapery každý den ve 2:00 ráno
# Tento script běží neustále a čeká na 2:00

while true; do
    # Vypočítej čas do příští 2:00
    current_time=$(date +%s)
    next_2am=$(date -d "tomorrow 02:00" +%s)
    sleep_seconds=$((next_2am - current_time))
    
    # Pokud je už po 2:00 dnes, počkej do zítřka
    if [ $sleep_seconds -lt 0 ]; then
        next_2am=$(date -d "tomorrow 02:00" +%s)
        sleep_seconds=$((next_2am - current_time))
    fi
    
    echo "[$(date)] Waiting $sleep_seconds seconds until next run at $(date -d @$next_2am)"
    sleep $sleep_seconds
    
    # Spusť scrapery
    echo "[$(date)] Starting scraper run..."
    cd /app && /usr/bin/node scripts/run-scrapers.js
    
    # Počkej 5 minut aby se nespustilo 2x za sebou
    sleep 300
done
