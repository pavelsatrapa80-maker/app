#!/usr/bin/env python3
"""
Backend test for Běžecké závody Vysočina scraper
Tests the specific scenarios mentioned in the review request
"""

import requests
import json
import base64
import time
import os
from datetime import datetime

# Configuration - read from environment variable
BASE_URL = os.environ.get('NEXT_PUBLIC_BASE_URL', 'http://localhost:3000')
API_BASE = f"{BASE_URL}/api"

# Admin credentials
ADMIN_USER = "admin"
ADMIN_PASS = "Zizkov2Zizkov-"
AUTH_HEADER = {
    'Authorization': f'Basic {base64.b64encode(f"{ADMIN_USER}:{ADMIN_PASS}".encode()).decode()}'
}

# Běžecké závody scraper source ID
BEZECKY_ZAVOD_SOURCE_ID = "9808011a-45c2-4739-a333-fac849ad4864"

def test_scraper_run():
    """Test 1: Spustit scraper a ověřit základní funkčnost"""
    print("🏃 TEST 1: Running Běžecké závody scraper...")
    
    try:
        url = f"{API_BASE}/admin/sources/{BEZECKY_ZAVOD_SOURCE_ID}/run"
        response = requests.post(url, headers=AUTH_HEADER, timeout=120)
        
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.text}")
        
        if response.status_code == 200:
            data = response.json()
            events_found = data.get('eventsFound', 0)
            print(f"✅ Scraper completed successfully")
            print(f"📊 Events found: {events_found}")
            
            if events_found >= 25:
                print(f"✅ Expected ≥25 events, got {events_found}")
                return True, events_found
            else:
                print(f"❌ Expected ≥25 events, got only {events_found}")
                return False, events_found
        else:
            print(f"❌ Scraper failed with status {response.status_code}")
            return False, 0
            
    except Exception as e:
        print(f"❌ Error running scraper: {e}")
        return False, 0

def test_borovska_desitka_in_db():
    """Test 2: Zkontrolovat přítomnost 'Borovská desítka' v DB pomocí API"""
    print("\n🔍 TEST 2: Checking for 'Borovská desítka' in database...")
    
    try:
        # Search for events with "borovsk" in the title
        url = f"{API_BASE}/events"
        params = {'search': 'borovsk'}
        response = requests.get(url, params=params, timeout=30)
        
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            events = response.json()
            print(f"📊 Found {len(events)} events matching 'borovsk'")
            
            borovska_events = []
            for event in events:
                if 'borovsk' in event.get('title', '').lower():
                    borovska_events.append(event)
                    print(f"📅 Found: {event.get('title')} in {event.get('extendedProps', {}).get('venueName', 'N/A')}")
                    print(f"   Start: {event.get('start')}")
                    
            if borovska_events:
                # Check for specific event
                for event in borovska_events:
                    title = event.get('title', '')
                    venue = event.get('extendedProps', {}).get('venueName', '')
                    start_date = event.get('start', '')
                    
                    if 'desítka' in title.lower() and 'havlíčkov' in venue.lower():
                        print(f"✅ Found 'Borovská desítka' event!")
                        print(f"   Title: {title}")
                        print(f"   Venue: {venue}")
                        print(f"   Date: {start_date}")
                        
                        # Check if date is in July 2026
                        if '2026-07' in start_date:
                            print(f"✅ Date is correctly in July 2026")
                            return True, event
                        else:
                            print(f"❌ Date is not in July 2026: {start_date}")
                            return False, event
                
                print(f"❌ 'Borovská desítka' from Havlíčkova Borová not found")
                return False, None
            else:
                print(f"❌ No events matching 'borovsk' found")
                return False, None
        else:
            print(f"❌ API request failed with status {response.status_code}")
            return False, None
            
    except Exception as e:
        print(f"❌ Error searching for Borovská desítka: {e}")
        return False, None

