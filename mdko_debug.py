#!/usr/bin/env python3
"""
Debug script to test what the MDKO scraper is actually extracting
"""

import requests
import base64
import pymongo
from pymongo import MongoClient

# Configuration
BASE_URL = "https://events-vysocina.preview.emergentagent.com/api"
ADMIN_USER = "admin"
ADMIN_PASS = "Zizkov2Zizkov-"
MDKO_SOURCE_ID = "54a08faa-ca0d-4dfd-839b-0e8e92fec99b"

def get_auth_headers():
    credentials = f"{ADMIN_USER}:{ADMIN_PASS}"
    encoded_credentials = base64.b64encode(credentials.encode()).decode()
    return {
        "Authorization": f"Basic {encoded_credentials}",
        "Content-Type": "application/json"
    }

def clear_mdko_events():
    """Clear existing MDKO events from database"""
    print("🗑️ Clearing existing MDKO events...")
    
    client = MongoClient('mongodb://localhost:27017')
    db = client['akce_vysocina']
    events = db['events']
    
    # Delete MDKO events
    result = events.delete_many({'sourceName': 'MDKO Havlíčkův Brod'})
    print(f"   Deleted {result.deleted_count} existing MDKO events")
    
    client.close()

def run_mdko_scraper():
    """Run the MDKO scraper"""
    print("🎭 Running MDKO scraper...")
    
    response = requests.post(
        f"{BASE_URL}/admin/sources/{MDKO_SOURCE_ID}/run",
        headers=get_auth_headers()
    )
    
    if response.status_code == 200:
        data = response.json()
        print(f"✅ Scraper completed: {data.get('eventsFound', 0)} events found")
        return data.get('eventsFound', 0)
    else:
        print(f"❌ Scraper failed: {response.status_code} - {response.text}")
        return 0

def analyze_scraped_events():
    """Analyze what was actually scraped"""
    print("🔍 Analyzing scraped events...")
    
    client = MongoClient('mongodb://localhost:27017')
    db = client['akce_vysocina']
    events = db['events']
    
    # Get MDKO events
    mdko_events = list(events.find({'sourceName': 'MDKO Havlíčkův Brod'}))
    print(f"   Found {len(mdko_events)} events with MDKO source name")
    
    if mdko_events:
        # Analyze the data
        print("\n📊 Event Analysis:")
        
        # Check source URLs
        source_urls = set()
        for event in mdko_events:
            url = event.get('sourceUrl', '')
            if url:
                domain = url.split('/')[2] if '/' in url else url
                source_urls.add(domain)
        
        print(f"   Source URL domains: {source_urls}")
        
        # Check venues
        venues = set(event.get('venueName', 'Unknown') for event in mdko_events)
        print(f"   Venues: {venues}")
        
        # Check organizers
        organizers = set(event.get('organizerName', 'Unknown') for event in mdko_events)
        print(f"   Organizers: {organizers}")
        
        # Check cities
        cities = set(event.get('city', 'Unknown') for event in mdko_events)
        print(f"   Cities: {cities}")
        
        # Show sample events
        print("\n📋 Sample events:")
        for i, event in enumerate(mdko_events[:3]):
            print(f"   {i+1}. {event.get('title', 'N/A')}")
            print(f"      Source URL: {event.get('sourceUrl', 'N/A')}")
            print(f"      Venue: {event.get('venueName', 'N/A')}")
            print(f"      City: {event.get('city', 'N/A')}")
            print(f"      Organizer: {event.get('organizerName', 'N/A')}")
            print()
    
    client.close()

def main():
    print("🧪 MDKO SCRAPER DEBUG")
    print("=" * 50)
    
    # Step 1: Clear existing events
    clear_mdko_events()
    
    # Step 2: Run scraper
    events_found = run_mdko_scraper()
    
    if events_found > 0:
        # Step 3: Analyze results
        analyze_scraped_events()
    else:
        print("❌ No events found to analyze")

if __name__ == "__main__":
    main()