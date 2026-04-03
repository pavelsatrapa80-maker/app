#!/usr/bin/env python3
"""
Backend test for MDKO Havlíčkův Brod scraper
Tests the new scraper for Městské divadlo a kino Ostrov (MDKO) in Havlíčkův Brod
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

# MDKO source ID from user request
MDKO_SOURCE_ID = "54a08faa-ca0d-4dfd-839b-0e8e92fec99b"

def get_auth_headers():
    """Get Basic Auth headers for admin endpoints"""
    credentials = f"{ADMIN_USER}:{ADMIN_PASS}"
    encoded_credentials = base64.b64encode(credentials.encode()).decode()
    return {
        "Authorization": f"Basic {encoded_credentials}",
        "Content-Type": "application/json"
    }

def test_admin_init():
    """Test admin initialization to ensure MDKO source exists"""
    print("🔧 Testing admin initialization...")
    
    try:
        response = requests.post(f"{BASE_URL}/admin/init", headers=get_auth_headers())
        
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Admin init successful: {data.get('message', 'OK')}")
            
            # Check if MDKO source exists
            sources = data.get('sources', [])
            mdko_source = None
            for source in sources:
                if 'mdko.cz' in source.get('url', ''):
                    mdko_source = source
                    break
            
            if mdko_source:
                print(f"✅ MDKO source found: {mdko_source['name']}")
                print(f"   - ID: {mdko_source['id']}")
                print(f"   - URL: {mdko_source['url']}")
                print(f"   - City: {mdko_source['city']}")
                return mdko_source['id']
            else:
                print("❌ MDKO source not found in initialized sources")
                return None
        else:
            print(f"❌ Admin init failed: {response.status_code} - {response.text}")
            return None
            
    except Exception as e:
        print(f"❌ Error in admin init: {str(e)}")
        return None

def test_mdko_scraper(source_id):
    """Test the MDKO scraper"""
    print(f"\n🎭 Testing MDKO scraper (ID: {source_id})...")
    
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

def test_events_from_mdko():
    """Test that events from MDKO were properly saved"""
    print(f"\n📊 Testing saved events from MDKO...")
    
    try:
        # Get all events
        response = requests.get(f"{BASE_URL}/events")
        
        if response.status_code == 200:
            events = response.json()
            
            # Filter events from MDKO source
            mdko_events = [e for e in events if e.get('sourceName') == 'MDKO Havlíčkův Brod']
            
            print(f"✅ Found {len(mdko_events)} events from MDKO Havlíčkův Brod")
            
            if mdko_events:
                print("\n📋 Sample events:")
                for i, event in enumerate(mdko_events[:5]):  # Show first 5 events
                    print(f"   {i+1}. {event['title']}")
                    print(f"      - City: {event['city']}")
                    print(f"      - Date: {event['startAt']}")
                    print(f"      - Category: {event['category']}")
                    print(f"      - Slug: {event['slug']}")
                    print(f"      - Source: {event['sourceName']}")
                    print(f"      - Venue: {event.get('venueName', 'N/A')}")
                    print()
                
                # Check that all events are in Havlíčkův Brod
                wrong_city = [e for e in mdko_events if e.get('city') != 'Havlíčkův Brod']
                if wrong_city:
                    print(f"❌ Error: {len(wrong_city)} events are not in Havlíčkův Brod")
                    for event in wrong_city[:3]:
                        print(f"      - {event['title']} in {event['city']}")
                else:
                    print("✅ All events correctly set to city: 'Havlíčkův Brod'")
                
                # Check categories
                categories = set(e['category'] for e in mdko_events)
                print(f"🎭 Categories found: {', '.join(sorted(categories))}")
                
                expected_categories = {'divadlo', 'hudba', 'kultura', 'pro-deti', 'vzdělání', 'zábava'}
                unexpected_categories = categories - expected_categories
                if unexpected_categories:
                    print(f"⚠️ Warning: Unexpected categories: {', '.join(unexpected_categories)}")
                else:
                    print("✅ All categories are expected MDKO categories")
                
                # Check slug format
                invalid_slugs = []
                for event in mdko_events:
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
                
                # Check venue name
                wrong_venue = [e for e in mdko_events if e.get('venueName') != 'MDKO - Městské divadlo a kino Ostrov']
                if wrong_venue:
                    print(f"⚠️ Warning: {len(wrong_venue)} events have incorrect venue name")
                else:
                    print("✅ All events have correct venue name: 'MDKO - Městské divadlo a kino Ostrov'")
                
            return len(mdko_events)
        else:
            print(f"❌ Failed to get events: {response.status_code} - {response.text}")
            return 0
            
    except Exception as e:
        print(f"❌ Error getting events: {str(e)}")
        return 0

def test_date_parsing():
    """Test that date parsing works correctly for MDKO format"""
    print(f"\n📅 Testing date parsing...")
    
    try:
        response = requests.get(f"{BASE_URL}/events")
        
        if response.status_code == 200:
            events = response.json()
            mdko_events = [e for e in events if e.get('sourceName') == 'MDKO Havlíčkův Brod']
            
            if not mdko_events:
                print("⚠️ No MDKO events found to test date parsing")
                return True
            
            print(f"✅ Testing date parsing on {len(mdko_events)} events")
            
            invalid_dates = []
            future_events = 0
            
            for event in mdko_events:
                start_at = event.get('startAt')
                if not start_at:
                    invalid_dates.append(event['title'])
                    continue
                
                try:
                    # Parse the ISO date string
                    event_date = datetime.fromisoformat(start_at.replace('Z', '+00:00'))
                    if event_date > datetime.now():
                        future_events += 1
                except:
                    invalid_dates.append(event['title'])
            
            if invalid_dates:
                print(f"❌ Error: {len(invalid_dates)} events have invalid dates")
                for title in invalid_dates[:3]:
                    print(f"      - {title}")
                return False
            else:
                print("✅ All events have valid dates")
            
            print(f"✅ Found {future_events} future events (past events should be skipped)")
            return True
                
        else:
            print(f"❌ Failed to get events for date parsing test: {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing date parsing: {str(e)}")
        return False

def test_deduplication():
    """Test that no duplicate events exist"""
    print(f"\n🔄 Testing deduplication...")
    
    try:
        response = requests.get(f"{BASE_URL}/events")
        
        if response.status_code == 200:
            events = response.json()
            mdko_events = [e for e in events if e.get('sourceName') == 'MDKO Havlíčkův Brod']
            
            if not mdko_events:
                print("⚠️ No MDKO events found to test deduplication")
                return True
            
            # Check for duplicate slugs
            slugs = [e.get('slug') for e in mdko_events]
            unique_slugs = set(slugs)
            
            if len(slugs) != len(unique_slugs):
                duplicates = len(slugs) - len(unique_slugs)
                print(f"❌ Error: Found {duplicates} duplicate events (same slug)")
                return False
            else:
                print(f"✅ No duplicate events found ({len(slugs)} unique events)")
                return True
                
        else:
            print(f"❌ Failed to get events for deduplication test: {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing deduplication: {str(e)}")
        return False

def main():
    """Main test function"""
    print("🧪 TESTING MDKO HAVLÍČKŮV BROD SCRAPER")
    print("=" * 60)
    
    # Test 1: Initialize admin and find source
    source_id = test_admin_init()
    if not source_id:
        print("\n❌ CRITICAL: Cannot find MDKO source. Testing aborted.")
        return
    
    # Use the specific source ID from user request if different
    if source_id != MDKO_SOURCE_ID:
        print(f"\n⚠️ Note: Found source ID {source_id}, but user specified {MDKO_SOURCE_ID}")
        print("Using user-specified ID for testing...")
        source_id = MDKO_SOURCE_ID
    
    # Test 2: Run the scraper
    events_found = test_mdko_scraper(source_id)
    
    if events_found == 0:
        print("\n⚠️ Warning: Scraper found 0 events. This might indicate an issue.")
    
    # Wait a moment for events to be saved
    time.sleep(2)
    
    # Test 3: Verify saved events
    saved_events = test_events_from_mdko()
    
    # Test 4: Verify date parsing
    date_parsing_ok = test_date_parsing()
    
    # Test 5: Verify deduplication
    deduplication_ok = test_deduplication()
    
    # Summary
    print("\n" + "=" * 60)
    print("📊 TEST SUMMARY")
    print("=" * 60)
    
    if events_found > 0:
        print(f"✅ Scraper executed successfully: {events_found} events found")
    else:
        print(f"❌ Scraper executed but found 0 events")
    
    if saved_events > 0:
        print(f"✅ Events properly saved: {saved_events} events in database")
    else:
        print(f"❌ No events found in database from MDKO")
    
    if date_parsing_ok:
        print("✅ Date parsing working correctly")
    else:
        print("❌ Date parsing has issues")
    
    if deduplication_ok:
        print("✅ Deduplication working correctly")
    else:
        print("❌ Deduplication has issues")
    
    # Expected results check
    if 15 <= saved_events <= 25:
        print("✅ Expected result achieved: ~15-20 divadelní představení/koncerty")
    elif saved_events > 0:
        print(f"⚠️ Found {saved_events} events (expected ~15-20)")
    else:
        print("❌ No events found (expected ~15-20)")
    
    overall_success = (saved_events > 0 and date_parsing_ok and deduplication_ok)
    print(f"\n🎯 OVERALL: {'SUCCESS' if overall_success else 'NEEDS ATTENTION'}")

if __name__ == "__main__":
    main()