# Family Members Land Management System

A multi-tenant SaaS-style platform for families to manage land registries using open-source tools.

## Architecture & Tech Stack

**Backend:**
- Python 3.x with FastAPI
- PostgreSQL & SQLAlchemy ORM
- Shapely (Polygon manipulation and area calculation)
- PyJWT (Authentication)
- Local File Storage (Document versioning)

**Frontend:**
- React (Vite)
- Leaflet (OpenStreetMap integration)
- Chart.js (Dashboard analytics)
- Axios (HTTP client)

## Core Features
- **Multi-Tenancy:** Users can belong to multiple families with strict data isolation.
- **Roles:** Admin, Member, Viewer.
- **Geometry Engine:** Supports Directional Entry, Map Click Drawing, and Mixed Editing. Area is natively calculated in Square Meters.
- **Approval Workflow:** Members submit land; Admins approve and transfer ownership.
- **Audit Logging:** Every critical action is tracked.
- **Dynamic PDF Exports:** Report generation featuring mapping screenshots and calculated properties.

*For detailed API endpoints, see `docs/API_SPEC.md`.*
*For geometry math rules, see `docs/GEOMETRY_ENGINE.md`.*
