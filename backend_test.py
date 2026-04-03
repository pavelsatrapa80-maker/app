#!/usr/bin/env python3
"""
Backend test for Běžecké závody Vysočina scraper
Tests the new scraper that filters running events from Vysočina region
"""

import requests
import json
import base64
import time
from datetime import datetime

# Configuration
BASE_URL = "https://events-vysocina.preview.emergentagent.com/api"
ADMIN_USER = "admin"
ADMIN_PASS = "Zizkov2Zizkov-"

# Běžecké závody source ID from user request
BEZECKY_ZAVOD_SOURCE_ID = "9808011a-45c2-4739-a333-fac849ad4864"

def get_auth_headers():
    """Get Basic Auth headers for admin endpoints"""
    credentials = f"{ADMIN_USER}:{ADMIN_PASS}"
    encoded_credentials = base64.b64encode(credentials.encode()).decode()
    return {
        "Authorization": f"Basic {encoded_credentials}",
        "Content-Type": "application/json"
    }

def test_admin_init():
    """Test admin initialization to ensure Běžecké závody source exists"""
    print("🔧 Testing admin initialization...")
    
    try:
        response = requests.post(f"{BASE_URL}/admin/init", headers=get_auth_headers())
        
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Admin init successful: {data.get('message', 'OK')}")
            
            # Check if Běžecké závody source exists
            sources = data.get('sources', [])
            bezecky_source = None
            for source in sources:
                if 'bezeckyzavod.cz' in source.get('url', ''):
                    bezecky_source = source
                    break
            
            if bezecky_source:
                print(f"✅ Běžecké závody source found: {bezecky_source['name']}")
                print(f"   - ID: {bezecky_source['id']}")
                print(f"   - URL: {bezecky_source['url']}")
                print(f"   - City: {bezecky_source['city']}")
                return bezecky_source['id']
            else:
                print("❌ Běžecké závody source not found in initialized sources")
                return None
        else:
            print(f"❌ Admin init failed: {response.status_code} - {response.text}")
            return None
            
    except Exception as e:
        print(f"❌ Error in admin init: {str(e)}")
        return None

def test_bezecky_zavod_scraper(source_id):
    """Test the Běžecké závody scraper"""
    print(f"\n🏃 Testing Běžecké závody scraper (ID: {source_id})...")
    
    try:
        # Run the scraper
        response = requests.post(
            f"{BASE_URL}/admin/sources/{source_id}/run",
            headers=get_auth_headers()
        )
        
        if response.status_code == 200:
            data = response.json()
            events_found = data.get('eventsFound', 0)
            print(f"✅ Scraper completed successfully!")
            print(f"   - Events found: {events_found}")
            print(f"   - Message: {data.get('message', 'OK')}")
            return events_found
        else:
            print(f"❌ Scraper failed: {response.status_code} - {response.text}")
            return 0
            
    except Exception as e:
        print(f"❌ Error running scraper: {str(e)}")
        return 0

def test_events_from_bezecky_zavod():
    """Test that events from Běžecké závody were properly saved"""
    print(f"\n📊 Testing saved events from Běžecké závody...")
    
    try:
        # Get events with sport category (all running events should be sport)
        response = requests.get(f"{BASE_URL}/events?category=sport")
        
        if response.status_code == 200:
            events = response.json()
            
            # Filter events from Běžecké závody source
            bezecky_events = [e for e in events if e.get('sourceName') == 'Běžecké závody Vysočina']
            
            print(f"✅ Found {len(bezecky_events)} events from Běžecké závody Vysočina")
            
            if bezecky_events:
                print("\n📋 Sample events:")
                for i, event in enumerate(bezecky_events[:5]):  # Show first 5 events
                    print(f"   {i+1}. {event['title']}")
                    print(f"      - City: {event['city']}")
                    print(f"      - Date: {event['startAt']}")
                    print(f"      - Category: {event['category']}")
                    print(f"      - Slug: {event['slug']}")
                    print(f"      - Source: {event['sourceName']}")
                    print()
                
                # Check cities from Vysočina
                cities = set(e['city'] for e in bezecky_events)
                print(f"🏘️ Cities found: {', '.join(sorted(cities))}")
                
                # Verify all events are sport category
                non_sport = [e for e in bezecky_events if e.get('category') != 'sport']
                if non_sport:
                    print(f"⚠️ Warning: {len(non_sport)} events are not categorized as 'sport'")
                else:
                    print("✅ All events correctly categorized as 'sport'")
                
                # Check slug format
                invalid_slugs = []
                for event in bezecky_events:
                    slug = event.get('slug', '')
                    # Should be format: {nazev}-{datum}-{hash6}
                    parts = slug.split('-')
                    if len(parts) < 3 or len(parts[-1]) != 6:
                        invalid_slugs.append(slug)
                
                if invalid_slugs:
                    print(f"⚠️ Warning: {len(invalid_slugs)} events have invalid slug format")
                    for slug in invalid_slugs[:3]:  # Show first 3
                        print(f"      - {slug}")
                else:
                    print("✅ All events have correct slug format: {nazev}-{datum}-{hash6}")
                
            return len(bezecky_events)
        else:
            print(f"❌ Failed to get events: {response.status_code} - {response.text}")
            return 0
            
    except Exception as e:
        print(f"❌ Error getting events: {str(e)}")
        return 0

