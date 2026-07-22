import json
import asyncio
from math import ceil
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Candidate, Score, User
from app.schemas import (
    CandidateCreate,
    CandidateResponse,
    CandidateUpdate,
    InternalNotesUpdate,
    PaginatedCandidatesResponse,
    ScoreCreate,
    ScoreResponse
)
from app.auth import get_current_user, require_admin, require_reviewer
from app.services import candidate_service

router = APIRouter(prefix="/candidates", tags=["Candidates"])


def format_candidate_response(candidate: Candidate, current_user: User) -> CandidateResponse:
    """
    Applies RBAC scoping rules based on user role:
    - Reviewer role: sees ONLY their own scores; cannot see internal_notes (set to None).
    - Admin role: sees ALL scores from all reviewers; sees internal_notes.
    """
    is_admin = current_user.role == "admin"

    # Safely access scores without triggering async lazy-loading greenlet errors
    all_scores = candidate.__dict__.get("scores", []) or []
    if is_admin:
        visible_scores = all_scores
    else:
        # Reviewer sees only their own scores
        visible_scores = [s for s in all_scores if s.reviewer_id == current_user.id]

    score_responses = []
    for score in visible_scores:
        score_responses.append(
            ScoreResponse(
                id=score.id,
                candidate_id=score.candidate_id,
                category=score.category,
                score=score.score,
                reviewer_id=score.reviewer_id,
                reviewer_name=score.reviewer.full_name if score.reviewer else None,
                note=score.note,
                created_at=score.created_at
            )
        )

    return CandidateResponse(
        id=candidate.id,
        name=candidate.name,
        email=candidate.email,
        role_applied=candidate.role_applied,
        status=candidate.status,
        skills=candidate.skills or [],
        internal_notes=candidate.internal_notes if is_admin else None, # Strip for reviewer
        ai_summary=candidate.ai_summary,
        created_at=candidate.created_at,
        deleted_at=candidate.deleted_at,
        scores=score_responses
    )


