#!/usr/bin/env python3
"""
Comprehensive backend test for Akce Vysočina MVP
Tests all scrapers and API endpoints with focus on InfoHumpolec and slug format verification
"""

import requests
import json
import base64
import time
from datetime import datetime
import re

# Configuration
BASE_URL = "https://events-vysocina.preview.emergentagent.com"
API_BASE = f"{BASE_URL}/api"
ADMIN_USER = "admin"
ADMIN_PASS = "Zizkov2Zizkov-"

def get_auth_headers():
    """Get Basic Auth headers for admin endpoints"""
    credentials = f"{ADMIN_USER}:{ADMIN_PASS}"
    encoded = base64.b64encode(credentials.encode()).decode()
    return {"Authorization": f"Basic {encoded}"}

def test_api_endpoint(endpoint, method="GET", headers=None, data=None):
    """Test API endpoint and return response"""
    url = f"{API_BASE}{endpoint}"
    try:
        if method == "GET":
            response = requests.get(url, headers=headers, timeout=30)
        elif method == "POST":
            response = requests.post(url, headers=headers, json=data, timeout=60)
        
        print(f"  {method} {endpoint} -> {response.status_code}")
        
        if response.status_code == 200:
            return response.json()
        else:
            print(f"    Error: {response.text}")
            return None
            
    except Exception as e:
        print(f"    Exception: {str(e)}")
        return None

def verify_slug_format(events):
    """Verify new slug format: {text}-{dd-mm-yyyy}-{hash6}"""
    valid_slugs = []
    invalid_slugs = []
    
    for event in events:
        slug = event.get('slug', '')
        # Expected format: text-dd-mm-yyyy-hash6
        pattern = r'^.+-\d{2}-\d{2}-\d{4}-[a-f0-9]{6}$'
        
        if re.match(pattern, slug):
            valid_slugs.append(slug)
        else:
            invalid_slugs.append(slug)
    
    return valid_slugs, invalid_slugs

def test_zdar_scraper_specifically():
    """Test specifically the Ždár scraper to debug the 0 events issue"""
    print("=== ŽDÁR NAD SÁZAVOU SCRAPER DEBUG TEST ===")
    print(f"Testing against: {BASE_URL}")
    print()
    
    # Test with specific source ID from the request
    source_id = "684bf21b-a212-4b7f-baf8-d7ecc1ede1bc"
    
    print(f"   Testing Ždár scraper with ID: {source_id}")
    print(f"   Expected URL: https://www.zdarns.cz/kultura-a-sport/dlouhodoby-kalendar-akci")
    print()
    
    # Test the scraper
    print("   Running Ždár scraper...")
    result = test_api_endpoint(f"/admin/sources/{source_id}/run", "POST", get_auth_headers())
    
    if result:
        events_found = result.get('eventsFound', 0)
        events_count = result.get('eventsCount', 0)
        print(f"   📊 Events found: {events_found}")
        print(f"   📊 Events count: {events_count}")
        
        if events_found == 0 and events_count == 0:
            print("   🚨 PROBLEM: Scraper returned 0 events!")
            print("   This indicates an issue with the page.evaluate() selectors.")
            print("   Expected: ~40+ events based on crawl data")
            print("   Issues to check:")
            print("     - h2 selectors for date headers")
            print("     - Date format regex: /\\d{1,2}\\s+\\w+,\\s+\\w+/")
            print("     - Event extraction under each date")
            return False
        else:
            print(f"   ✅ SUCCESS: Found {events_found or events_count} events")
            return True
    else:
        print("   ❌ Scraper failed to run")
        return False
    
    print()
    
    # Check if any Ždár events exist in database
    print("   Checking database for Ždár events...")
    events = test_api_endpoint("/events", "GET")
    if events:
        zdar_events = [e for e in events if e.get('city') == 'Ždár nad Sázavou']
        print(f"   📍 Ždár events in DB: {len(zdar_events)}")
        
        if zdar_events:
            print("   Sample Ždár events:")
            for event in zdar_events[:3]:
                print(f"     - {event.get('title', 'No title')} ({event.get('slug', 'No slug')})")
        else:
            print("   ⚠️  No Ždár events found in database")
    else:
        print("   ❌ Failed to get events from database")

