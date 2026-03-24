import os
import uuid
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

def generate_family_report(family_name: str, lands_data: list, storage_dir: str) -> str:
    os.makedirs(storage_dir, exist_ok=True)
    file_path = os.path.join(storage_dir, f"report_{uuid.uuid4()}.pdf")
    
    c = canvas.Canvas(file_path, pagesize=letter)
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, 750, f"Geospatial Portfolio Report: Tenant [{family_name}]")
    
    c.setLineWidth(1)
    c.line(50, 740, 550, 740)
    
    c.setFont("Helvetica", 10)
    y = 710
    total_area_sqm = 0
    
    for idx, land in enumerate(lands_data, 1):
        total_area_sqm += land.area_sqm
        acres = land.area_sqm * 0.000247105
        irrigated_str = "Irrigated (Water Monitored)" if getattr(land, 'is_irrigated', False) else "Dry (Rain Fed)"
        
        c.setFont("Helvetica-Bold", 11)
        c.drawString(50, y, f"{idx}. {land.name}  [{land.status.upper()}]")
        
        c.setFont("Helvetica", 10)
        c.drawString(50, y-15, f"Operational Status: {irrigated_str}")
        c.drawString(50, y-30, f"Mathematical Area: {acres:.3f} Acres | {land.area_sqm:.0f} Sq.Meters")
        c.drawString(50, y-45, f"GIS Centroid Target: Latitude: {land.centroid_lat}, Longitude: {land.centroid_lng}")
        
        y -= 80
        if y < 100:
            c.showPage()
            c.setFont("Helvetica", 10)
            y = 750
            
    c.setLineWidth(1)
    c.line(50, y, 550, y)
    
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y-25, f"Aggregate Geographic Coverage: {(total_area_sqm * 0.000247105):.3f} Total Acres")
    
    c.save()
    return file_path
