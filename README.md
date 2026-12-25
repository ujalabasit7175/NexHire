# AI HR Hiring Automation

Three sequential agents with three mandatory human approvals. **AI recommends, HR decides.**

```
Upload resume -> Agent 1 scores -> HR approval #1 -> Agent 2 screening call -> HR approval #2
              -> Agent 3 proposes times -> HR approval #3 (edit + confirm) -> invitation sent
```

```
database/   schema.sql (your 17 tables), 002_audit_append_only.sql (optional hardening)
backend/    FastAPI: app/{core,models,schemas,routers,services,agents}, scripts/, tests/
frontend/   React + Vite + Tailwind: src/{api,components,pages,context,hooks,utils}
```

## Run it locally

1. **Database** (either way)
   - Docker: put `POSTGRES_PASSWORD=...` in a root `.env`, then `docker compose up -d`
   - Or your own Postgres: `createdb hr_hiring_automation`, then `psql -d hr_hiring_automation -f database/schema.sql -f database/002_audit_append_only.sql`
2. **Backend**
   ```bash
   cd backend
   python -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt
   cp .env.example .env     # fill DATABASE_URL and SECRET_KEY (generator command is in the file)
   python -m scripts.create_user      # create your ADMIN / HR user, then an INTERVIEWER
   uvicorn app.main:app --reload
   ```
3. **Frontend**: `cd frontend && npm install && npm run dev`, open http://localhost:5173

Then: create a job (add required skills, set status **Open**) -> upload PDF/DOCX resumes -> open a candidate -> approve -> run the simulated call -> approve -> add candidate + interviewer availability -> find times -> confirm and send.

## The agents
| Agent | Starts when | Does | Never does |
|---|---|---|---|
| 1 Scoring | automatically after text extraction, rubric weights = 100 | scores per criterion, verbatim evidence (verified against the resume), gaps | reject or advance anyone |
| 2 Screening | HR approval #1 | AI disclosure, consent, job questions + resume gaps + notice/salary, summary | store anything without consent |
| 3 Scheduler | HR approval #2 | intersects candidate/interviewer availability, avoids double-booking, drafts e-mail | send anything |

`LLM_PROVIDER=mock` (default) uses an offline keyword scorer so nothing leaves your machine. Set `anthropic` + a key for real scoring/summaries; **then resume and transcript text is sent to that provider**, so cover this in your privacy notice.

## Security built in
- No secrets in code; `.env`, resumes and storage are git-ignored. Keys are `SecretStr` and never logged.
- JWT auth (30 min), bcrypt, login throttling, roles enforced on every route; interviewers can only touch their own availability.
- Approval gates and status transitions enforced **server-side** with row locks; every change writes an audit row in the same transaction; optional DB trigger makes audit rows append-only.
- Uploads: type + magic-byte + zip-bomb + size + page checks, random filenames, private 0600 storage, `storage_path` never returned by the API.
- LLM inputs treated as untrusted (delimited, instructed to ignore embedded instructions); scores computed server-side.
- Invitations only go to the candidate's stored address; header injection blocked; consent required before transcripts exist.
- Validation errors never echo input; 500s are generic; API docs disabled when `ENVIRONMENT=production`; security headers; strict CORS.

## Verified
`python -m tests.e2e_smoke` (throw-away DB, synthetic data) runs the whole workflow through the real API against PostgreSQL: 38 checks pass, including gates, consent, permissions and audit trail. The frontend compiles with `npm run build`. The UI itself has not been clicked through in a browser by me, so please do that once.

## Before real candidate data (not done for you)
HTTPS + reverse proxy with CSP headers, a refresh-token/httpOnly-cookie session if you need longer sessions, a shared rate limiter if you run several workers, encrypted storage/backups, retention/deletion process, privacy/consent text, and a bias review of scoring. Real voice/STT and Google Calendar are stubs: the call is simulated and the calendar is the availability you enter. Use Alembic for future schema changes.
