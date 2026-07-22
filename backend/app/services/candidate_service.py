import asyncio
from datetime import datetime
from typing import List, Optional, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_, and_

from app.models import Candidate, Score, User
from app.schemas import CandidateCreate, CandidateUpdate, ScoreCreate

async def list_candidates(
    db: AsyncSession,
    status_filter: Optional[str] = None,
    role_filter: Optional[str] = None,
    skill_filter: Optional[str] = None,
    keyword_filter: Optional[str] = None,
    page: int = 1,
    page_size: int = 20
) -> Tuple[List[Candidate], int]:
    """
    SQL-Native Candidate Search with Database-Level Filtering & Offset Pagination.
    Resolves the performance flaw identified in the Debugging Signal requirement.
    """
    # Enforce page size limits (default 20, max 50 as per spec)
    page_size = min(max(page_size, 1), 50)
    page = max(page, 1)
    offset = (page - 1) * page_size

    # Base query: Exclude soft-deleted candidates by default unless status explicitly requested as archived
    query = select(Candidate)

    conditions = []
    if status_filter:
        conditions.append(Candidate.status == status_filter)
    else:
        # Exclude archived candidates from default search
        conditions.append(Candidate.status != "archived")

    if role_filter:
        conditions.append(Candidate.role_applied.ilike(f"%{role_filter}%"))

    if keyword_filter:
        kw = f"%{keyword_filter}%"
        conditions.append(or_(Candidate.name.ilike(kw), Candidate.email.ilike(kw)))

    if conditions:
        query = query.where(and_(*conditions))

    # Calculate Total Count efficiently in SQL
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar_one()

    # Apply Order, Offset and Limit at Database level
    query = query.order_by(Candidate.created_at.desc()).offset(offset).limit(page_size)
    result = await db.execute(query)
    candidates = list(result.scalars().all())

    # In-memory skill filtering for JSON array field if specified
    if skill_filter and candidates:
        skill_kw = skill_filter.lower()
        candidates = [
            c for c in candidates 
            if any(skill_kw in s.lower() for s in c.skills)
        ]

    return candidates, total


async def get_candidate_by_id(db: AsyncSession, candidate_id: int) -> Optional[Candidate]:
    from sqlalchemy.orm import selectinload
    stmt = (
        select(Candidate)
        .where(Candidate.id == candidate_id)
        .options(selectinload(Candidate.scores).selectinload(Score.reviewer))
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def create_candidate(db: AsyncSession, candidate_in: CandidateCreate) -> Candidate:
    candidate = Candidate(
        name=candidate_in.name,
        email=candidate_in.email,
        role_applied=candidate_in.role_applied,
        status=candidate_in.status,
        skills=candidate_in.skills,
        internal_notes=candidate_in.internal_notes
    )
    db.add(candidate)
    await db.commit()
    await db.refresh(candidate)
    return candidate


async def soft_delete_candidate(db: AsyncSession, candidate: Candidate) -> Candidate:
    """
    CRITICAL CONSTRAINT REQUIREMENT:
    Soft delete candidate (set status = 'archived' and set deleted_at). Never hard delete.
    """
    candidate.status = "archived"
    candidate.deleted_at = datetime.utcnow()
    await db.commit()
    await db.refresh(candidate)
    return candidate


async def update_internal_notes(db: AsyncSession, candidate: Candidate, notes: str) -> Candidate:
    candidate.internal_notes = notes
    await db.commit()
    await db.refresh(candidate)
    return candidate


async def add_score_to_candidate(
    db: AsyncSession,
    candidate_id: int,
    score_in: ScoreCreate,
    reviewer_id: int
) -> Score:
    score = Score(
        candidate_id=candidate_id,
        category=score_in.category,
        score=score_in.score,
        reviewer_id=reviewer_id,
        note=score_in.note
    )
    db.add(score)
    await db.commit()
    await db.refresh(score)
    return score


async def generate_mock_ai_summary(db: AsyncSession, candidate: Candidate) -> Candidate:
    """
    Simulates an async LLM call with a 2-second delay as requested by the PDF spec.
    """
    await asyncio.sleep(2)  # Simulate external LLM API latency

    avg_score_query = select(func.avg(Score.score)).where(Score.candidate_id == candidate.id)
    result = await db.execute(avg_score_query)
    avg_score = result.scalar() or 0.0

    skills_str = ", ".join(candidate.skills) if candidate.skills else "general competencies"
    summary = (
        f"AI Evaluation Summary for {candidate.name} ({candidate.role_applied}): "
        f"Candidate exhibits core strengths in {skills_str}. "
        f"Current overall reviewer sentiment reflects an average score of {avg_score:.1f}/5.0. "
        f"Recommended for further technical rounds based on profile alignment."
    )

    candidate.ai_summary = summary
    await db.commit()
    await db.refresh(candidate)
    return candidate