@router.get("", response_model=PaginatedCandidatesResponse)
async def get_candidates_list(
    status: Optional[str] = Query(None, description="Filter by candidate status (new, reviewed, hired, rejected, archived)"),
    role_applied: Optional[str] = Query(None, description="Filter by position/role applied"),
    skill: Optional[str] = Query(None, description="Filter by skill keyword"),
    keyword: Optional[str] = Query(None, description="Search keyword matching candidate name or email"),
    page: int = Query(1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(20, ge=1, le=50, description="Configurable page size (default 20, max 50)"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    List candidates with filters (status, role_applied, skill, keyword) and pagination.
    Applies RBAC visibility scoping.
    """
    candidates, total = await candidate_service.list_candidates(
        db=db,
        status_filter=status,
        role_filter=role_applied,
        skill_filter=skill,
        keyword_filter=keyword,
        page=page,
        page_size=page_size
    )

    # Fetch eager relationships for score filtering
    candidate_ids = [c.id for c in candidates]
    if candidate_ids:
        stmt = (
            select(Candidate)
            .where(Candidate.id.in_(candidate_ids))
            .options(selectinload(Candidate.scores).selectinload(Score.reviewer))
            .order_by(Candidate.created_at.desc())
        )
        result = await db.execute(stmt)
        candidates = list(result.scalars().all())

    items = [format_candidate_response(c, current_user) for c in candidates]
    total_pages = ceil(total / page_size) if total > 0 else 1

    return PaginatedCandidatesResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages
    )


@router.post("", response_model=CandidateResponse, status_code=status.HTTP_201_CREATED)
async def create_new_candidate(
    candidate_in: CandidateCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Create a new candidate record.
    """
    candidate = await candidate_service.create_candidate(db, candidate_in)
    return format_candidate_response(candidate, current_user)


@router.get("/{candidate_id}", response_model=CandidateResponse)
async def get_candidate_detail(
    candidate_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get candidate detail by ID with scores and AI summary.
    Reviews RBAC rules: Reviewers see only their scores and no internal notes.
    """
    stmt = (
        select(Candidate)
        .where(Candidate.id == candidate_id)
        .options(selectinload(Candidate.scores).selectinload(Score.reviewer))
    )
    result = await db.execute(stmt)
    candidate = result.scalar_one_or_none()

    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Candidate with ID {candidate_id} not found"
        )

    return format_candidate_response(candidate, current_user)


@router.post("/{candidate_id}/scores", response_model=ScoreResponse, status_code=status.HTTP_201_CREATED)
async def submit_candidate_score(
    candidate_id: int,
    score_in: ScoreCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_reviewer)
):
    """
    Submit a score for a candidate across a category (score 1-5, category name, optional note).
    Requires reviewer or admin role.
    """
    candidate = await candidate_service.get_candidate_by_id(db, candidate_id)
    if not candidate or candidate.status == "archived":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Candidate with ID {candidate_id} not found or archived"
        )

    score = await candidate_service.add_score_to_candidate(
        db=db,
        candidate_id=candidate_id,
        score_in=score_in,
        reviewer_id=current_user.id
    )

    return ScoreResponse(
        id=score.id,
        candidate_id=score.candidate_id,
        category=score.category,
        score=score.score,
        reviewer_id=score.reviewer_id,
        reviewer_name=current_user.full_name,
        note=score.note,
        created_at=score.created_at
    )


@router.post("/{candidate_id}/summary", response_model=CandidateResponse)
async def trigger_ai_summary(
    candidate_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Triggers mock AI summary generation — simulates an async LLM call with a 2-second delay.
    """
    stmt = (
        select(Candidate)
        .where(Candidate.id == candidate_id)
        .options(selectinload(Candidate.scores).selectinload(Score.reviewer))
    )
    result = await db.execute(stmt)
    candidate = result.scalar_one_or_none()

    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Candidate with ID {candidate_id} not found"
        )

    updated_candidate = await candidate_service.generate_mock_ai_summary(db, candidate)
    return format_candidate_response(updated_candidate, current_user)


@router.delete("/{candidate_id}", response_model=CandidateResponse)
async def delete_candidate(
    candidate_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    CRITICAL CONSTRAINT: Soft delete candidate (sets status='archived' and deleted_at).
    Hard deletion is strictly prohibited. Admin only.
    """
    candidate = await candidate_service.get_candidate_by_id(db, candidate_id)
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Candidate with ID {candidate_id} not found"
        )

    archived_candidate = await candidate_service.soft_delete_candidate(db, candidate)
    return format_candidate_response(archived_candidate, current_user)


@router.patch("/{candidate_id}/internal-notes", response_model=CandidateResponse)
async def update_candidate_internal_notes(
    candidate_id: int,
    notes_in: InternalNotesUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Admin-only endpoint to update internal notes on a candidate.
    """
    candidate = await candidate_service.get_candidate_by_id(db, candidate_id)
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Candidate with ID {candidate_id} not found"
        )

    updated = await candidate_service.update_internal_notes(db, candidate, notes_in.internal_notes)
    
    # Reload scores for response
    stmt = (
        select(Candidate)
        .where(Candidate.id == candidate_id)
        .options(selectinload(Candidate.scores).selectinload(Score.reviewer))
    )
    result = await db.execute(stmt)
    updated_with_scores = result.scalar_one()

    return format_candidate_response(updated_with_scores, current_user)


@router.get("/{candidate_id}/stream")
async def stream_candidate_scores(
    candidate_id: int,
    db: AsyncSession = Depends(get_db)
):
    """
    (Stretch Goal): Real-Time Server-Sent Events (SSE) endpoint streaming candidate score updates.
    """
    async def score_event_generator():
        last_count = 0
        while True:
            stmt = select(Score).where(Score.candidate_id == candidate_id).order_by(Score.created_at.asc())
            result = await db.execute(stmt)
            scores = list(result.scalars().all())

            if len(scores) != last_count:
                last_count = len(scores)
                data = [
                    {
                        "id": s.id,
                        "category": s.category,
                        "score": s.score,
                        "reviewer_id": s.reviewer_id,
                        "created_at": s.created_at.isoformat()
                    }
                    for s in scores
                ]
                yield f"data: {json.dumps(data)}\n\n"
            
            await asyncio.sleep(3)  # Poll interval for SSE stream updates

    return StreamingResponse(
        score_event_generator(),
        media_type="text/event-stream"
    )
