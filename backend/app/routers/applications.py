
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.agents import agent1_resume_scoring as agent1
from app.agents import agent2_screening as agent2
from app.agents.errors import AgentPreconditionError
from app.core.config import settings
from app.core.database import get_db
from app.deps import require_hr
from app.models.application import Application
from app.models.audit import AuditLog
from app.models.candidate import Candidate
from app.models.job import Job
from app.models.resume import Resume, ResumeEvaluation
from app.models.user import User
from app.schemas.application import (
    AuditOut,
    CandidateOut,
    EvaluationOut,
    ManualReviewIn,
    ResumeOut,
)
from app.services.audit_service import Actor, write_audit
from app.services.email_service import EmailError, send_email
from app.services.file_storage import (
    UploadRejected,
    absolute_path,
    delete_file,
    save_upload,
)
from app.services.resume_parser import ExtractionFailed, extract_text, guess_contact
from app.services.screening_access import generate_candidate_token
from app.services.state_machine import (
    InvalidTransition,
    change_status,
    lock_application,
)
from app.services.candidate_matching import (
    find_exact_match,
    find_possible_name_matches,
)

router = APIRouter(tags=["applications"])


class _Duplicate(Exception):
    pass


class DecisionIn(BaseModel):
    reason: str | None = None


class ApplicationDetail(BaseModel):
    id: uuid.UUID
    job_id: uuid.UUID
    job_title: str
    status: str
    decision_reason: str | None
    applied_at: datetime
    candidate: CandidateOut
    resume: ResumeOut | None
    evaluation: EvaluationOut | None


def _current_resume(db: Session, application_id) -> Resume | None:
    return db.scalar(
        select(Resume).where(
            Resume.application_id == application_id,
            Resume.is_current.is_(True),
        )
    )


def _latest_eval(db: Session, resume_id) -> ResumeEvaluation | None:
    return db.scalar(
        select(ResumeEvaluation)
        .where(ResumeEvaluation.resume_id == resume_id)
        .order_by(ResumeEvaluation.evaluated_at.desc())
        .limit(1)
    )


@router.get("/jobs/{job_id}/applications")
def list_applications(
    job_id: uuid.UUID,
    status: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr),
):
    q = select(Application).where(Application.job_id == job_id)

    if status:
        q = q.where(Application.status == status)

    apps = db.scalars(q).unique().all()
    ids = [a.id for a in apps]

    evals = {}
    extraction = {}

    if ids:
        rows = db.execute(
            select(
                Resume.application_id,
                Resume.extraction_status,
                ResumeEvaluation,
            )
            .outerjoin(ResumeEvaluation, ResumeEvaluation.resume_id == Resume.id)
            .where(
                Resume.application_id.in_(ids),
                Resume.is_current.is_(True),
            )
            .order_by(ResumeEvaluation.evaluated_at.desc().nulls_last())
        ).all()

        for aid, ext, ev in rows:
            extraction.setdefault(aid, ext)

            if ev is not None:
                evals.setdefault(aid, ev)

    out = [
        {
            "id": a.id,
            "candidate_name": a.candidate.display_name,
            "email": a.candidate.email,
            "status": a.status,
            "applied_at": a.applied_at,
            "extraction_status": extraction.get(a.id),
            "overall_score": evals[a.id].overall_score if a.id in evals else None,
            "recommendation": evals[a.id].recommendation if a.id in evals else None,
        }
        for a in apps
    ]

    out.sort(
        key=lambda r: (
            r["overall_score"] is None,
            -(r["overall_score"] or 0),
        )
    )

    return out


