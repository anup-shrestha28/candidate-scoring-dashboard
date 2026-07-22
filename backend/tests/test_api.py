import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import User, Candidate, Score

# In-memory SQLite engine for pytest isolation
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

test_engine = create_async_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

TestingSessionLocal = async_sessionmaker(
    bind=test_engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


@pytest_asyncio.fixture(autouse=True)
async def setup_test_database():
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


async def override_get_db():
    async with TestingSessionLocal() as session:
        yield session


app.dependency_overrides[get_db] = override_get_db


@pytest.mark.asyncio
async def test_health_check():
    """Verify system healthcheck endpoint."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.get("/health")
        assert response.status_code == 200
        assert response.json()["status"] == "ok"


@pytest.mark.asyncio
async def test_registration_hardcodes_reviewer_role():
    """
    CRITICAL SECURITY TEST:
    Verify that self-registration hardcodes the user role to 'reviewer'
    even if the client payload explicitly requests 'admin'.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        payload = {
            "email": "attacker@example.com",
            "password": "password123",
            "full_name": "Attacker Trying Admin",
            "role": "admin"  # Client trying to spoof admin role
        }
        response = await ac.post("/auth/register", json=payload)
        assert response.status_code == 201
        data = response.json()
        assert data["role"] == "reviewer"  # Role MUST be overridden to reviewer!


@pytest.mark.asyncio
async def test_create_and_get_candidate():
    """Verify candidate creation and retrieval API endpoints."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Register and login reviewer
        await ac.post("/auth/register", json={"email": "rev1@example.com", "password": "password123"})
        login_res = await ac.post("/auth/login", json={"email": "rev1@example.com", "password": "password123"})
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Create Candidate
        cand_payload = {
            "name": "Jordan Smith",
            "email": "jordan@example.com",
            "role_applied": "Full-Stack Engineer",
            "status": "new",
            "skills": ["Python", "FastAPI", "React"],
            "internal_notes": "Passed technical phone screening"
        }
        create_res = await ac.post("/candidates", json=cand_payload, headers=headers)
        assert create_res.status_code == 201
        cand_id = create_res.json()["id"]

        # Fetch Candidate Detail
        get_res = await ac.get(f"/candidates/{cand_id}", headers=headers)
        assert get_res.status_code == 200
        data = get_res.json()
        assert data["name"] == "Jordan Smith"
        assert data["role_applied"] == "Full-Stack Engineer"


@pytest.mark.asyncio
async def test_reviewer_score_isolation_and_admin_notes_restriction():
    """
    AUTH ENFORCEMENT TEST:
    1. Reviewer sees ONLY their own scores; cannot see other reviewers' scores.
    2. Reviewer cannot view internal_notes (returns None).
    3. Admin sees ALL scores from all reviewers and CAN view internal_notes.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # 1. Register Reviewer 1 & Reviewer 2
        await ac.post("/auth/register", json={"email": "revA@example.com", "password": "password123"})
        res_A = await ac.post("/auth/login", json={"email": "revA@example.com", "password": "password123"})
        token_A = res_A.json()["access_token"]

        await ac.post("/auth/register", json={"email": "revB@example.com", "password": "password123"})
        res_B = await ac.post("/auth/login", json={"email": "revB@example.com", "password": "password123"})
        token_B = res_B.json()["access_token"]

        # Create Admin user directly in DB
        async with TestingSessionLocal() as session:
            from app.auth import hash_password
            admin_user = User(
                email="admin_test@example.com",
                hashed_password=hash_password("admin123"),
                full_name="Test Admin",
                role="admin"
            )
            session.add(admin_user)
            await session.commit()

        res_admin = await ac.post("/auth/login", json={"email": "admin_test@example.com", "password": "admin123"})
        token_admin = res_admin.json()["access_token"]

        headers_A = {"Authorization": f"Bearer {token_A}"}
        headers_B = {"Authorization": f"Bearer {token_B}"}
        headers_admin = {"Authorization": f"Bearer {token_admin}"}

        # 2. Create Candidate (by Admin with internal notes)
        cand_res = await ac.post("/candidates", json={
            "name": "Taylor Swift",
            "email": "taylor@example.com",
            "role_applied": "Backend Engineer",
            "status": "new",
            "skills": ["Python"],
            "internal_notes": "Confidential Salary Expectation: $120k"
        }, headers=headers_admin)
        cand_id = cand_res.json()["id"]

        # 3. Reviewer A submits a score of 5
        await ac.post(f"/candidates/{cand_id}/scores", json={
            "category": "Technical Skill",
            "score": 5,
            "note": "Reviewer A Note"
        }, headers=headers_A)

        # 4. Reviewer B submits a score of 3
        await ac.post(f"/candidates/{cand_id}/scores", json={
            "category": "Communication",
            "score": 3,
            "note": "Reviewer B Note"
        }, headers=headers_B)

        # 5. VERIFY REVIEWER A VIEW:
        # Sees ONLY Reviewer A's score (1 score), internal_notes MUST be None
        res_view_A = await ac.get(f"/candidates/{cand_id}", headers=headers_A)
        data_A = res_view_A.json()
        assert len(data_A["scores"]) == 1
        assert data_A["scores"][0]["note"] == "Reviewer A Note"
        assert data_A["internal_notes"] is None  # Restricted for reviewer!

        # 6. VERIFY ADMIN VIEW:
        # Sees BOTH scores (2 scores), internal_notes MUST be visible
        res_view_admin = await ac.get(f"/candidates/{cand_id}", headers=headers_admin)
        data_admin = res_view_admin.json()
        assert len(data_admin["scores"]) == 2
        assert data_admin["internal_notes"] == "Confidential Salary Expectation: $120k"


@pytest.mark.asyncio
async def test_soft_delete_candidate():
    """
    CRITICAL CONSTRAINT TEST:
    Verify that deleting a candidate archives them (status = 'archived') and populates deleted_at.
    Hard deletion is prohibited.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Setup Admin
        async with TestingSessionLocal() as session:
            from app.auth import hash_password
            admin_user = User(
                email="admin_del@example.com",
                hashed_password=hash_password("admin123"),
                full_name="Admin Delete",
                role="admin"
            )
            session.add(admin_user)
            await session.commit()

        res_admin = await ac.post("/auth/login", json={"email": "admin_del@example.com", "password": "admin123"})
        token_admin = res_admin.json()["access_token"]
        headers_admin = {"Authorization": f"Bearer {token_admin}"}

        # Create Candidate
        cand_res = await ac.post("/candidates", json={
            "name": "Morgan Freeman",
            "email": "morgan@example.com",
            "role_applied": "QA Engineer",
            "status": "new",
            "skills": ["Selenium"]
        }, headers=headers_admin)
        cand_id = cand_res.json()["id"]

        # Soft Delete Candidate
        del_res = await ac.delete(f"/candidates/{cand_id}", headers=headers_admin)
        assert del_res.status_code == 200
        del_data = del_res.json()
        assert del_data["status"] == "archived"
        assert del_data["deleted_at"] is not None
