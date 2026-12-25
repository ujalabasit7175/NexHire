"""End-to-end check of the whole workflow against a REAL PostgreSQL database loaded with database/schema.sql.

Use a throw-away database with synthetic data only:
  DATABASE_URL=postgresql+psycopg://... SECRET_KEY=<32+ chars> python -m tests.e2e_smoke
"""
import io
import sys
from datetime import datetime, timedelta, timezone

import fitz
from fastapi.testclient import TestClient
from sqlalchemy import text

sys.path.insert(0, ".")
from app.core.database import SessionLocal  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import User  # noqa: E402

PW = "synthetic-test-password-1"
ok_count = 0


def check(cond, msg):
    global ok_count
    if not cond:
        print("FAIL:", msg)
        sys.exit(1)
    ok_count += 1
    print("ok  -", msg)


def make_pdf(lines):
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((50, 60), "\n".join(lines), fontsize=11)
    return doc.tobytes()


def main():
    with SessionLocal() as db:
        db.execute(text("TRUNCATE users, jobs, candidates CASCADE"))  # synthetic DB only
        for name, email, role in [("Hannah HR", "hr@test.example", "HR"), ("Ivan Interviewer", "iv@test.example", "INTERVIEWER")]:
            db.add(User(full_name=name, email=email, password_hash=hash_password(PW), role=role))
        db.commit()
        interviewer_id = str(db.scalar(text("select id from users where role='INTERVIEWER'")))
    c = TestClient(app)

    check(c.get("/api/v1/jobs").status_code == 401, "unauthenticated request rejected")
    bad = c.post("/api/v1/auth/login", json={"email": "hr@test.example", "password": "wrong"})
    check(bad.status_code == 401 and "wrong" not in bad.text, "bad login rejected, password not echoed")
    hr = {"Authorization": "Bearer " + c.post("/api/v1/auth/login", json={"email": "hr@test.example", "password": PW}).json()["access_token"]}
    iv = {"Authorization": "Bearer " + c.post("/api/v1/auth/login", json={"email": "iv@test.example", "password": PW}).json()["access_token"]}
    check(c.get("/api/v1/jobs", headers=iv).status_code == 403, "interviewer cannot access HR endpoints")

    bad_rubric = {"title": "X", "description": "d", "status": "OPEN", "skills": [{"skill_name": "Python", "skill_type": "REQUIRED"}],
                  "criteria": [{"criterion_name": "A", "weight": 50}]}
    check(c.post("/api/v1/jobs", headers=hr, json=bad_rubric).status_code == 422, "opening a job with weights != 100 is refused")
    job = c.post("/api/v1/jobs", headers=hr, json={
        "title": "Computer Vision Engineer", "description": "Build CV models", "min_experience_years": 3, "status": "OPEN",
        "skills": [{"skill_name": "Python", "skill_type": "REQUIRED"}, {"skill_name": "PyTorch", "skill_type": "REQUIRED"},
                   {"skill_name": "C++", "skill_type": "PREFERRED"}],
        "questions": [{"question_text": "Are you open to relocation?"}]})
    check(job.status_code == 201 and len(job.json()["criteria"]) == 3, "job created with default rubric (40/40/20)")
    jid = job.json()["id"]
    check(c.put(f"/api/v1/jobs/{jid}", headers=hr, json={**job.json(), "skills": [{"skill_name": "Python", "skill_type": "REQUIRED"}, {"skill_name": "PyTorch", "skill_type": "REQUIRED"}],
          "criteria": [{"criterion_name": k["criterion_name"], "weight": float(k["weight"])} for k in job.json()["criteria"]],
          "questions": [{"question_text": "Are you open to relocation?"}, {"question_text": "Describe your best project."}]}).status_code == 200, "job update (children replaced) works")

    pdf = make_pdf(["Sara Khan", "sara.khan@candidate.example  +44 7700 900123", "",
                    "Developed PyTorch models for 5 years at TechCorp.", "Built Python services and led a project on object detection.",
                    "M.S. in Computer Science from State University."])
    files = [("files", ("sara.pdf", pdf, "application/pdf")), ("files", ("evil.txt", b"hello" * 50, "text/plain")),
             ("files", ("fake.pdf", b"not really a pdf" * 20, "application/pdf"))]
    up = c.post(f"/api/v1/jobs/{jid}/resumes", headers=hr, files=files).json()["results"]
    check(up[0]["ok"] and not up[1]["ok"] and not up[2]["ok"], "valid PDF accepted; .txt and fake PDF rejected")
    aid = up[0]["application_id"]
    dup = c.post(f"/api/v1/jobs/{jid}/resumes", headers=hr, files=[("files", ("sara.pdf", pdf, "application/pdf"))]).json()["results"][0]
    check(not dup["ok"], "duplicate application for same job refused")

    d = c.get(f"/api/v1/applications/{aid}", headers=hr).json()
    check(d["status"] == "SCORED_HR_REVIEW", "Agent 1 ran automatically -> SCORED_HR_REVIEW")
    ev = d["evaluation"]
    check(0 < ev["overall_score"] <= 100 and ev["evidence"], f"score computed ({ev['overall_score']}) with verified evidence")
    check("storage_path" not in c.get(f"/api/v1/applications/{aid}", headers=hr).text, "storage_path never exposed by API")
    ranked = c.get(f"/api/v1/jobs/{jid}/applications", headers=hr).json()
    check(ranked[0]["id"] == aid, "ranked candidate list works")

    check(c.post(f"/api/v1/applications/{aid}/approve-screening-result", headers=hr, json={"decision": "APPROVE"}).status_code == 409, "cannot skip approval #1 (wrong state -> 409)")
    check(c.post(f"/api/v1/applications/{aid}/approve-scoring", headers=hr, json={"decision": "REJECT"}).status_code == 422, "rejection requires a reason")
    r = c.post(f"/api/v1/applications/{aid}/approve-scoring", headers=hr, json={"decision": "APPROVE", "comment": "Strong match", "override_score": 90})
    check(r.json()["status"] == "SCREENING_PENDING", "HR approval #1 -> Agent 2 prepared call -> SCREENING_PENDING")

    calls = c.get(f"/api/v1/applications/{aid}/screening-calls", headers=hr).json()
    cid = calls[0]["id"]
    call = c.get(f"/api/v1/screening-calls/{cid}", headers=hr).json()
    check("AI" in call["greeting"] and len(call["responses"]) >= 4, f"call has AI disclosure + {len(call['responses'])} questions")
    check(c.post(f"/api/v1/screening-calls/{cid}/answers", headers=hr, json={"question_order": 1, "answer_text": "x"}).status_code == 409, "no answers stored before consent")
    c.post(f"/api/v1/screening-calls/{cid}/consent", headers=hr, json={"granted": True})
    for q in call["responses"]:
        c.post(f"/api/v1/screening-calls/{cid}/answers", headers=hr, json={"question_order": q["question_order"], "answer_text": "30 days notice, $120k, open to relocate"})
    done = c.post(f"/api/v1/screening-calls/{cid}/complete", headers=hr).json()
    check(done["call_status"] == "COMPLETED" and done["transcript_text"] and done["summary"], "call completed, transcript + summary saved")
    check(done["application_status"] == "SCREENING_COMPLETED_HR_REVIEW", "-> SCREENING_COMPLETED_HR_REVIEW")
    check(c.post(f"/api/v1/applications/{aid}/schedule/propose", headers=hr, json={"interviewer_user_id": interviewer_id}).status_code == 409, "Agent 3 blocked before approval #2")
    c.post(f"/api/v1/applications/{aid}/approve-screening-result", headers=hr, json={"decision": "APPROVE"})

    start = datetime.now(timezone.utc) + timedelta(days=2)
    end = start + timedelta(days=10)
    win = {"available_from": start.isoformat(), "available_to": end.isoformat(), "timezone": "UTC"}
    check(c.post(f"/api/v1/applications/{aid}/schedule/propose", headers=hr, json={"interviewer_user_id": interviewer_id}).status_code == 409, "propose needs availability first")
    c.post(f"/api/v1/applications/{aid}/availability", headers=hr, json=win)
    check(c.post(f"/api/v1/interviewers/{interviewer_id}/availability", headers=iv, json=win).status_code == 201, "interviewer adds own availability")
    p = c.post(f"/api/v1/applications/{aid}/schedule/propose", headers=hr, json={"interviewer_user_id": interviewer_id, "duration_minutes": 45, "timezone": "UTC"})
    check(p.status_code == 201 and len(p.json()["slots"]) == 3, "Agent 3 proposed 3 slots")
    sched = p.json()
    check("{{SLOT}}" in sched["email_body"], "draft email uses placeholders; nothing sent yet")
    check(c.get(f"/api/v1/applications/{aid}", headers=hr).json()["status"] == "INTERVIEW_PROPOSED", "-> INTERVIEW_PROPOSED")
    conf = c.post(f"/api/v1/schedules/{sched['id']}/confirm", headers=hr, json={"slot_id": sched["slots"][0]["id"], "email_subject": sched["email_subject"], "email_body": sched["email_body"]})
    check(conf.status_code == 200 and conf.json()["status"] == "SENT", "approval #3 -> invitation sent (console mode)")
    check(c.get(f"/api/v1/applications/{aid}", headers=hr).json()["status"] == "INTERVIEW_SCHEDULED", "-> INTERVIEW_SCHEDULED")
    check("{{" not in conf.json()["email_body"], "placeholders replaced in final email")

    logs = c.get(f"/api/v1/applications/{aid}/audit-logs", headers=hr).json()
    acts = [l["action"] for l in logs]
    check({"RESUME_UPLOADED", "AGENT1_SCORED", "HR_APPROVED_SCORING", "SCREENING_COMPLETED", "HR_APPROVED_SCREENING", "INTERVIEW_PROPOSED", "HR_APPROVED_INTERVIEW_INVITE", "INVITE_SENT"} <= set(acts), f"audit trail complete ({len(logs)} entries)")
    check(any(l["details"].get("override_score") == 90 for l in logs), "score override recorded in audit log")

    # consent declined path stores nothing
    pdf2 = make_pdf(["Omar Ali", "omar.ali@candidate.example", "Worked with Python for 2 years on data pipelines and a project on forecasting.", "B.Sc. Mathematics."])
    a2 = c.post(f"/api/v1/jobs/{jid}/resumes", headers=hr, files=[("files", ("omar.pdf", pdf2, "application/pdf"))]).json()["results"][0]["application_id"]
    c.post(f"/api/v1/applications/{a2}/approve-scoring", headers=hr, json={"decision": "APPROVE"})
    cid2 = c.get(f"/api/v1/applications/{a2}/screening-calls", headers=hr).json()[0]["id"]
    d2 = c.post(f"/api/v1/screening-calls/{cid2}/consent", headers=hr, json={"granted": False}).json()
    check(d2["consent_status"] == "DECLINED" and d2["transcript_text"] is None and d2["call_status"] == "ESCALATED_TO_HUMAN", "declined consent -> nothing stored, escalated to human")
    check(c.post(f"/api/v1/screening-calls/{cid2}/complete", headers=hr).status_code == 409, "cannot complete a call without consent")
    check(c.post(f"/api/v1/screening-calls/{cid2}/cancel", headers=hr, json={"reason": "CANCELLED"}).status_code == 200, "HR can end attempt")
    check(c.post(f"/api/v1/applications/{a2}/screening-calls", headers=hr).status_code == 201, "second screening attempt created")
    check(c.post(f"/api/v1/applications/{a2}/terminate", headers=hr, json={"outcome": "REJECTED", "comment": "Not a fit"}).status_code == 200, "HR rejects candidate with a reason")
    check(c.post(f"/api/v1/applications/{a2}/approve-scoring", headers=hr, json={"decision": "APPROVE"}).status_code == 409, "terminal state cannot be reopened")

    r = c.post("/api/v1/auth/login", json={"email": 123})
    check("input" not in r.text, "validation errors do not echo submitted input")
    check(c.get("/docs").status_code == 200, "docs available in development only")
    print(f"\nALL {ok_count} CHECKS PASSED")


if __name__ == "__main__":
    main()
