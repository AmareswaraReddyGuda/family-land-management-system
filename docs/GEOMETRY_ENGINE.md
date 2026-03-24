# Geometry Engine Rules

This document outlines the strict mathematical parameters for the Python Shapely backend Geometry Engine.

## Coordinates & Storage
* All ingested coordinates are **WGS84 (Longitude, Latitude)** format.
* Geometry is stored in the PostgreSQL database directly as standard `GeoJSON` inside a JSONB column or PostGIS `geometry` column (if installed, else JSONB text).

## Core Area Calculation
* Because WGS84 measures degrees, it cannot be reliably used to calculate square meters natively.
* The system utilizes **Shapely** alongside `pyproj` to project the coordinates into an equal-area projection representation (like standard UTM zone or Web Mercator EPSG:3857) to compute surface area.
* The explicit, universally accurate **Square Meters (sq.m)** metric is saved inside the Land database record.

## Unit Conversions
The frontend and export engines request data. The backend serves the base `sq.m` metric and provides exact conversions.

**Supported Standard Units:**
* 1 square meter = 10.7639 square feet
* 1 square meter = 0.000247105 Acres

**Supported Local Units:**
* **Cent**: 1 Cent = 435.6 sq.ft = 40.4686 sq.m
* **Guntha**: 1 Guntha = 1089 sq.ft = 101.171 sq.m
* *(Note: 1 Acre = 100 Cents = 40 Gunthas)*

## Input Modes
1. **Mode 1 - Directional Entry:** 
   The User enters a Starting Point coordinate, and sequential edges defined by an Angle (Bearing in degrees away from True North) and Distance (meters). The Backend constructs the Polygon by mathematically projecting the sequential points using inverse geodetics (`geopy` distance).
2. **Mode 2 - Map Click Drawing:** 
   The Leaflet React wrapper exports a WGS84 GeoJSON natively which is ingested verbatim.
3. **Mode 3 - Mixed Editing:** 
   Allows adjusting existing points natively.
