-- Optional hardening: make audit_logs append-only at the database level.
-- Run once, after schema.sql:  psql -U postgres -d hr_hiring_automation -f database/002_audit_append_only.sql
CREATE OR REPLACE FUNCTION forbid_audit_change() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_no_update_delete
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION forbid_audit_change();
