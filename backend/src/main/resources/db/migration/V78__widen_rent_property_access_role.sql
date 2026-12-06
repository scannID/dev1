-- Staff roles COLLECTOR / CARETAKER / VIEWER were added after the original
-- OWNER | MANAGER | OWNER_MANAGER set. Some H2/dev DBs constrained ROLE as an
-- enum of only the original three, which made invites return HTTP 409.
ALTER TABLE rent_property_access
    ALTER COLUMN role TYPE VARCHAR(32);

COMMENT ON COLUMN rent_property_access.role IS
    'OWNER | OWNER_MANAGER | MANAGER | COLLECTOR | CARETAKER | VIEWER';