def main():
    print("=== AKCE VYSOČINA BACKEND TEST ===")
    print(f"Testing against: {BASE_URL}")
    print(f"Admin credentials: {ADMIN_USER}:***")
    print()
    
    # Test 1: Initialize sources
    print("1. Testing /api/admin/init...")
    init_result = test_api_endpoint("/admin/init", "POST", get_auth_headers())
    if init_result:
        print(f"   ✅ Sources initialized: {len(init_result.get('sources', []))}")
    else:
        print("   ❌ Failed to initialize sources")
    print()
    
    # Test 2: Get all sources
    print("2. Getting all sources...")
    sources = test_api_endpoint("/admin/sources", "GET", get_auth_headers())
    if not sources:
        print("   ❌ Failed to get sources")
        return
    
    print(f"   ✅ Found {len(sources)} sources:")
    for source in sources:
        print(f"     - {source['name']} ({source['city']}) - {source['url']}")
    print()
    
    # Test Ždár scraper specifically
    test_zdar_scraper_specifically()
    
    # Test 3: Run all scrapers and collect results
    print("3. Running all scrapers...")
    scraper_results = {}
    
    for source in sources:
        source_id = source['id']
        source_name = source['name']
        
        print(f"   Testing {source_name}...")
        
        # Run scraper
        result = test_api_endpoint(f"/admin/sources/{source_id}/run", "POST", get_auth_headers())
        
        if result:
            events_found = result.get('eventsFound', 0)
            scraper_results[source_name] = events_found
            print(f"     ✅ Events found: {events_found}")
            
            # Special attention to InfoHumpolec
            if 'humpolec' in source_name.lower():
                if events_found == 0:
                    print(f"     ⚠️  InfoHumpolec returned 0 events - needs investigation")
                else:
                    print(f"     🎉 InfoHumpolec working! Found {events_found} events")
        else:
            scraper_results[source_name] = "ERROR"
            print(f"     ❌ Scraper failed")
        
        # Small delay between scrapers
        time.sleep(2)
    
    print()
    
    # Test 4: Verify events in database and slug format
    print("4. Verifying events and slug format...")
    
    # Get recent events
    events = test_api_endpoint("/events", "GET")
    if events:
        print(f"   ✅ Total events in database: {len(events)}")
        
        # Check slug format
        valid_slugs, invalid_slugs = verify_slug_format(events)
        print(f"   ✅ Valid slug format: {len(valid_slugs)}")
        print(f"   ❌ Invalid slug format: {len(invalid_slugs)}")
        
        if valid_slugs:
            print("   Sample valid slugs:")
            for slug in valid_slugs[:5]:
                print(f"     - {slug}")
        
        if invalid_slugs:
            print("   ⚠️  Invalid slugs found:")
            for slug in invalid_slugs[:5]:
                print(f"     - {slug}")
        
        # Check for InfoHumpolec events specifically
        humpolec_events = [e for e in events if e.get('city') == 'Humpolec']
        print(f"   📍 Humpolec events in DB: {len(humpolec_events)}")
        
        if humpolec_events:
            print("   Sample Humpolec events:")
            for event in humpolec_events[:3]:
                print(f"     - {event.get('title', 'No title')} ({event.get('slug', 'No slug')})")
    else:
        print("   ❌ Failed to get events")
    
    print()
    
    # Test 5: Test duplicate prevention
    print("5. Testing duplicate prevention...")
    
    # Find a source that had events
    test_source = None
    for source in sources:
        if scraper_results.get(source['name'], 0) > 0:
            test_source = source
            break
    
    if test_source:
        print(f"   Re-running {test_source['name']} to test duplicates...")
        
        # Get current event count
        events_before = test_api_endpoint("/events", "GET")
        count_before = len(events_before) if events_before else 0
        
        # Run scraper again
        result = test_api_endpoint(f"/admin/sources/{test_source['id']}/run", "POST", get_auth_headers())
        
        # Get event count after
        events_after = test_api_endpoint("/events", "GET")
        count_after = len(events_after) if events_after else 0
        
        if count_after == count_before:
            print(f"   ✅ No duplicates created ({count_before} -> {count_after})")
        else:
            print(f"   ⚠️  Event count changed ({count_before} -> {count_after})")
    else:
        print("   ⚠️  No working scraper found for duplicate test")
    
    print()
    
    # Test 6: Test other API endpoints
    print("6. Testing other API endpoints...")
    
    endpoints_to_test = [
        "/events/upcoming",
        "/categories", 
        "/cities",
        "/admin/stats"
    ]
    
    for endpoint in endpoints_to_test:
        headers = get_auth_headers() if endpoint.startswith('/admin') else None
        result = test_api_endpoint(endpoint, "GET", headers)
        if result:
            if endpoint == "/cities":
                cities = [city['city'] for city in result]
                print(f"     Cities found: {', '.join(cities)}")
                if 'Humpolec' in cities:
                    print(f"     ✅ Humpolec is in city list")
                else:
                    print(f"     ⚠️  Humpolec not in city list")
            elif endpoint == "/admin/stats":
                print(f"     Total events: {result.get('totalEvents', 0)}")
                print(f"     Upcoming events: {result.get('upcomingEvents', 0)}")
    
    print()
    
    # Summary
    print("=== SUMMARY ===")
    print("Scraper Results:")
    for name, count in scraper_results.items():
        if count == "ERROR":
            print(f"  ❌ {name}: ERROR")
        elif count == 0:
            if 'jihlava' in name.lower() and 'vismo' in name.lower():
                print(f"  ⚠️  {name}: 0 events (KNOWN ISSUE)")
            else:
                print(f"  ❌ {name}: 0 events")
        else:
            print(f"  ✅ {name}: {count} events")
    
    print()
    
    # Critical issues
    critical_issues = []
    
    # Check InfoHumpolec specifically
    humpolec_count = scraper_results.get('Info Humpolec', 0)
    if humpolec_count == 0:
        critical_issues.append("InfoHumpolec scraper returns 0 events - needs DOM selector debugging")
    
    # Check for invalid slugs
    if events and invalid_slugs:
        critical_issues.append(f"Found {len(invalid_slugs)} events with invalid slug format")
    
    if critical_issues:
        print("CRITICAL ISSUES:")
        for issue in critical_issues:
            print(f"  🚨 {issue}")
    else:
        print("✅ No critical issues found!")

if __name__ == "__main__":
    main()