# Candidate Scoring & Review Dashboard — TechKraft Inc.

An internal candidate scoring and review dashboard for TechKraft's recruitment workflow built using **FastAPI**, **React + TypeScript (TSX)**, **SQLite**, **Docker Compose**, and **Pytest**.

---

## 🛠️ Tech Stack & Architecture

- **Backend Framework**: FastAPI (Python 3.11) with Pydantic v2 data validation and `PyJWT` authentication.
- **Database Layer**: SQLite 3 with SQLAlchemy 2.0 (`aiosqlite` async driver).
- **Required Indexes**: `ix_candidates_status` on `candidates.status`, `ix_candidates_role_applied` on `candidates.role_applied`, and `ix_scores_candidate_id` on `scores.candidate_id`.
- **Frontend Framework**: React 18, TypeScript (`.tsx`), Vite (Dev server on port `5173`), Axios, Lucide-React.
- **Containerization**: Docker Compose (`backend:8000`, `frontend:5173`).

---

## 🚀 Setup & Execution Instructions

### 1. Prerequisites
- Docker and Docker Compose installed.

### 2. Running with Docker Compose
```bash
# Clone your repository
git clone <your-repository-url>
cd TechKrafts\ Assessment

# Build and start services
docker compose up --build
```

- **Frontend Dashboard**: [http://localhost:5173](http://localhost:5173)
- **FastAPI Interactive Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Backend Health Check**: [http://localhost:8000/health](http://localhost:8000/health)

### 3. Running Backend Pytest Test Suite
```bash
# Running tests inside Docker container
docker run --rm -e PYTHONPATH=. techkraftsassessment-backend:latest pytest tests/ -v

# Or running locally
cd backend
pip install -r requirements.txt
pytest tests/ -v
```

---

## 🔍 Debugging Signal Analysis

### Flawed Code Snippet Identified
```python
# from a hypothetical service layer — what's wrong here?
def search_candidates(status: str, keyword: str, page: int, page_size: int):
    all_candidates = db.execute("SELECT * FROM candidates").fetchall()
    filtered = [c for c in all_candidates if c["status"] == status]
    # ... also filter by keyword in Python ...
    offset = (page - 1) * page_size
    return filtered[offset : offset + page_size]
```

### Analysis of the Bug & Impact at Scale
1. **Memory Exhaustion (RAM Bloat)**: `db.execute("SELECT * FROM candidates").fetchall()` retrieves the **entire** candidates table into application memory on every query request. As candidate records grow to thousands of rows, server memory is rapidly exhausted, triggering Out-Of-Memory (OOM) process crashes.
2. **I/O & Network Bottleneck**: Transferring unneeded rows across IPC/database network sockets creates severe latency and unnecessary disk I/O reads.
3. **Bypassing DB B-Tree Indexes**: Filtering via in-Python list comprehensions (`[c for c in all_candidates if ...]`) bypasses optimized SQL indexes (`ix_candidates_status`, `ix_candidates_role_applied`).
4. **Flawed Slicing Pagination**: Slicing the in-memory array (`filtered[offset : offset + page_size]`) after loading all records nullifies performance gains associated with pagination.

### The Correct Database-Native SQL Approach
Filtering and pagination must be executed inside the SQL engine using `WHERE` clauses, B-Tree indexes, and `LIMIT / OFFSET`:
```python
async def search_candidates(db: AsyncSession, status: str, keyword: str, page: int, page_size: int):
    offset = (page - 1) * page_size
    query = select(Candidate).where(
        Candidate.status == status,
        or_(Candidate.name.ilike(f"%{keyword}%"), Candidate.email.ilike(f"%{keyword}%"))
    ).order_by(Candidate.created_at.desc()).offset(offset).limit(page_size)
    
    result = await db.execute(query)
    return result.scalars().all()
```

---

## 📐 Architecture Decision Records (ADRs)

### ADR-1: Asynchronous FastAPI with SQLAlchemy 2.0 & `aiosqlite`
- **Context**: Recruitment workflows require concurrent score submissions, mock AI LLM summary generation, and real-time SSE streaming.
- **Decision**: Implemented FastAPI with Python 3.11 async routes and SQLAlchemy 2.0 ORM backed by `aiosqlite`.
- **Trade-off**: Requires async/await discipline throughout service layers, but guarantees high throughput and non-blocking IO during external mock API latencies.

### ADR-2: React + TypeScript (TSX) Frontend Architecture
- **Context**: Need runtime type safety for user roles, candidate payloads, score forms, and API responses.
- **Decision**: Built the user interface using React 18 with TypeScript (`.tsx`) and Vite running on port `5173`.
- **Trade-off**: Requires strict interface maintenance (`types.ts`), but completely eliminates undefined property runtime errors.

### ADR-3: Strict Server-Side Role Hardcoding on Registration
- **Context**: Prevention of role spoofing during self-registration.
- **Decision**: Hardcoded `/auth/register` to assign `reviewer` role strictly on the backend. Client-provided `role` parameters are explicitly ignored.
- **Trade-off**: Admin accounts cannot be self-registered via public API and must be seeded or assigned via elevated administrative privileges.

---

## 💡 Learning Reflection

During this project, designing real-time Server-Sent Events (SSE) alongside JWT role-scoped queries highlighted the importance of clean separation between service layers and API controllers. Given more time, implementing database migrations (Alembic) and Redis caching for aggregate candidate scores across large candidate lists would further enhance scalability.

---

## 📡 Example API Calls (`curl` Commands)

### 1. Register User (Role strictly hardcoded to `reviewer`)
```bash
curl -X POST http://localhost:8000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "john.reviewer@techkraft.com", "password": "password123", "full_name": "John Reviewer"}'
```

### 2. Login & Obtain JWT Access Token
```bash
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "reviewer@techkraft.com", "password": "reviewer123"}'
```

### 3. List Candidates with Filtering & Pagination
```bash
curl -X GET "http://localhost:8000/candidates?status=new&role_applied=Full-Stack%20Engineer&page=1&page_size=20" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

### 4. Submit Category Score for a Candidate
```bash
curl -X POST http://localhost:8000/candidates/1/scores \
  -H "Authorization: Bearer <JWT_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"category": "Technical Skill", "score": 5, "note": "Excellent Python and FastAPI knowledge"}'
```

### 5. Trigger Mock AI Summary Generation (Simulates 2s async delay)
```bash
curl -X POST http://localhost:8000/candidates/1/summary \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

### 6. Admin Soft-Delete Candidate (`status = "archived"`)
```bash
curl -X DELETE http://localhost:8000/candidates/5 \
  -H "Authorization: Bearer <ADMIN_JWT_TOKEN>"
```

### 7. Stream Live Score Updates (SSE Stretch Goal)
```bash
curl -N -H "Accept: text/event-stream" http://localhost:8000/candidates/1/stream
```