@router.post("/jobs/{job_id}/resumes")
def upload_resumes(
    job_id: uuid.UUID,
    background: BackgroundTasks,
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_hr),
):
    job = db.get(Job, job_id)

    if not job:
        raise HTTPException(404, "Job not found.")

    if job.status != "OPEN":
        raise HTTPException(409, "Resumes can only be uploaded to an open job.")

    if len(files) > settings.max_files_per_upload:
        raise HTTPException(
            413,
            f"Upload at most {settings.max_files_per_upload} files at a time.",
        )

    actor = Actor.user(user)
    results = []

    for f in files:
        stored = None

        try:
            stored = save_upload(f)

            text, err = None, None

            try:
                text = extract_text(
                    absolute_path(stored.relative_path),
                    stored.mime,
                )
            except ExtractionFailed as exc:
                err = str(exc)

            contact = guess_contact(text) if text else {}

            candidate, match_type = find_exact_match(db, contact)
            possible_matches = []

            if candidate is None:
                possible_matches = find_possible_name_matches(db, contact)

                candidate = Candidate(
                    first_name=contact.get("first_name"),
                    last_name=contact.get("last_name"),
                    email=contact.get("email"),
                    phone_number=contact.get("phone"),
                )

                db.add(candidate)
                db.flush()

            existing_application = db.scalar(
                select(Application.id).where(
                    Application.candidate_id == candidate.id,
                    Application.job_id == job.id,
                )
            )

            if existing_application:
                raise _Duplicate()

            app = Application(
                candidate_id=candidate.id,
                job_id=job.id,
                application_source="HR_UPLOAD",
            )

            db.add(app)
            db.flush()

            db.add(
                Resume(
                    application_id=app.id,
                    original_filename=stored.original_name,
                    storage_path=stored.relative_path,
                    mime_type=stored.mime,
                    file_size_bytes=stored.size,
                    file_sha256=stored.sha256,
                    extracted_text=text,
                    extraction_status="SUCCEEDED" if text else "NEEDS_MANUAL_REVIEW",
                    extraction_error=err,
                    uploaded_by=user.id,
                    extracted_at=datetime.now(timezone.utc) if text else None,
                )
            )

            write_audit(
                db,
                actor=actor,
                action="RESUME_UPLOADED",
                application_id=app.id,
                new_status="RESUME_RECEIVED",
            )

            if err:
                change_status(
                    db,
                    app,
                    "NEEDS_MANUAL_REVIEW",
                    actor=Actor.system(),
                    action="EXTRACTION_FAILED",
                    comments=err,
                )

            db.commit()

            if text:
                background.add_task(agent1.run_in_background, app.id)

            result = {
                "filename": stored.original_name,
                "ok": True,
                "application_id": str(app.id),
                "message": (
                    "Uploaded. Scoring started."
                    if text
                    else f"Uploaded, but needs manual review: {err}"
                ),
            }

            if possible_matches:
                result["possible_candidate_matches"] = [
                    {
                        "candidate_id": str(match.id),
                        "name": match.display_name,
                        "email": match.email,
                        "similarity": round(score, 1),
                    }
                    for match, score in possible_matches
                ]

            results.append(result)

        except UploadRejected as exc:
            db.rollback()

            results.append({
                "filename": (f.filename or "file")[:200],
                "ok": False,
                "message": str(exc),
            })

        except _Duplicate:
            db.rollback()

            if stored:
                delete_file(stored.relative_path)

            results.append({
                "filename": stored.original_name,
                "ok": False,
                "message": "This candidate has already applied for this job.",
            })

        except IntegrityError:
            db.rollback()

            if stored:
                delete_file(stored.relative_path)

            results.append({
                "filename": (f.filename or "file")[:200],
                "ok": False,
                "message": "Could not save this resume.",
            })

    return {"results": results}


@router.get("/applications/{application_id}", response_model=ApplicationDetail)
def get_application(
    application_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr),
):
    app = db.get(Application, application_id)

    if not app:
        raise HTTPException(404, "Application not found.")

    resume = _current_resume(db, app.id)
    evaluation = _latest_eval(db, resume.id) if resume else None

    return ApplicationDetail(
        id=app.id,
        job_id=app.job_id,
        job_title=app.job.title,
        status=app.status,
        decision_reason=app.decision_reason,
        applied_at=app.applied_at,
        candidate=CandidateOut.model_validate(app.candidate),
        resume=ResumeOut.model_validate(resume) if resume else None,
        evaluation=EvaluationOut.model_validate(evaluation) if evaluation else None,
    )


