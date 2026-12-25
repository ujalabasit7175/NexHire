ALTER TABLE screening_calls
ADD COLUMN candidate_access_token_hash CHAR(64),
ADD COLUMN candidate_access_expires_at TIMESTAMPTZ;

CREATE UNIQUE INDEX uq_screening_candidate_token_hash
ON screening_calls(candidate_access_token_hash)
WHERE candidate_access_token_hash IS NOT NULL;