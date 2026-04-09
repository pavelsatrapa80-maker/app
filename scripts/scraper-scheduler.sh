#!/bin/bash

# Scraper scheduler - spouští scrapery každý den ve 2:00 ráno

while true; do
    # Aktuální čas
    current_hour=$(date +%H)
    current_minute=$(date +%M)
    
    # Pokud je právě 2:00-2:05, spusť scrapers
    if [ "$current_hour" = "02" ] && [ "$current_minute" -lt "05" ]; then
        echo "[$(date)] Starting scraper run..."
        cd /app && /usr/bin/node scripts/run-scrapers.js
        
        # Počkej 10 minut aby se nespustilo 2x
        echo "[$(date)] Scraper run completed. Sleeping 10 minutes..."
        sleep 600
    fi
    
    # Kontroluj každou minutu
    sleep 60
done
