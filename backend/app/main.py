import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.agents.errors import AgentPreconditionError
from app.core.config import settings
from app.routers import applications, approvals, auth, jobs, scheduling, screening, users
from app.services.llm_client import LLMError
from app.services.state_machine import InvalidTransition

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("hr")
settings.validate_runtime()

prod = settings.is_production
app = FastAPI(title="AI HR Hiring Automation", version="1.0.0",
              docs_url=None if prod else "/docs", redoc_url=None, openapi_url=None if prod else "/openapi.json")

app.add_middleware(CORSMiddleware, allow_origins=settings.cors_list, allow_credentials=False,
                   allow_methods=["GET", "POST", "PUT"], allow_headers=["Authorization", "Content-Type"])


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store"
    if prod:
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    return response


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    # Strip "input" so submitted values (e.g. passwords) are never echoed back.
    errors = [{"loc": e.get("loc"), "msg": e.get("msg")} for e in exc.errors()]
    return JSONResponse({"detail": errors}, status_code=422)


@app.exception_handler(InvalidTransition)
@app.exception_handler(AgentPreconditionError)
async def conflict_handler(request: Request, exc: Exception):
    return JSONResponse({"detail": str(exc)}, status_code=409)


@app.exception_handler(LLMError)
async def llm_handler(request: Request, exc: LLMError):
    return JSONResponse({"detail": str(exc)}, status_code=502)


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    log.error("Unhandled error on %s %s (%s)", request.method, request.url.path, type(exc).__name__)
    return JSONResponse({"detail": "Something went wrong on the server."}, status_code=500)


for r in (auth.router, users.router, jobs.router, applications.router, approvals.router, screening.router, scheduling.router):
    app.include_router(r, prefix="/api/v1")


@app.get("/health")
def health():
    return {"status": "ok"}