def test_api_search_endpoint():
    """Test 3: API endpoint pro vyhledávání"""
    print("\n🔍 TEST 3: Testing API search endpoint...")
    
    try:
        url = f"{API_BASE}/events"
        params = {'search': 'borovsk'}
        response = requests.get(url, params=params, timeout=30)
        
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            events = response.json()
            print(f"📊 Search returned {len(events)} events")
            
            if len(events) >= 1:
                print(f"✅ Expected ≥1 result, got {len(events)}")
                
                # Check if any event has Havlíčkova Borová as venue
                for event in events:
                    venue = event.get('extendedProps', {}).get('venueName', '')
                    if 'havlíčkov' in venue.lower() and 'borov' in venue.lower():
                        print(f"✅ Found event with venueName: {venue}")
                        return True, events
                
                print(f"❌ No event with 'Havlíčkova Borová' venue found")
                return False, events
            else:
                print(f"❌ Expected ≥1 result, got {len(events)}")
                return False, events
        else:
            print(f"❌ API request failed with status {response.status_code}")
            return False, None
            
    except Exception as e:
        print(f"❌ Error testing search endpoint: {e}")
        return False, None

def test_cities_list():
    """Test 4: Ověřit město v seznamu měst"""
    print("\n🏙️ TEST 4: Checking cities list...")
    
    try:
        url = f"{API_BASE}/cities"
        response = requests.get(url, timeout=30)
        
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            cities = response.json()
            print(f"📊 Found {len(cities)} cities")
            
            havlickova_borova_found = False
            for city_data in cities:
                city_name = city_data.get('city', '')
                count = city_data.get('count', 0)
                
                if 'havlíčkov' in city_name.lower() and 'borov' in city_name.lower():
                    print(f"✅ Found 'Havlíčkova Borová' in cities list with {count} events")
                    havlickova_borova_found = True
                    break
            
            if havlickova_borova_found:
                return True, cities
            else:
                print(f"❌ 'Havlíčkova Borová' not found in cities list")
                print("Available cities:")
                for city_data in cities[:10]:  # Show first 10 cities
                    print(f"  - {city_data.get('city', 'N/A')} ({city_data.get('count', 0)} events)")
                return False, cities
        else:
            print(f"❌ API request failed with status {response.status_code}")
            return False, None
            
    except Exception as e:
        print(f"❌ Error checking cities list: {e}")
        return False, None

def test_date_verification():
    """Test 5: Ověřit správné datum (kritické!)"""
    print("\n📅 TEST 5: Verifying correct date for Borovská desítka...")
    
    try:
        # Search for the specific event
        url = f"{API_BASE}/events"
        params = {'search': 'borovská desítka'}
        response = requests.get(url, params=params, timeout=30)
        
        if response.status_code == 200:
            events = response.json()
            
            for event in events:
                title = event.get('title', '')
                venue = event.get('extendedProps', {}).get('venueName', '')
                start_date = event.get('start', '')
                
                if 'desítka' in title.lower() and 'havlíčkov' in venue.lower():
                    print(f"📅 Found event: {title}")
                    print(f"   Venue: {venue}")
                    print(f"   Start date: {start_date}")
                    
                    # Parse the date
                    try:
                        if start_date:
                            # Handle both ISO format and date-only format
                            if 'T' in start_date:
                                event_date = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
                            else:
                                event_date = datetime.fromisoformat(start_date)
                            
                            print(f"   Parsed date: {event_date}")
                            print(f"   Month: {event_date.month} (should be 7 for July)")
                            print(f"   Day: {event_date.day} (should be 25)")
                            print(f"   Year: {event_date.year} (should be 2026)")
                            
                            # Check if it's July 25, 2026
                            if (event_date.year == 2026 and 
                                event_date.month == 7 and 
                                event_date.day == 25):
                                print(f"✅ Date is correct: July 25, 2026")
                                return True, event_date
                            else:
                                print(f"❌ Date is incorrect!")
                                print(f"   Expected: July 25, 2026 (2026-07-25)")
                                print(f"   Got: {event_date.strftime('%B %d, %Y')} ({event_date.strftime('%Y-%m-%d')})")
                                return False, event_date
                        else:
                            print(f"❌ No start date found for event")
                            return False, None
                            
                    except Exception as date_error:
                        print(f"❌ Error parsing date '{start_date}': {date_error}")
                        return False, None
            
            print(f"❌ Borovská desítka event not found")
            return False, None
        else:
            print(f"❌ API request failed with status {response.status_code}")
            return False, None
            
    except Exception as e:
        print(f"❌ Error verifying date: {e}")
        return False, None

