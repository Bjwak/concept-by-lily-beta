-- ConceptByLily-Staging
-- Keep public SELECT access governed by RLS, but remove all direct table writes
-- from the anonymous browser role. RLS does not protect TRUNCATE.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
ON ALL TABLES IN SCHEMA public FROM anon;

-- Authenticated browser sessions may perform only row-scoped operations
-- explicitly allowed by RLS. They must not bypass RLS with TRUNCATE.
REVOKE TRUNCATE, REFERENCES, TRIGGER
ON ALL TABLES IN SCHEMA public FROM authenticated;

-- Public RPCs run with their owner privileges; the browser does not need
-- direct access to database sequences.
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE UPDATE ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
