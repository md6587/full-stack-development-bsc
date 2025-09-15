from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Define Models
class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class StatusCheckCreate(BaseModel):
    client_name: str

class Photo(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    base64Data: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    metadata: Optional[dict] = {}

class PhotoCreate(BaseModel):
    title: str
    base64Data: str
    metadata: Optional[dict] = {}

class PhotoResponse(BaseModel):
    id: str
    title: str
    uri: str
    timestamp: datetime

# Existing routes
@api_router.get("/")
async def root():
    return {"message": "Gallery API is running"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.dict()
    status_obj = StatusCheck(**status_dict)
    _ = await db.status_checks.insert_one(status_obj.dict())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find().to_list(1000)
    return [StatusCheck(**status_check) for status_check in status_checks]

# Photo routes
@api_router.post("/photos", response_model=PhotoResponse)
async def create_photo(photo_data: PhotoCreate):
    """Upload a new photo"""
    try:
        photo_dict = photo_data.dict()
        photo_obj = Photo(**photo_dict)
        
        # Insert into database
        result = await db.photos.insert_one(photo_obj.dict())
        
        if result.inserted_id:
            # Return photo response with base64 data as URI
            return PhotoResponse(
                id=photo_obj.id,
                title=photo_obj.title,
                uri=photo_obj.base64Data,  # Using base64 data as URI
                timestamp=photo_obj.timestamp
            )
        else:
            raise HTTPException(status_code=500, detail="Failed to save photo")
            
    except Exception as e:
        logging.error(f"Error creating photo: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to create photo: {str(e)}")

@api_router.get("/photos", response_model=List[PhotoResponse])
async def get_photos():
    """Get all photos"""
    try:
        photos = await db.photos.find().sort("timestamp", -1).to_list(100)
        
        photo_responses = []
        for photo in photos:
            photo_responses.append(PhotoResponse(
                id=photo["id"],
                title=photo["title"],
                uri=photo["base64Data"],  # Using base64 data as URI
                timestamp=photo["timestamp"]
            ))
        
        return photo_responses
        
    except Exception as e:
        logging.error(f"Error fetching photos: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch photos: {str(e)}")

@api_router.get("/photos/{photo_id}", response_model=PhotoResponse)
async def get_photo(photo_id: str):
    """Get a specific photo by ID"""
    try:
        photo = await db.photos.find_one({"id": photo_id})
        
        if not photo:
            raise HTTPException(status_code=404, detail="Photo not found")
        
        return PhotoResponse(
            id=photo["id"],
            title=photo["title"],
            uri=photo["base64Data"],  # Using base64 data as URI
            timestamp=photo["timestamp"]
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error fetching photo {photo_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch photo: {str(e)}")

@api_router.delete("/photos/{photo_id}")
async def delete_photo(photo_id: str):
    """Delete a specific photo by ID"""
    try:
        result = await db.photos.delete_one({"id": photo_id})
        
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Photo not found")
        
        return {"message": "Photo deleted successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error deleting photo {photo_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to delete photo: {str(e)}")

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()