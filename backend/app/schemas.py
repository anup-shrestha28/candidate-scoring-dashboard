from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator

# --- USER & AUTH SCHEMAS ---

class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, description="Password must be at least 6 characters")
    full_name: Optional[str] = None
    role: Optional[str] = None  # Will be overridden to "reviewer" in register endpoint

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: int
    email: EmailStr
    full_name: Optional[str] = None
    role: str
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class TokenData(BaseModel):
    user_id: int
    email: str
    role: str


# --- SCORE SCHEMAS ---

class ScoreCreate(BaseModel):
    category: str = Field(..., min_length=1, max_length=255)
    score: int = Field(..., ge=1, le=5, description="Score must be an integer between 1 and 5")
    note: Optional[str] = None

class ScoreResponse(BaseModel):
    id: int
    candidate_id: int
    category: str
    score: int
    reviewer_id: int
    reviewer_name: Optional[str] = None
    note: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# --- CANDIDATE SCHEMAS ---

class CandidateCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    email: EmailStr
    role_applied: str = Field(..., min_length=1, max_length=255)
    status: str = Field(default="new", description="new, reviewed, hired, rejected, archived")
    skills: List[str] = Field(default_factory=list)
    internal_notes: Optional[str] = None

class CandidateUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    role_applied: Optional[str] = None
    status: Optional[str] = None
    skills: Optional[List[str]] = None
    internal_notes: Optional[str] = None

class InternalNotesUpdate(BaseModel):
    internal_notes: str

class CandidateResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    role_applied: str
    status: str
    skills: List[str]
    internal_notes: Optional[str] = None  # Null for reviewer, populated for admin
    ai_summary: Optional[str] = None
    created_at: datetime
    deleted_at: Optional[datetime] = None
    scores: List[ScoreResponse] = Field(default_factory=list)

    class Config:
        from_attributes = True

class PaginatedCandidatesResponse(BaseModel):
    items: List[CandidateResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
