# Database Schema & ER Diagram

## ER Diagram

```mermaid
erDiagram
    users ||--o{ family_memberships : "belongs to"
    families ||--o{ family_memberships : "has members"
    families ||--o{ invite_links : "has"
    families ||--o{ lands : "contains"
    users ||--o{ land_ownerships : "owns"
    lands ||--o{ land_ownerships : "has owners"
    lands ||--o{ documents : "has"
    families ||--o{ audit_logs : "tracks"
    users ||--o{ audit_logs : "performed by"

    users {
        uuid id PK
        string email UK
        string phone UK
        boolean is_active
        timestamp created_at
    }

    families {
        uuid id PK
        string name
        timestamp created_at
    }

    family_memberships {
        uuid id PK
        uuid user_id FK
        uuid family_id FK
        string role "Admin, Member, Viewer"
        timestamp joined_at
    }

    invite_links {
        uuid id PK
        uuid family_id FK
        string token UK
        string role "Member, Viewer"
        timestamp expires_at
        boolean is_active
    }

    lands {
        uuid id PK
        uuid family_id FK
        string name
        jsonb geometry "GeoJSON"
        float area_sqm "Square Meters"
        float centroid_lat
        float centroid_lng
        string status "Pending, Approved, Rejected"
        timestamp created_at
        timestamp updated_at
    }

    land_ownerships {
        uuid id PK
        uuid land_id FK
        uuid user_id FK
        float ownership_percentage
        uuid family_id FK
        timestamp created_at
    }

    documents {
        uuid id PK
        uuid land_id FK
        string filename
        string file_path
        int version
        timestamp uploaded_at
    }

    audit_logs {
        uuid id PK
        uuid family_id FK
        uuid user_id FK
        string action "CREATE_LAND, APPROVE_LAND, TRANSFER_OWNERSHIP"
        string entity_type "Land, Document, Member"
        uuid entity_id
        jsonb details
        timestamp created_at
    }
```

## Schema Details & Multi-Tenancy

1. **Multi-Tenancy Enforced:** By ensuring `lands`, `invite_links`, `family_memberships`, and `audit_logs` universally possess `family_id`. Every single route in the API will validate the authenticated User has a `family_memberships` row for the scoped `family_id` before yielding a payload.
2. **Data Isolation:** `family_id` acts as the primary partition boundary. All FK relations like `family_id`, `user_id`, and `land_id` feature BTREE indexes for rapid tenant lookups.
3. **Geometry Integrity:** `lands.geometry` utilizes JSONB natively. Because strict DB queries aren't executing GIS bounds natively right now (Shapely does calculations on extraction/insertion in Python space), JSONB is sufficient, highly performant, and easily extractable via API. `centroid_lat` and `centroid_lng` are stored explicitly in float fields to allow the Leaflet map to rapidly jump to properties without parsing GeoJSON payloads.
4. **Audit Immutability:** `audit_logs` are strictly highly append-only. No UPDATEs or DELETEs are written for this table.
5. **Ownership Integrity:** `land_ownerships` enforces a `UNIQUE(land_id, user_id)` constraint to prevent duplicate shares from being allocated to the same member natively.
