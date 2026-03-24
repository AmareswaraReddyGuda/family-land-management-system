# API Specification

## 1. Authentication (`/api/v1/auth`)
* `POST /login` - Initiate simulation of Mobile OTP.
* `POST /verify-otp` - Verify OTP and return JWT Access/Refresh tokens.

## 2. Families (`/api/v1/families`)
* `POST /` - (Admin) Create a new family.
* `GET /` - List all families the current user belongs to.
* `GET /{id}` - Get family details (subject to RBAC).
* `POST /{id}/invite-links` - (Admin) Generate a reusable invite link for a specific role (Admin/Member/Viewer).
* `POST /join` - Consume an invite link to join a family.

## 3. Land & Geometry (`/api/v1/lands`)
* `POST /` - (Member) Submit new land geometry (accepts GeoJSON OR Directional array). Status defaults to `Pending`.
* `GET /` - List all lands in the active family context.
* `GET /{id}` - Get precise land entry showing coordinates, area, unit converted metrics.
* `PUT /{id}/status` - (Admin) Approve or Reject pending lands.
* `POST /{id}/transfer` - (Admin) Transfer land ownership to another member in the family.

## 4. Documents (`/api/v1/lands/{id}/documents`)
* `POST /` - Upload local file directly. Stores version metadata.
* `GET /` - List all documents attached to the land.

## 5. Audit logs (`/api/v1/audit-logs`)
* `GET /` - View immutable history of transfers, status changes, and creations (Family isolated).

## 6. Export (`/api/v1/export`)
* `GET /lands/{id}/pdf` - Generate and download a PDF portfolio of the land.