def test_slug_format():
    """Test 6: Ověřit slug formát"""
    print("\n🔗 TEST 6: Verifying slug format...")
    
    try:
        # Search for Borovská desítka
        url = f"{API_BASE}/events"
        params = {'search': 'borovská desítka'}
        response = requests.get(url, params=params, timeout=30)
        
        if response.status_code == 200:
            events = response.json()
            
            for event in events:
                title = event.get('title', '')
                venue = event.get('extendedProps', {}).get('venueName', '')
                slug = event.get('extendedProps', {}).get('slug', '')
                
                if 'desítka' in title.lower() and 'havlíčkov' in venue.lower():
                    print(f"🔗 Found event slug: {slug}")
                    
                    # Check slug format: {nazev}-{nazev}-{dd}-{mm}-{yyyy}-{hash6}
                    parts = slug.split('-')
                    if len(parts) >= 6:  # borovska-desitka-25-07-2026-hash6
                        # Extract date parts (last 4 parts: dd-mm-yyyy-hash)
                        try:
                            day = parts[-4]
                            month = parts[-3] 
                            year = parts[-2]
                            hash_part = parts[-1]
                            
                            print(f"   Day: {day}")
                            print(f"   Month: {month}")
                            print(f"   Year: {year}")
                            print(f"   Hash: {hash_part}")
                            
                            # Verify format
                            if (day == "25" and month == "07" and year == "2026" and 
                                len(hash_part) == 6):
                                print(f"✅ Slug format is correct: {slug}")
                                return True, slug
                            else:
                                print(f"❌ Slug format is incorrect")
                                return False, slug
                                
                        except Exception as parse_error:
                            print(f"❌ Error parsing slug: {parse_error}")
                            return False, slug
                    else:
                        print(f"❌ Slug doesn't have expected number of parts: {len(parts)}")
                        return False, slug
            
            print(f"❌ Borovská desítka event not found for slug verification")
            return False, None
        else:
            print(f"❌ API request failed with status {response.status_code}")
            return False, None
            
    except Exception as e:
        print(f"❌ Error verifying slug format: {e}")
        return False, None

def main():
    """Run all tests"""
    print("🏃‍♂️ BĚŽECKÉ ZÁVODY VYSOČINA SCRAPER TEST")
    print("=" * 50)
    
    results = {}
    
    # Test 1: Run scraper
    success, events_count = test_scraper_run()
    results['scraper_run'] = {'success': success, 'events_count': events_count}
    
    # Wait a bit for data to be processed
    if success:
        print("\n⏳ Waiting 5 seconds for data to be processed...")
        time.sleep(5)
    
    # Test 2: Check Borovská desítka in DB
    success, event_data = test_borovska_desitka_in_db()
    results['borovska_in_db'] = {'success': success, 'event_data': event_data}
    
    # Test 3: API search endpoint
    success, search_results = test_api_search_endpoint()
    results['api_search'] = {'success': success, 'results_count': len(search_results) if search_results else 0}
    
    # Test 4: Cities list
    success, cities_data = test_cities_list()
    results['cities_list'] = {'success': success, 'cities_count': len(cities_data) if cities_data else 0}
    
    # Test 5: Date verification
    success, date_data = test_date_verification()
    results['date_verification'] = {'success': success, 'date': str(date_data) if date_data else None}
    
    # Test 6: Slug format
    success, slug_data = test_slug_format()
    results['slug_format'] = {'success': success, 'slug': slug_data}
    
    # Summary
    print("\n" + "=" * 50)
    print("📊 TEST SUMMARY")
    print("=" * 50)
    
    total_tests = len(results)
    passed_tests = sum(1 for r in results.values() if r['success'])
    
    for test_name, result in results.items():
        status = "✅ PASS" if result['success'] else "❌ FAIL"
        print(f"{test_name}: {status}")
    
    print(f"\n🎯 OVERALL RESULT: {passed_tests}/{total_tests} tests passed")
    
    if passed_tests == total_tests:
        print("🎉 ALL TESTS PASSED! Běžecké závody scraper is working correctly.")
        return True
    else:
        print("⚠️  SOME TESTS FAILED! Check the issues above.")
        return False

if __name__ == "__main__":
    main()