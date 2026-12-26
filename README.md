
# NexHire — AI-Powered Recruitment Automation System

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-4285F4?style=for-the-badge&logo=google&logoColor=white)
![ElevenLabs](https://img.shields.io/badge/ElevenLabs-000000?style=for-the-badge)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)

> Intelligent recruitment automation powered by AI, conversational voice screening, and human-in-the-loop decision-making.

**AI recommends. HR decides.**

## Overview

NexHire is a full-stack, AI-powered recruitment automation system designed to streamline the hiring process through three sequential AI-assisted agents.

The platform automates resume evaluation, conversational candidate screening, transcript processing, availability extraction, and interview scheduling while maintaining human oversight throughout the recruitment workflow.

Rather than replacing recruiters, NexHire assists HR professionals in reducing repetitive administrative work and making informed hiring decisions.

## Key Features

- Job creation and recruitment dashboard
- PDF and DOCX resume processing
- Intelligent resume evaluation
- Job-specific weighted scoring rubrics
- Evidence-based candidate assessment
- Candidate strengths and skill-gap identification
- Human-in-the-loop approval workflow
- Conversational AI screening using ElevenLabs
- Candidate screening invitations via email
- Token-based candidate screening access
- Real-time voice conversations
- AI disclosure and candidate consent
- Interview transcript processing
- Gemini-powered availability extraction
- Candidate and interviewer availability matching
- Automated interview scheduling
- Interview meeting links and email invitations
- Role-based access control
- Candidate application tracking
- Recruitment audit trail
- Private candidate file storage

## Application Screenshots

### 1. Recruitment Dashboard

Manage job positions, monitor recruitment activity, and track open, draft, and closed positions.

![Recruitment Dashboard](screenshots/01-dashboard.png)

### 2. Candidate Evaluation and HR Approval

Review candidate scores, AI recommendations, application statuses, and approval decisions.

![Candidate Evaluation](screenshots/02-candidate-evaluation.png)

### 3. Agent 1 — Intelligent Resume Scoring

View weighted resume scores, supporting evidence, and the candidate's recruitment journey.

![Resume Scoring](screenshots/03-resume-scoring.png)

### 4. Agent 2 — Conversational AI Voice Screening

Candidates interact with an AI interviewer through a live voice conversation with real-time transcript display.

![AI Voice Screening](screenshots/04-live-voice-screening.png)

### 5. Screening Completion

Candidates receive confirmation after submitting their screening interview for HR review.

![Screening Completion](screenshots/05-screening-completed.png)

### 6. Agent 3 — Interview Scheduling

Manage approved candidates, interviewer availability, and final interview scheduling.

![Interview Scheduling](screenshots/06-interview-scheduling.png)


### 7. Automated Interview Scheduling Result

NexHire identifies a matching interview slot, saves the scheduled interview, generates a meeting link, and sends an invitation to the candidate.

The system also reports individual email delivery failures without losing the scheduled interview details.

![Interview Scheduling Result](screenshots/07-scheduling-result.png)

## System Workflow

```mermaid
flowchart TD
    A[HR Creates Job] --> B[Resume Upload]
    B --> C[Resume Text Extraction]
    C --> D[Agent 1: Resume Evaluation]
    D --> E{HR Approval}
    E -->|Approved| F[Screening Invitation]
    E -->|Not Approved| X[HR Review or Rejection]
    F --> G[Agent 2: AI Voice Screening]
    G --> H[Transcript Processing]
    H --> I[Candidate Availability Extraction]
    I --> J{HR Approval}
    J -->|Approved| K[Agent 3: Interview Scheduling]
    J -->|Not Approved| X
    K --> L[Match Candidate and Interviewer Availability]
    L --> M[HR-Initiated Scheduling]
    M --> N[Save Interview and Meeting Link]
    N --> O[Send Email Invitations]
```

## Multi-Agent Architecture

### Agent 1 — Intelligent Resume Evaluation

The first agent evaluates candidate resumes against job-specific requirements using structured scoring criteria.

Responsibilities:

- Extract text from PDF and DOCX resumes.
- Evaluate technical skills and relevant experience.
- Apply weighted job-specific scoring rubrics.
- Identify candidate strengths and missing qualifications.
- Provide supporting evidence from the resume.
- Generate structured evaluation results.
- Recommend candidates for HR review.

The system supports configurable LLM-based evaluation and a built-in keyword-based scoring mechanism.

The agent cannot independently approve or reject a candidate.

### Agent 2 — Conversational AI Screening

The second agent conducts AI-assisted candidate screening using ElevenLabs conversational voice technology.

Responsibilities:

- Generate candidate screening access.
- Support screening invitations via email.
- Provide AI disclosure and request candidate consent.
- Conduct job-related screening conversations.
- Address resume gaps and relevant qualifications.
- Collect candidate responses.
- Process screening transcripts.
- Extract candidate interview availability using Gemini.
- Prepare screening information for HR review.

HR approval is required before advancing to interview scheduling.

### Agent 3 — Intelligent Interview Scheduler

The third agent coordinates interview scheduling using candidate and interviewer availability.

Responsibilities:

- Retrieve candidate availability.
- Retrieve interviewer availability.
- Identify overlapping time windows.
- Consider the required interview duration.
- Check existing interview schedules.
- Identify suitable interview slots.
- Save scheduled interview details.
- Generate interview meeting links.
- Send interview invitations through email.

Scheduling is initiated under HR control after the candidate has been approved for a final interview.

## Human-in-the-Loop Decision Making

NexHire maintains human oversight at critical stages of the recruitment process.

| Control Point | Purpose |
|---|---|
| Resume Evaluation | HR reviews the resume score before approving candidate screening |
| Screening Review | HR reviews screening results before approving the final interview |
| Interview Scheduling | HR manages availability and initiates final interview scheduling |

AI-generated recommendations assist recruiters rather than replacing human hiring decisions.

## System Architecture

```mermaid
flowchart TB
    HR[HR Dashboard]
    Candidate[Candidate Screening Portal]
    Interviewer[Interviewer Availability]

    subgraph Frontend
        UI[React + Vite + Tailwind CSS]
    end

    subgraph Backend
        API[FastAPI REST API]
        Auth[Authentication and Authorization]
        A1[Agent 1 - Resume Evaluation]
        A2[Agent 2 - Voice Screening]
        A3[Agent 3 - Interview Scheduler]
        Services[Supporting Services]
    end

    subgraph External_Services
        Gemini[Google Gemini API]
        Voice[ElevenLabs API]
        Email[SMTP Email Service]
    end

    subgraph Data_Layer
        DB[(PostgreSQL)]
        Storage[Private File Storage]
    end

    HR --> UI
    Candidate --> UI
    Interviewer --> UI
    UI --> API
    API --> Auth
    API --> A1
    API --> A2
    API --> A3
    API --> Services
    A1 --> Gemini
    A2 --> Voice
    A2 --> Gemini
    A3 --> DB
    Services --> Email
    Services --> DB
    Services --> Storage
    API --> DB
```

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite, Tailwind CSS |
| Backend | Python, FastAPI, Uvicorn |
| Database | PostgreSQL, SQLAlchemy |
| Generative AI | Google Gemini API |
| Voice AI | ElevenLabs Conversational AI |
| Data Validation | Pydantic |
| Authentication | JWT, bcrypt |
| Communication | REST APIs, SMTP |
| Meeting Links | Jitsi Meet |
| Infrastructure | Docker, Docker Compose |
| Version Control | Git, GitHub |

## Project Structure

```text
NexHire/
├── backend/
│   ├── app/
│   │   ├── agents/
│   │   │   ├── agent1_resume_scoring.py
│   │   │   ├── agent2_screening.py
│   │   │   └── agent3_scheduler.py
│   │   ├── core/
│   │   ├── models/
│   │   ├── routers/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── main.py
│   ├── scripts/
│   ├── tests/
│   ├── .env.example
│   └── requirements.txt
├── database/
│   ├── schema.sql
│   ├── 002_audit_append_only.sql
│   ├── 003_screening_audio.sql
│   └── 004_screening_candidate_access.sql
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   └── utils/
│   ├── .env.example
│   └── package.json
├── screenshots/
├── docker-compose.yml
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Python
- Node.js and npm
- PostgreSQL
- Google Gemini API key
- ElevenLabs API key and configured conversational agent
- SMTP credentials for email invitations

### 1. Clone the Repository

```bash
git clone https://github.com/ujalabasit7175/NexHire.git
cd NexHire
```

### 2. Database Setup

Create a PostgreSQL database:

```bash
createdb hr_hiring_automation
```

Initialize the database:

```bash
psql -d hr_hiring_automation -f database/schema.sql
```

Additional database migration scripts are available in the `database/` directory. Review the existing schema before applying migrations.

Alternatively, configure `POSTGRES_PASSWORD` in a local root `.env` file and start PostgreSQL using Docker Compose:

```bash
docker compose up -d
```

### 3. Backend Setup

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment on Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

On Linux or macOS:

```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a local `.env` file using `.env.example` as a template.

Configure the database connection, authentication secret, AI services, and email settings.

Create the required user accounts:

```bash
python -m scripts.create_user
```

Start the backend:

```bash
python -m uvicorn app.main:app --reload
```

- Backend URL: http://localhost:8000
- API Documentation: http://localhost:8000/docs

### 4. Frontend Setup

Open another terminal from the project root:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL: http://localhost:5173

## Environment Configuration

NexHire uses environment variables for sensitive configuration.

| Variable | Purpose |
|---|---|
| DATABASE_URL | PostgreSQL connection |
| SECRET_KEY | JWT authentication secret |
| LLM_PROVIDER | Language model provider |
| GEMINI_API_KEY | Gemini API authentication |
| LLM_MODEL | Language model selection |
| ELEVENLABS_API_KEY | ElevenLabs authentication |
| ELEVENLABS_AGENT_ID | Conversational AI agent |
| SMTP_HOST | Email server |
| SMTP_PORT | Email server port |
| SMTP_USERNAME | Email account |
| SMTP_PASSWORD | Email authentication |
| MEETING_LINK_BASE | Interview meeting link configuration |
| STORAGE_DIR | Private file storage |
| MAX_UPLOAD_MB | Maximum resume upload size |
| CORS_ORIGINS | Allowed frontend origins |
| ACCESS_TOKEN_MINUTES | Authentication token lifetime |

Refer to `backend/.env.example` for the configuration template.

Never commit actual credentials, API keys, or private candidate information.

## Security and Privacy

NexHire incorporates security mechanisms intended to protect recruitment workflows and sensitive candidate information.

- JWT-based authentication
- Password hashing using bcrypt
- Role-based authorization
- Server-side approval and status controls
- Private candidate file storage
- Resume upload validation
- Candidate consent mechanisms
- Recruitment activity auditing
- Environment-based secret management
- Restricted access to interviewer availability
- Human-controlled recruitment decisions

Resume files, private storage, API credentials, and local environment files are excluded from version control.

When external AI providers are enabled, relevant resume and screening information may be transmitted to those providers. Appropriate consent, privacy notices, and data-handling policies are required before production use.

## Testing and Validation

The repository includes an end-to-end smoke testing script:

```bash
cd backend
python -m tests.e2e_smoke
```

Run tests using an isolated test database and synthetic candidate information.

To verify the frontend production build:

```bash
cd frontend
npm run build
```

The application has been demonstrated through a recorded recruitment workflow covering:

- Job position management
- Resume evaluation and scoring
- HR approval
- Candidate screening invitations
- Live conversational AI screening
- Screening completion
- Interview scheduling
- Candidate interview invitation delivery

Gemini-based candidate availability extraction was also tested using an existing screening transcript, with the extracted availability saved to the database.

Email delivery may fail independently for individual recipients. Communication logs should be reviewed when notification failures occur.

## Future Enhancements

- Google Calendar integration
- Microsoft Outlook Calendar integration
- Advanced recruitment analytics
- Multilingual conversational screening
- Automated interview reminders
- Enhanced candidate reporting
- Recruitment fairness and bias evaluation
- Email delivery retry and monitoring
- Production deployment and monitoring
- Data retention and deletion controls

## Project Status

NexHire is a functional AI-assisted recruitment automation prototype.

Production deployment requires additional security assessment, privacy compliance, reliability testing, and recruitment fairness evaluation.

## Developer

**Ujala Basit**

Computer Science | Artificial Intelligence | Machine Learning

GitHub: [ujalabasit7175](https://github.com/ujalabasit7175)

---

**NexHire — Intelligent recruitment. Human decisions.**
