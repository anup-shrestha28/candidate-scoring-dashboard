# Candidate Scoring & Review Dashboard — TechKraft Inc.

Internal candidate scoring and review dashboard for TechKraft's recruitment workflow built with **FastAPI**, **React + TypeScript (TSX)**, **SQLite**, **Docker Compose**, and **Pytest**.

---

## 🛠️ Tech Stack Overview

- **Backend**: FastAPI (Python 3.11), SQLAlchemy 2.0 (`aiosqlite`), Pydantic v2, PyJWT, Passlib (bcrypt)
- **Database**: SQLite3 with indexes on `candidates.status`, `candidates.role_applied`, and `scores.candidate_id`
- **Frontend**: React 18, TypeScript (TSX), Vite, Axios, Lucide-React
- **Authentication**: JWT-based Authentication with Role-Based Access Control (`reviewer` vs `admin`)
- **Containerization**: Docker Compose (`backend:8000`, `frontend:5173`)

---

## 🚀 Setup & Execution Instructions

### 1. Prerequisites
- Docker & Docker Compose installed.

### 2. Running with Docker Compose
```bash
# Clone repository
git clone <your-repo-url>
cd TechKrafts\ Assessment

# Start services
docker compose up --build
```

- **Backend API Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Frontend App**: [http://localhost:5173](http://localhost:5173)

### 3. Running Backend Tests Locally
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
pytest tests/ -v
```

---

## 🔍 Debugging Signal: In-Memory Filtering Bug Analysis

### Identified Flaw in Provided Code
The hypothetical service layer contained the following implementation:
```python
def search_candidates(status: str, keyword: str, page: int, page_size: int):
    all_candidates = db.execute("SELECT * FROM candidates").fetchall()
    filtered = [c for c in all_candidates if c["status"] == status]
    # ... also filter by keyword in Python ...
    offset = (page - 1) * page_size
    return filtered[offset : offset + page_size]
```

### Why It Fails at Scale
1. **Memory Exhaustion (RAM bloat)**: `SELECT * FROM candidates` loads the entire candidates table into application memory on every single search request. As candidate records grow (e.g. 100k+ candidates), this exhausts server RAM and causes out-of-memory crashes.
2. **N+1 & I/O Overhead**: Unnecessary database IO transfer of unneeded rows across the network/IPC channel.
3. **CPU-Intensive In-Python Loop**: Iterating over lists in Python for filtering and slicing bypasses optimized database indexing and B-tree lookups.
4. **Pagination Flaws**: Offset slicing in Python after fetching all rows still forces full table reads, completely nullifying pagination benefits.

### The Correct Database-Native Approach
Filtering and pagination must be executed inside the SQL engine using `WHERE` filters, database indexes (`idx_candidates_status`, `idx_candidates_role`), and `LIMIT / OFFSET`:
```sql
SELECT * FROM candidates
WHERE status = :status AND (name LIKE :keyword OR email LIKE :keyword)
ORDER BY created_at DESC
LIMIT :limit OFFSET :offset;
```

---

## 📐 Architecture Decision Records (ADRs)

### ADR-1: Asynchronous FastAPI with SQLAlchemy 2.0 & `aiosqlite`
- **Context**: Need high concurrency for candidate reviews, score submissions, mock AI LLM generation, and real-time SSE streaming.
- **Decision**: Selected FastAPI with Python 3.11 async routes and SQLAlchemy 2.0 async ORM backed by `aiosqlite`.
- **Trade-off**: Requires strict async/await patterns throughout service layers, but delivers superior throughput and non-blocking I/O during external mock API calls.

### ADR-2: React + TypeScript (TSX) for Frontend Architecture
- **Context**: Need strong runtime safety for user roles, candidate payload fields, score submissions, and API interactions.
- **Decision**: Built frontend using React 18 with TypeScript (`.tsx`) and Vite on port `5173`.
- **Trade-off**: Requires strict type interface maintenance (`types.ts`), but eliminates common undefined property runtime crashes.

### ADR-3: Strict Server-Side Role Hardcoding on Registration
- **Context**: Prevention of role spoofing during user self-registration.
- **Decision**: Hardcoded `/auth/register` to assign `reviewer` role strictly on backend. Role parameter in request bodies is explicitly ignored.
- **Trade-off**: Admin accounts cannot be self-registered via public API and must be seeded or assigned via elevated admin privilege.

---

## 💡 Learning Reflection

During this project, designing real-time Server-Sent Events (SSE) alongside JWT role-scoped queries highlighted the power of clean separation between service layers and API routes. Given more time, implementing database migrations (Alembic) and Redis caching for aggregate candidate scores across large candidate lists would further enhance scalability.

---

## 📡 Example API Commands (`curl`)

### 1. Register User (Hardcoded as Reviewer)
```bash
curl -X POST http://localhost:8000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "reviewer@techkraft.com", "password": "password123", "full_name": "Jane Reviewer"}'
```

### 2. Login & Obtain JWT Token
```bash
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "reviewer@techkraft.com", "password": "password123"}'
```

### 3. List Candidates with Filtering & Pagination
```bash
curl -X GET "http://localhost:8000/candidates?status=new&role_applied=Full-Stack%20Engineer&page=1&page_size=20" \
  -H "Authorization: Bearer <TOKEN>"
```

### 4. Submit Score for a Candidate
```bash
curl -X POST http://localhost:8000/candidates/1/scores \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"category": "Technical Skill", "score": 5, "note": "Strong Python knowledge"}'
```

### 5. Trigger Mock AI Summary Generation (2s async delay)
```bash
curl -X POST http://localhost:8000/candidates/1/summary \
  -H "Authorization: Bearer <TOKEN>"
```