def test_vysocina_city_filtering():
    """Test that only Vysočina cities are included"""
    print(f"\n🗺️ Testing Vysočina city filtering...")
    
    try:
        response = requests.get(f"{BASE_URL}/events")
        
        if response.status_code == 200:
            events = response.json()
            bezecky_events = [e for e in events if e.get('sourceName') == 'Běžecké závody Vysočina']
            
            if not bezecky_events:
                print("⚠️ No events from Běžecké závody found to test filtering")
                return True
            
            # Expected Vysočina cities (from scraper code)
            vysocina_cities = {
                'havlíčkův brod', 'havlickuv brod', 'golčův jeníkov', 'golcuv jenikov', 
                'chotěboř', 'chotebor', 'humpolec', 'ledečnad sázavou', 'ledec nad sazavou', 
                'světlá nad sázavou', 'svetla nad sazavou', 'jihlava', 'telč', 'telc', 
                'třešť', 'trest', 'polná', 'polna', 'brtnice', 'kamenice nad lipou',
                'pelhřimov', 'pelhrimov', 'pacov', 'červená řečice', 'cervena recice',
                'třebíč', 'trebic', 'moravské budějovice', 'moravske budejovice', 
                'náměšť nad oslavou', 'namest nad oslavou', 'velkémeziříčí', 'velke mezirici',
                'jaroměřice nad rokytnou', 'jaromerice nad rokytnou', 'ždár nad sázavou', 
                'zdar nad sazavou', 'bystřice nad pernštejnem', 'bystrice nad pernstejnem',
                'nové město na moravě', 'nove mesto na morave', 'velká bíteš', 'velka bites'
            }
            
            cities_found = set()
            invalid_cities = []
            
            for event in bezecky_events:
                city = event.get('city', '').lower().strip()
                cities_found.add(city)
                
                # Normalize city name for checking
                normalized = city.lower()
                # Simple normalization without unicodedata
                normalized = normalized.replace('ě', 'e').replace('š', 's').replace('č', 'c').replace('ř', 'r').replace('ž', 'z').replace('ý', 'y').replace('á', 'a').replace('í', 'i').replace('é', 'e').replace('ó', 'o').replace('ú', 'u').replace('ů', 'u').replace('ň', 'n').replace('ť', 't').replace('ď', 'd')
                
                if normalized not in vysocina_cities:
                    invalid_cities.append(event['city'])
            
            print(f"✅ Cities found in events: {', '.join(sorted(cities_found))}")
            
            if invalid_cities:
                print(f"⚠️ Warning: Found {len(invalid_cities)} events from non-Vysočina cities:")
                for city in set(invalid_cities):
                    print(f"      - {city}")
                return False
            else:
                print("✅ All events are correctly filtered to Vysočina cities only")
                return True
                
        else:
            print(f"❌ Failed to get events for filtering test: {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing city filtering: {str(e)}")
        return False

def main():
    """Main test function"""
    print("🧪 TESTING BĚŽECKÉ ZÁVODY VYSOČINA SCRAPER")
    print("=" * 60)
    
    # Test 1: Initialize admin and find source
    source_id = test_admin_init()
    if not source_id:
        print("\n❌ CRITICAL: Cannot find Běžecké závody source. Testing aborted.")
        return
    
    # Use the specific source ID from user request if different
    if source_id != BEZECKY_ZAVOD_SOURCE_ID:
        print(f"\n⚠️ Note: Found source ID {source_id}, but user specified {BEZECKY_ZAVOD_SOURCE_ID}")
        print("Using user-specified ID for testing...")
        source_id = BEZECKY_ZAVOD_SOURCE_ID
    
    # Test 2: Run the scraper
    events_found = test_bezecky_zavod_scraper(source_id)
    
    if events_found == 0:
        print("\n⚠️ Warning: Scraper found 0 events. This might be expected if no running events are scheduled.")
    
    # Wait a moment for events to be saved
    time.sleep(2)
    
    # Test 3: Verify saved events
    saved_events = test_events_from_bezecky_zavod()
    
    # Test 4: Verify city filtering
    filtering_ok = test_vysocina_city_filtering()
    
    # Summary
    print("\n" + "=" * 60)
    print("📊 TEST SUMMARY")
    print("=" * 60)
    
    if events_found > 0:
        print(f"✅ Scraper executed successfully: {events_found} events found")
    else:
        print(f"⚠️ Scraper executed but found 0 events (may be expected)")
    
    if saved_events > 0:
        print(f"✅ Events properly saved: {saved_events} events in database")
    else:
        print(f"⚠️ No events found in database from Běžecké závody")
    
    if filtering_ok:
        print("✅ City filtering working correctly")
    else:
        print("❌ City filtering has issues")
    
    if saved_events >= 5:
        print("✅ Expected result achieved: ~5-15 running events from Vysočina")
    elif saved_events > 0:
        print(f"⚠️ Found {saved_events} events (expected ~5-15)")
    else:
        print("❌ No events found (expected ~5-15)")
    
    print(f"\n🎯 OVERALL: {'SUCCESS' if saved_events > 0 and filtering_ok else 'NEEDS ATTENTION'}")

if __name__ == "__main__":
    main()