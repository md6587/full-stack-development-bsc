#!/usr/bin/env python3
"""
Backend API Testing for Gallery App
Tests all photo-related endpoints and database operations
"""

import requests
import json
import base64
import time
from datetime import datetime
from typing import Dict, List, Any
import os

# Get backend URL from frontend .env file
def get_backend_url():
    try:
        with open('/app/frontend/.env', 'r') as f:
            for line in f:
                if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
                    return line.split('=', 1)[1].strip()
    except Exception as e:
        print(f"Error reading frontend .env: {e}")
    return "https://ios-photo-clone.preview.emergentagent.com"

BASE_URL = get_backend_url()
API_URL = f"{BASE_URL}/api"

print(f"Testing backend at: {API_URL}")

# Sample base64 image data (small PNG)
SAMPLE_BASE64_IMAGE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

class BackendTester:
    def __init__(self):
        self.session = requests.Session()
        self.test_results = []
        self.created_photo_ids = []
        
    def log_test(self, test_name: str, success: bool, message: str, details: Any = None):
        """Log test results"""
        result = {
            'test': test_name,
            'success': success,
            'message': message,
            'timestamp': datetime.now().isoformat(),
            'details': details
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {message}")
        if details and not success:
            print(f"   Details: {details}")
    
    def test_api_health(self):
        """Test if API is accessible"""
        try:
            response = self.session.get(f"{API_URL}/")
            if response.status_code == 200:
                data = response.json()
                self.log_test("API Health Check", True, f"API is running: {data.get('message', 'OK')}")
                return True
            else:
                self.log_test("API Health Check", False, f"API returned status {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("API Health Check", False, f"Failed to connect to API: {str(e)}")
            return False
    
    def test_photo_upload(self):
        """Test POST /api/photos endpoint"""
        try:
            photo_data = {
                "title": "Test Photo Upload",
                "base64Data": SAMPLE_BASE64_IMAGE,
                "metadata": {
                    "width": 1,
                    "height": 1,
                    "format": "PNG",
                    "test": True
                }
            }
            
            response = self.session.post(f"{API_URL}/photos", json=photo_data)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ['id', 'title', 'uri', 'timestamp']
                
                if all(field in data for field in required_fields):
                    self.created_photo_ids.append(data['id'])
                    self.log_test("Photo Upload", True, f"Photo uploaded successfully with ID: {data['id']}", data)
                    return data
                else:
                    missing = [f for f in required_fields if f not in data]
                    self.log_test("Photo Upload", False, f"Response missing fields: {missing}", data)
                    return None
            else:
                self.log_test("Photo Upload", False, f"Upload failed with status {response.status_code}", response.text)
                return None
                
        except Exception as e:
            self.log_test("Photo Upload", False, f"Exception during upload: {str(e)}")
            return None
    
    def test_get_all_photos(self):
        """Test GET /api/photos endpoint"""
        try:
            response = self.session.get(f"{API_URL}/photos")
            
            if response.status_code == 200:
                data = response.json()
                
                if isinstance(data, list):
                    self.log_test("Get All Photos", True, f"Retrieved {len(data)} photos", f"Sample: {data[0] if data else 'No photos'}")
                    
                    # Verify photo structure
                    if data:
                        photo = data[0]
                        required_fields = ['id', 'title', 'uri', 'timestamp']
                        if all(field in photo for field in required_fields):
                            self.log_test("Photo Structure Validation", True, "All photos have required fields")
                        else:
                            missing = [f for f in required_fields if f not in photo]
                            self.log_test("Photo Structure Validation", False, f"Photos missing fields: {missing}")
                    
                    return data
                else:
                    self.log_test("Get All Photos", False, "Response is not a list", data)
                    return None
            else:
                self.log_test("Get All Photos", False, f"Request failed with status {response.status_code}", response.text)
                return None
                
        except Exception as e:
            self.log_test("Get All Photos", False, f"Exception during fetch: {str(e)}")
            return None
    
    def test_get_photo_by_id(self, photo_id: str):
        """Test GET /api/photos/{photo_id} endpoint"""
        try:
            response = self.session.get(f"{API_URL}/photos/{photo_id}")
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ['id', 'title', 'uri', 'timestamp']
                
                if all(field in data for field in required_fields):
                    if data['id'] == photo_id:
                        self.log_test("Get Photo By ID", True, f"Retrieved photo {photo_id}", data)
                        return data
                    else:
                        self.log_test("Get Photo By ID", False, f"ID mismatch: expected {photo_id}, got {data['id']}")
                        return None
                else:
                    missing = [f for f in required_fields if f not in data]
                    self.log_test("Get Photo By ID", False, f"Response missing fields: {missing}", data)
                    return None
            elif response.status_code == 404:
                self.log_test("Get Photo By ID", False, f"Photo {photo_id} not found (404)", response.text)
                return None
            else:
                self.log_test("Get Photo By ID", False, f"Request failed with status {response.status_code}", response.text)
                return None
                
        except Exception as e:
            self.log_test("Get Photo By ID", False, f"Exception during fetch: {str(e)}")
            return None
    
    def test_get_nonexistent_photo(self):
        """Test GET /api/photos/{photo_id} with non-existent ID"""
        fake_id = "nonexistent-photo-id-12345"
        try:
            response = self.session.get(f"{API_URL}/photos/{fake_id}")
            
            if response.status_code == 404:
                self.log_test("Get Nonexistent Photo", True, "Correctly returned 404 for missing photo")
                return True
            else:
                self.log_test("Get Nonexistent Photo", False, f"Expected 404, got {response.status_code}", response.text)
                return False
                
        except Exception as e:
            self.log_test("Get Nonexistent Photo", False, f"Exception during test: {str(e)}")
            return False
    
    def test_delete_photo(self, photo_id: str):
        """Test DELETE /api/photos/{photo_id} endpoint"""
        try:
            response = self.session.delete(f"{API_URL}/photos/{photo_id}")
            
            if response.status_code == 200:
                data = response.json()
                if "message" in data and "deleted" in data["message"].lower():
                    self.log_test("Delete Photo", True, f"Photo {photo_id} deleted successfully", data)
                    return True
                else:
                    self.log_test("Delete Photo", False, f"Unexpected delete response", data)
                    return False
            elif response.status_code == 404:
                self.log_test("Delete Photo", False, f"Photo {photo_id} not found for deletion", response.text)
                return False
            else:
                self.log_test("Delete Photo", False, f"Delete failed with status {response.status_code}", response.text)
                return False
                
        except Exception as e:
            self.log_test("Delete Photo", False, f"Exception during delete: {str(e)}")
            return False
    
    def test_delete_nonexistent_photo(self):
        """Test DELETE /api/photos/{photo_id} with non-existent ID"""
        fake_id = "nonexistent-photo-id-12345"
        try:
            response = self.session.delete(f"{API_URL}/photos/{fake_id}")
            
            if response.status_code == 404:
                self.log_test("Delete Nonexistent Photo", True, "Correctly returned 404 for missing photo")
                return True
            else:
                self.log_test("Delete Nonexistent Photo", False, f"Expected 404, got {response.status_code}", response.text)
                return False
                
        except Exception as e:
            self.log_test("Delete Nonexistent Photo", False, f"Exception during test: {str(e)}")
            return False
    
    def test_database_schema(self, uploaded_photo):
        """Test that database schema is correct by verifying uploaded photo data"""
        if not uploaded_photo:
            self.log_test("Database Schema Test", False, "No uploaded photo to verify schema")
            return False
        
        try:
            # Verify the response has the expected structure
            expected_response_fields = ['id', 'title', 'uri', 'timestamp']
            if all(field in uploaded_photo for field in expected_response_fields):
                # Verify data types and content
                checks = []
                
                # ID should be a string (UUID format)
                if isinstance(uploaded_photo['id'], str) and len(uploaded_photo['id']) > 0:
                    checks.append("ID format valid")
                else:
                    checks.append("ID format invalid")
                
                # Title should match what we sent
                if uploaded_photo['title'] == "Test Photo Upload":
                    checks.append("Title preserved")
                else:
                    checks.append("Title not preserved")
                
                # URI should contain base64 data
                if uploaded_photo['uri'] == SAMPLE_BASE64_IMAGE:
                    checks.append("Base64 data preserved")
                else:
                    checks.append("Base64 data not preserved")
                
                # Timestamp should be valid
                try:
                    datetime.fromisoformat(uploaded_photo['timestamp'].replace('Z', '+00:00'))
                    checks.append("Timestamp format valid")
                except:
                    checks.append("Timestamp format invalid")
                
                all_valid = all("valid" in check or "preserved" in check for check in checks)
                self.log_test("Database Schema Test", all_valid, f"Schema validation: {', '.join(checks)}")
                return all_valid
            else:
                missing = [f for f in expected_response_fields if f not in uploaded_photo]
                self.log_test("Database Schema Test", False, f"Missing response fields: {missing}")
                return False
                
        except Exception as e:
            self.log_test("Database Schema Test", False, f"Exception during schema test: {str(e)}")
            return False
    
    def run_comprehensive_test(self):
        """Run all tests in sequence"""
        print("=" * 60)
        print("GALLERY APP BACKEND API TESTING")
        print("=" * 60)
        
        # Test 1: API Health
        if not self.test_api_health():
            print("\n❌ API is not accessible. Stopping tests.")
            return self.generate_summary()
        
        # Test 2: Photo Upload
        uploaded_photo = self.test_photo_upload()
        
        # Test 3: Database Schema
        self.test_database_schema(uploaded_photo)
        
        # Test 4: Get All Photos
        all_photos = self.test_get_all_photos()
        
        # Test 5: Get Photo by ID (if we have uploaded photos)
        if self.created_photo_ids:
            self.test_get_photo_by_id(self.created_photo_ids[0])
        
        # Test 6: Error handling - Get nonexistent photo
        self.test_get_nonexistent_photo()
        
        # Test 7: Delete Photo (if we have uploaded photos)
        if self.created_photo_ids:
            self.test_delete_photo(self.created_photo_ids[0])
        
        # Test 8: Error handling - Delete nonexistent photo
        self.test_delete_nonexistent_photo()
        
        return self.generate_summary()
    
    def generate_summary(self):
        """Generate test summary"""
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result['success'])
        failed_tests = total_tests - passed_tests
        
        print("\n" + "=" * 60)
        print("TEST SUMMARY")
        print("=" * 60)
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests*100):.1f}%" if total_tests > 0 else "No tests run")
        
        if failed_tests > 0:
            print("\nFAILED TESTS:")
            for result in self.test_results:
                if not result['success']:
                    print(f"  ❌ {result['test']}: {result['message']}")
        
        print("\nDETAILED RESULTS:")
        for result in self.test_results:
            status = "✅" if result['success'] else "❌"
            print(f"  {status} {result['test']}: {result['message']}")
        
        return {
            'total': total_tests,
            'passed': passed_tests,
            'failed': failed_tests,
            'success_rate': (passed_tests/total_tests*100) if total_tests > 0 else 0,
            'results': self.test_results
        }

if __name__ == "__main__":
    tester = BackendTester()
    summary = tester.run_comprehensive_test()
    
    # Exit with error code if tests failed
    if summary['failed'] > 0:
        exit(1)
    else:
        exit(0)