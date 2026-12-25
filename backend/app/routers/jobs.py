
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.deps import require_hr
from app.models.job import Job, JobScoringCriterion, JobScreeningQuestion, JobSkill
from app.models.user import User
from app.schemas.job import JobIn, JobOut
from app.services.audit_service import Actor, write_audit
from app.services.rubric import DEFAULT_CRITERIA, weights_error

router = APIRouter(prefix="/jobs", tags=["jobs"])


def _apply(db: Session, job: Job, body: JobIn) -> None:
    interviewer = None

    if body.assigned_interviewer_id:
        interviewer = db.get(User, body.assigned_interviewer_id)

        if (
            not interviewer
            or not interviewer.is_active
            or interviewer.role not in ("HR", "INTERVIEWER")
        ):
            raise HTTPException(
                422,
                "The selected interviewer is not an active HR or employee.",
            )

    if body.status == "OPEN" and not interviewer:
        raise HTTPException(
            422,
            "Assign an interviewer before opening this job.",
        )

    criteria = (
        [c.model_dump() for c in body.criteria]
        or [dict(c, is_active=True) for c in DEFAULT_CRITERIA]
    )

    names = [c["criterion_name"].strip().lower() for c in criteria]

    if len(set(names)) != len(names):
        raise HTTPException(
            422,
            "Scoring criterion names must be unique.",
        )

    if body.status == "OPEN":
        if err := weights_error(criteria):
            raise HTTPException(422, err)

        if not any(s.skill_type == "REQUIRED" for s in body.skills):
            raise HTTPException(
                422,
                "Add at least one required skill before opening the job.",
            )

    job.title = body.title.strip()
    job.description = body.description.strip()
    job.min_experience_years = body.min_experience_years
    job.location = body.location
    job.work_mode = body.work_mode
    job.employment_type = body.employment_type
    job.status = body.status
    job.assigned_interviewer_id = body.assigned_interviewer_id

    db.flush()

    for model in (
        JobSkill,
        JobScoringCriterion,
        JobScreeningQuestion,
    ):
        db.execute(
            delete(model).where(model.job_id == job.id)
        )

    seen = set()

    for skill in body.skills:
        key = (
            skill.skill_name.strip().lower(),
            skill.skill_type,
        )

        if key not in seen:
            seen.add(key)

            db.add(
                JobSkill(
                    job_id=job.id,
                    skill_name=skill.skill_name.strip(),
                    skill_type=skill.skill_type,
                )
            )

    for i, criterion in enumerate(criteria, start=1):
        db.add(
            JobScoringCriterion(
                job_id=job.id,
                criterion_name=criterion["criterion_name"].strip(),
                description=criterion.get("description"),
                weight=criterion["weight"],
                sort_order=i,
                is_active=criterion.get("is_active", True),
            )
        )

    for i, question in enumerate(body.questions, start=1):
        db.add(
            JobScreeningQuestion(
                job_id=job.id,
                question_text=question.question_text.strip(),
                question_category=question.question_category,
                display_order=i,
                is_required=question.is_required,
                is_active=question.is_active,
            )
        )

    db.flush()
    db.expire(job)


@router.get("", response_model=list[JobOut])
def list_jobs(
    db: Session = Depends(get_db),
    _: User = Depends(require_hr),
):
    return db.scalars(
        select(Job).order_by(Job.created_at.desc())
    ).all()


@router.get("/{job_id}", response_model=JobOut)
def get_job(
    job_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr),
):
    job = db.get(Job, job_id)

    if not job:
        raise HTTPException(404, "Job not found.")

    return job


@router.post("", response_model=JobOut, status_code=201)
def create_job(
    body: JobIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr),
):
    job = Job(
        title=body.title,
        description=body.description,
        created_by=user.id,
    )

    db.add(job)
    db.flush()

    _apply(db, job, body)

    write_audit(
        db,
        actor=Actor.user(user),
        action="JOB_CREATED",
        job_id=job.id,
        new_status=job.status,
    )

    db.commit()

    return db.get(Job, job.id)


@router.put("/{job_id}", response_model=JobOut)
def update_job(
    job_id: uuid.UUID,
    body: JobIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr),
):
    job = db.get(Job, job_id)

    if not job:
        raise HTTPException(404, "Job not found.")

    old = job.status

    _apply(db, job, body)

    write_audit(
        db,
        actor=Actor.user(user),
        action="JOB_UPDATED",
        job_id=job.id,
        previous_status=old,
        new_status=job.status,
    )

    db.commit()

    return db.get(Job, job.id)
