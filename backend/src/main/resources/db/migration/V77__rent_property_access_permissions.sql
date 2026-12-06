-- Section permissions for invited property staff (admin-console style).
CREATE TABLE IF NOT EXISTS rent_property_access_permissions (
    access_id  BIGINT       NOT NULL REFERENCES rent_property_access(id) ON DELETE CASCADE,
    permission VARCHAR(60)  NOT NULL,
    PRIMARY KEY (access_id, permission)
);

CREATE INDEX IF NOT EXISTS idx_rent_access_perms_access
    ON rent_property_access_permissions(access_id);
