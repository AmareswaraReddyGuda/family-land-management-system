import os
import uuid
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas
from backend.models.land import Land
from backend.services.geometry import convert_metrics

def generate_land_pdf(land: Land, export_dir: str) -> str:
    """
    Generates a PDF portfolio for a specific land including its metrics.
    Returns the absolute path to the generated PDF.
    """
    os.makedirs(export_dir, exist_ok=True)
    pdf_path = os.path.join(export_dir, f"Land_Report_{land.id}.pdf")
    
    # Calculate detailed metrics
    metrics = convert_metrics(land.area_sqm)
    
    # Create the PDF document
    c = canvas.Canvas(pdf_path, pagesize=letter)
    width, height = letter
    
    # Header
    c.setFont("Helvetica-Bold", 16)
    c.drawString(1 * inch, height - 1 * inch, f"Property Portfolio: {land.name}")
    c.line(1 * inch, height - 1.1 * inch, width - 1 * inch, height - 1.1 * inch)
    
    # Details section
    c.setFont("Helvetica", 12)
    text_y = height - 1.5 * inch
    line_spacing = 0.25 * inch
    
    details = [
        f"Land ID: {str(land.id)}",
        f"Family ID: {str(land.family_id)}",
        f"Registration Status: {land.status}",
        f"Centroid Latitude: {land.centroid_lat}",
        f"Centroid Longitude: {land.centroid_lng}",
    ]
    
    for detail in details:
        c.drawString(1 * inch, text_y, detail)
        text_y -= line_spacing
        
    # Metrics section
    text_y -= 0.25 * inch
    c.setFont("Helvetica-Bold", 14)
    c.drawString(1 * inch, text_y, "Agricultural Area Metrics")
    c.setFont("Helvetica", 12)
    text_y -= 0.35 * inch
    
    metrics_list = [
        f"Square Meters: {metrics['sqm']} sq.m",
        f"Square Feet: {metrics['sqft']} sq.ft",
        f"Acres: {metrics['acres']} Acres",
        f"Cents: {metrics['cents']} Cents",
        f"Gunthas: {metrics['gunthas']} Gunthas"
    ]
    
    for metric in metrics_list:
        c.drawString(1 * inch, text_y, metric)
        text_y -= line_spacing
        
    # System timestamp footer
    c.setFont("Helvetica-Oblique", 10)
    c.drawString(1 * inch, 0.75 * inch, f"Generated automatically by Family Land System on {land.updated_at.strftime('%Y-%m-%d %H:%M:%S')}")

    c.save()
    
    return pdf_path
