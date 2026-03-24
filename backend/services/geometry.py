from shapely.geometry import shape
from geopy.distance import geodesic
import pyproj
from shapely.ops import transform

# Utility for geodesic projection to calculate true area in sq meters from WGS84
# We project to a generic equal area projection (e.g., EPSG:6933)
# EPSG:6933 is a cylindrical equal-area projection perfect for global extent true area.
project_to_equal_area = pyproj.Transformer.from_crs(
    "EPSG:4326", "EPSG:6933", always_xy=True
).transform

def convert_metrics(area_sqm: float) -> dict:
    """Returns all requested agricultural conversions from a base of square meters."""
    sqft = area_sqm * 10.7639
    return {
        "sqm": round(area_sqm, 2),
        "sqft": round(sqft, 2),
        "acres": round(area_sqm * 0.000247105, 4),
        "cents": round(sqft / 435.6, 2), # 1 Cent = 435.6 sq ft
        "gunthas": round(sqft / 1089.0, 2) # 1 Guntha = 1089 sq ft
    }

def calculate_polygon_metrics(geojson_dict: dict) -> tuple[float, float, float]:
    """
    Parses a GeoJSON geometry, verifies it is a polygon, and calculates:
    1. Area in square meters globally accurate
    2. Centroid Latitude
    3. Centroid Longitude
    """
    if "type" not in geojson_dict or geojson_dict["type"] != "Polygon":
        raise ValueError("Geometry must be a valid GeoJSON Polygon")
        
    poly = shape(geojson_dict)
    
    # Calculate Centroid natively on WGS84 (sufficient for maps)
    centroid = poly.centroid
    
    # Project to EPSG:6933 for true area calculation
    projected_poly = transform(project_to_equal_area, poly)
    area_sqm = projected_poly.area
    
    return area_sqm, centroid.y, centroid.x

def generate_polygon_from_directional(start_lat: float, start_lng: float, edges: list) -> dict:
    """
    Takes a starting WGS84 coordinate and a list of {bearing, distance_meters}
    to mathematically construct a closed polygon using geopy geodetics.
    Returns standard GeoJSON dict.
    """
    coordinates = [[start_lng, start_lat]]
    current_point = (start_lat, start_lng)
    
    for edge in edges:
        bearing = edge.bearing
        distance = edge.distance
        
        # calculate next point utilizing Vincenty/Karney geodesic
        dest = geodesic(meters=distance).destination(
            current_point, bearing
        )
        
        # GeoJSON expects [Lon, Lat]
        coordinates.append([dest.longitude, dest.latitude])
        current_point = (dest.latitude, dest.longitude)
        
    # Polygons must be explicitly closed in GeoJSON
    if coordinates[0] != coordinates[-1]:
        coordinates.append(coordinates[0])
        
    # Return valid GeoJSON geometry dict
    return {
        "type": "Polygon",
        "coordinates": [coordinates]
    }
