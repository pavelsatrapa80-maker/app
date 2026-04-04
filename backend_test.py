#!/usr/bin/env python3
"""
Backend test script for HDJ (Horácké divadlo Jihlava) scraper
Tests the newly added HDJ scraper functionality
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
HDJ_SOURCE_ID = "a7b0913c-6bf3-4acd-b902-8caf745c8efb"

def get_auth_headers():
    """Get Basic Auth headers"""
    credentials = f"{ADMIN_USER}:{ADMIN_PASS}"
    encoded_credentials = base64.b64encode(credentials.encode()).decode()
    return {
        "Authorization": f"Basic {encoded_credentials}",
        "Content-Type": "application/json"
    }

def test_hdj_scraper():
    """Test HDJ scraper functionality"""
    print("🎭 TESTING HDJ (Horácké divadlo Jihlava) SCRAPER")
    print("=" * 60)
    
    try:
        # 1. Test admin authentication
        print("\n1. Testing admin authentication...")
        response = requests.get(f"{BASE_URL}/admin/stats", headers=get_auth_headers())
        if response.status_code == 200:
            print("✅ Admin authentication successful")
            stats = response.json()
            print(f"   Current total events: {stats.get('totalEvents', 0)}")
        else:
            print(f"❌ Admin authentication failed: {response.status_code}")
            return False
            
        # 2. Check if HDJ source exists
        print("\n2. Checking HDJ source...")
        response = requests.get(f"{BASE_URL}/admin/sources", headers=get_auth_headers())
        if response.status_code == 200:
            sources = response.json()
            hdj_source = None
            for source in sources:
                if source.get('id') == HDJ_SOURCE_ID:
                    hdj_source = source
                    break
            
            if hdj_source:
                print("✅ HDJ source found:")
                print(f"   ID: {hdj_source.get('id')}")
                print(f"   Name: {hdj_source.get('name')}")
                print(f"   URL: {hdj_source.get('url')}")
                print(f"   City: {hdj_source.get('city')}")
                print(f"   Active: {hdj_source.get('isActive')}")
                print(f"   Last run: {hdj_source.get('lastRunAt', 'Never')}")
                print(f"   Last status: {hdj_source.get('lastStatus', 'Unknown')}")
                print(f"   Events found: {hdj_source.get('eventsFound', 0)}")
            else:
                print(f"❌ HDJ source with ID {HDJ_SOURCE_ID} not found")
                print("Available sources:")
                for source in sources:
                    if 'hdj' in source.get('name', '').lower() or 'horácké' in source.get('name', '').lower():
                        print(f"   - {source.get('name')} (ID: {source.get('id')})")
                return False
        else:
            print(f"❌ Failed to get sources: {response.status_code}")
            return False
            
        # 3. Get events count before scraping
        print("\n3. Getting events count before scraping...")
        response = requests.get(f"{BASE_URL}/events?city=Jihlava")
        if response.status_code == 200:
            events_before = len(response.json())
            print(f"✅ Events in Jihlava before scraping: {events_before}")
        else:
            events_before = 0
            print(f"⚠️  Could not get events count: {response.status_code}")
            
        # 4. Run HDJ scraper
        print("\n4. Running HDJ scraper...")
        print("   This may take a while as it scrapes 3 months of data...")
        start_time = time.time()
        
        response = requests.post(
            f"{BASE_URL}/admin/sources/{HDJ_SOURCE_ID}/run",
            headers=get_auth_headers()
        )
        
        end_time = time.time()
        duration = end_time - start_time
        
        if response.status_code == 200:
            result = response.json()
            events_found = result.get('eventsFound', 0)
            print(f"✅ HDJ scraper completed successfully!")
            print(f"   Duration: {duration:.1f} seconds")
            print(f"   Events found: {events_found}")
            print(f"   Message: {result.get('message', 'No message')}")
            
            if events_found == 0:
                print("⚠️  WARNING: No events found - this might indicate an issue")
            elif events_found < 50:
                print("⚠️  WARNING: Low number of events found - expected ~80-120")
            elif events_found > 150:
                print("⚠️  WARNING: High number of events found - might include duplicates")
            else:
                print("✅ Event count looks reasonable")
                
        else:
            print(f"❌ HDJ scraper failed: {response.status_code}")
            try:
                error_data = response.json()
                print(f"   Error: {error_data.get('error', 'Unknown error')}")
            except:
                print(f"   Response: {response.text}")
            return False
            
        # 5. Verify HDJ events in database
        print("\n5. Verifying HDJ events in database...")
        
        # Get all events from Jihlava
        response = requests.get(f"{BASE_URL}/events?city=Jihlava")
        if response.status_code == 200:
            all_jihlava_events = response.json()
            events_after = len(all_jihlava_events)
            print(f"✅ Total events in Jihlava after scraping: {events_after}")
            print(f"   New events added: {events_after - events_before}")
            
            # Filter HDJ events
            hdj_events = [e for e in all_jihlava_events 
                         if 'horácké' in e.get('extendedProps', {}).get('description', '').lower() or
                            'hdj' in str(e.get('url', '')).lower() or
                            'horácké divadlo' in e.get('title', '').lower()]
            
            print(f"   HDJ-related events found: {len(hdj_events)}")
            
            if hdj_events:
                print("\n   Sample HDJ events:")
                for i, event in enumerate(hdj_events[:5]):  # Show first 5
                    props = event.get('extendedProps', {})
                    print(f"   {i+1}. {event.get('title', 'No title')}")
                    print(f"      Date: {event.get('start', 'No date')}")
                    print(f"      Venue: {props.get('venueName', 'No venue')}")
                    print(f"      Category: {props.get('category', 'No category')}")
                    print(f"      URL: {event.get('url', 'No URL')}")
                    print()
        else:
            print(f"❌ Failed to get events after scraping: {response.status_code}")
            
        # 6. Test specific HDJ event data quality
        print("\n6. Testing HDJ event data quality...")
        
        # Get events with HDJ source name
        response = requests.get(f"{BASE_URL}/events/list?limit=100")
        if response.status_code == 200:
            all_events = response.json()
            hdj_source_events = [e for e in all_events if e.get('sourceName') == 'Horácké divadlo Jihlava']
            
            print(f"✅ Events with HDJ source name: {len(hdj_source_events)}")
            
            if hdj_source_events:
                # Check data quality
                categories_found = set()
                cities_found = set()
                venues_found = set()
                slug_formats = []
                
                for event in hdj_source_events[:10]:  # Check first 10
                    categories_found.add(event.get('category'))
                    cities_found.add(event.get('city'))
                    venues_found.add(event.get('venueName'))
                    
                    # Check slug format
                    slug = event.get('slug', '')
                    if slug:
                        parts = slug.split('-')
                        if len(parts) >= 3:
                            # Should end with 6-character hash
                            hash_part = parts[-1]
                            if len(hash_part) == 6:
                                slug_formats.append("✅ Correct")
                            else:
                                slug_formats.append(f"❌ Wrong hash length: {len(hash_part)}")
                        else:
                            slug_formats.append("❌ Wrong format")
                
                print(f"\n   Data Quality Check:")
                print(f"   Categories found: {sorted(categories_found)}")
                print(f"   Cities found: {sorted(cities_found)}")
                print(f"   Venues found: {sorted(venues_found)}")
                print(f"   Slug format check: {slug_formats[:5]}")
                
                # Verify expected categories
                expected_categories = {'divadlo', 'hudba', 'pro-deti'}
                found_categories = categories_found & expected_categories
                print(f"   Expected categories found: {found_categories}")
                
                # Verify all events are in Jihlava
                if cities_found == {'Jihlava'}:
                    print("   ✅ All events correctly set to Jihlava")
                else:
                    print(f"   ❌ Wrong cities found: {cities_found}")
                    
        else:
            print(f"❌ Failed to get event list: {response.status_code}")
            
        # 7. Test date parsing
        print("\n7. Testing date parsing...")
        response = requests.get(f"{BASE_URL}/events/list?limit=50")
        if response.status_code == 200:
            all_events = response.json()
            hdj_events = [e for e in all_events if e.get('sourceName') == 'Horácké divadlo Jihlava']
            
            future_events = 0
            past_events = 0
            invalid_dates = 0
            now = datetime.now()
            
            for event in hdj_events:
                start_at = event.get('startAt')
                if start_at:
                    try:
                        event_date = datetime.fromisoformat(start_at.replace('Z', '+00:00'))
                        if event_date > now:
                            future_events += 1
                        else:
                            past_events += 1
                    except:
                        invalid_dates += 1
                else:
                    invalid_dates += 1
                    
            print(f"   Future events: {future_events}")
            print(f"   Past events: {past_events}")
            print(f"   Invalid dates: {invalid_dates}")
            
            if invalid_dates == 0:
                print("   ✅ All dates parsed correctly")
            else:
                print(f"   ❌ {invalid_dates} events have invalid dates")
                
            if past_events > 0:
                print(f"   ⚠️  {past_events} past events found (should be skipped)")
        else:
            print(f"❌ Failed to get events for date testing: {response.status_code}")
            
        # 8. Test deduplication
        print("\n8. Testing deduplication...")
        print("   Running scraper again to test duplicate prevention...")
        
        response = requests.post(
            f"{BASE_URL}/admin/sources/{HDJ_SOURCE_ID}/run",
            headers=get_auth_headers()
        )
        
        if response.status_code == 200:
            result = response.json()
            second_run_events = result.get('eventsFound', 0)
            print(f"✅ Second scraper run completed")
            print(f"   Events found in second run: {second_run_events}")
            
            # Get final count
            response = requests.get(f"{BASE_URL}/events?city=Jihlava")
            if response.status_code == 200:
                final_events = len(response.json())
                print(f"   Final total events in Jihlava: {final_events}")
                
                if final_events == events_after:
                    print("   ✅ No duplicates created - deduplication working")
                else:
                    print(f"   ❌ Possible duplicates: {final_events - events_after} new events")
            else:
                print("   ⚠️  Could not verify final count")
        else:
            print(f"❌ Second scraper run failed: {response.status_code}")
            
        print("\n" + "=" * 60)
        print("🎭 HDJ SCRAPER TEST COMPLETED")
        return True
        
    except Exception as e:
        print(f"❌ Test failed with exception: {str(e)}")
        return False

if __name__ == "__main__":
    success = test_hdj_scraper()
    if success:
        print("✅ All tests completed successfully!")
    else:
        print("❌ Some tests failed!")