@router.post("/applications/{application_id}/approve-screening")
def approve_for_screening(
    application_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr),
):
    app = lock_application(db, application_id)

    if not app:
        raise HTTPException(404, "Application not found.")

    if app.status != "SCORED_HR_REVIEW":
        raise HTTPException(
            409,
            "Only applications awaiting HR review can be approved for screening.",
        )

    candidate = app.candidate

    if not candidate.email:
        raise HTTPException(
            409,
            "This candidate does not have an email address. Update the candidate details before approving.",
        )

    try:
        # HR approval is the only action that starts Agent 2.
        change_status(
            db,
            app,
            "APPROVED_FOR_SCREENING",
            actor=Actor.user(user),
            action="HR_APPROVED_FOR_SCREENING",
        )

        # Create the screening call and its questions.
        call = agent2.prepare_call(db, app)

        # Generate a secure, expiring candidate link.
        token, token_hash, expires_at = generate_candidate_token()

        call.candidate_access_token_hash = token_hash
        call.candidate_access_expires_at = expires_at

        screening_url = (
            f"{settings.frontend_base_url.rstrip('/')}"
            f"/candidate-screening/{token}"
        )

        subject = f"AI Screening Invitation - {app.job.title}"

        body = (
            f"Hello {candidate.display_name},\n\n"
            f"Thank you for applying for the {app.job.title} position.\n\n"
            "The HR team has reviewed your application and invited you "
            "to complete the AI voice screening.\n\n"
            "Please use the secure link below to begin:\n"
            f"{screening_url}\n\n"
            "This link will expire in 7 days.\n\n"
            "During the screening, you will be asked for consent before "
            "any conversation is recorded or transcribed.\n\n"
            "Regards,\n"
            "HR Hiring Team"
        )

        # Send before committing. If delivery fails, the DB changes roll back.
        send_email(candidate.email, subject, body)

        write_audit(
            db,
            actor=Actor.user(user),
            action="SCREENING_INVITATION_EMAIL_SENT",
            application_id=app.id,
            details={
                "screening_call_id": str(call.id),
                "recipient": candidate.email,
                "expires_at": expires_at.isoformat(),
            },
        )

        db.commit()

        return {
            "message": "Candidate approved. Screening invitation sent successfully.",
            "status": app.status,
            "screening_call_id": str(call.id),
            "email": candidate.email,
        }

    except EmailError as exc:
        db.rollback()
        raise HTTPException(
            502,
            "The screening invitation email could not be sent. The application was not approved. Please try again.",
        ) from exc

    except (AgentPreconditionError, InvalidTransition) as exc:
        db.rollback()
        raise HTTPException(409, str(exc)) from exc

    except Exception:
        db.rollback()
        raise


@router.post("/applications/{application_id}/reject")
def reject_application(
    application_id: uuid.UUID,
    body: DecisionIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr),
):
    app = lock_application(db, application_id)

    if not app:
        raise HTTPException(404, "Application not found.")

    if app.status not in {"SCORED_HR_REVIEW", "NEEDS_MANUAL_REVIEW"}:
        raise HTTPException(
            409,
            "This application cannot be rejected from its current status.",
        )

    try:
        change_status(
            db,
            app,
            "REJECTED",
            actor=Actor.user(user),
            action="HR_REJECTED_APPLICATION",
            comments=body.reason,
        )

        db.commit()

        return {
            "message": "Application rejected.",
            "status": app.status,
        }

    except InvalidTransition as exc:
        db.rollback()
        raise HTTPException(409, str(exc)) from exc


@router.post("/applications/{application_id}/score", response_model=EvaluationOut)
def rescore(
    application_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr),
):
    """HR can rerun Agent 1 after fixing the job rubric."""
    return agent1.run(db, application_id)


@router.post("/applications/{application_id}/manual-review")
def manual_review(
    application_id: uuid.UUID,
    body: ManualReviewIn,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr),
):
    app = lock_application(db, application_id)

    if not app:
        raise HTTPException(404, "Application not found.")

    if app.status != "NEEDS_MANUAL_REVIEW":
        raise HTTPException(409, "This application does not need manual review.")

    cand = app.candidate

    if body.email:
        other = db.scalar(
            select(Candidate.id).where(
                func.lower(Candidate.email) == body.email.lower(),
                Candidate.id != cand.id,
            )
        )

        if other:
            raise HTTPException(
                409,
                "Another candidate already uses this email address.",
            )

        cand.email = body.email.lower()

    cand.first_name = body.first_name
    cand.last_name = body.last_name
    cand.phone_number = body.phone_number

    resume = _current_resume(db, app.id)
    resume.extracted_text = body.resume_text
    resume.extraction_status = "SUCCEEDED"
    resume.extraction_error = None
    resume.extracted_at = datetime.now(timezone.utc)

    change_status(
        db,
        app,
        "RESUME_RECEIVED",
        actor=Actor.user(user),
        action="MANUAL_DATA_ENTRY",
    )

    db.commit()

    background.add_task(agent1.run_in_background, app.id)

    return {"status": app.status}


@router.get("/applications/{application_id}/audit-logs", response_model=list[AuditOut])
def audit_logs(
    application_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr),
):
    return db.scalars(
        select(AuditLog)
        .where(AuditLog.application_id == application_id)
        .order_by(AuditLog.created_at)
    ).all()
