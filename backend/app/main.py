from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.database import engine, Base, AsyncSessionLocal
from app.models import User, Candidate, Score
from app.auth import hash_password
from app.routers import auth as auth_router
from app.routers import candidates as candidates_router

async def seed_initial_data():
    """Seed initial sample data (Default Admin, Default Reviewer, Sample Candidates) if DB is empty."""
    async with AsyncSessionLocal() as db:
        # Check if users already exist
        user_check = await db.execute(select(User))
        if not user_check.scalars().first():
            # Create Default Admin User
            admin_user = User(
                email="admin@techkraft.com",
                hashed_password=hash_password("admin123"),
                full_name="TechKraft Admin",
                role="admin"
            )
            # Create Default Reviewer User
            reviewer_user = User(
                email="reviewer@techkraft.com",
                hashed_password=hash_password("reviewer123"),
                full_name="Sarah Reviewer",
                role="reviewer"
            )
            db.add_all([admin_user, reviewer_user])
            await db.commit()

            # Create Sample Candidates
            sample_candidates = [
                Candidate(
                    name="Alex Mercer",
                    email="alex.mercer@example.com",
                    role_applied="Full-Stack Engineer",
                    status="new",
                    skills=["Python", "FastAPI", "React", "TypeScript", "Docker"],
                    internal_notes="Strong backend background. Passed initial screening.",
                    ai_summary="Alex Mercer demonstrates solid full-stack experience with expertise in Python/FastAPI microservices and React state management."
                ),
                Candidate(
                    name="Brenda Vance",
                    email="brenda.vance@example.com",
                    role_applied="Backend Engineer",
                    status="reviewed",
                    skills=["Python", "Django", "PostgreSQL", "Redis", "AWS"],
                    internal_notes="Reviewed by team lead. High score in system design.",
                    ai_summary="Brenda is a backend developer focused on scalable database architectures and event-driven microservices."
                ),
                Candidate(
                    name="Charlie Dixon",
                    email="charlie.dixon@example.com",
                    role_applied="Frontend Engineer",
                    status="new",
                    skills=["React", "TypeScript", "TailwindCSS", "Next.js", "GraphQL"],
                    internal_notes="Portfolio looks visually impressive.",
                    ai_summary="Charlie specializes in responsive UI design systems, modern React hooks, and web performance optimization."
                ),
                Candidate(
                    name="Diana Prince",
                    email="diana.prince@example.com",
                    role_applied="Full-Stack Engineer",
                    status="hired",
                    skills=["Python", "FastAPI", "Vue.js", "Docker", "Kubernetes"],
                    internal_notes="Offer accepted. Start date Aug 1st.",
                    ai_summary="Diana is an experienced full-stack engineer with strong container orchestration and backend API experience."
                ),
                Candidate(
                    name="Evan Wright",
                    email="evan.wright@example.com",
                    role_applied="QA Automation Engineer",
                    status="rejected",
                    skills=["Python", "Pytest", "Selenium", "CI/CD"],
                    internal_notes="Not enough mid-level development experience.",
                    ai_summary="Evan focuses on test automation frameworks and integration testing pipelines."
                )
            ]
            db.add_all(sample_candidates)
            await db.commit()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize Database Tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    # Seed sample data
    await seed_initial_data()
    yield
    # Shutdown
    await engine.dispose()

app = FastAPI(
    title="TechKraft Candidate Scoring & Review API",
    description="Internal backend service for candidate assessment management, scoring, and AI summary generation.",
    version="1.0.0",
    lifespan=lifespan
)

# Configure CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows local Vite dev server & Docker containers
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth_router.router)
app.include_router(candidates_router.router)

@app.get("/health", tags=["System"])
async def health_check():
    return {"status": "ok", "service": "TechKraft Backend API"}
