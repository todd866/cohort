"""SVG rendering for the Riemann laboratory, independent of Tk."""

from fractions import Fraction

from ebbifold.labs.riemann import evaluate_function

def chart_svg(result, selected):
    rectangles = []
    # The desktop lab maps [0, 1] into 700 pixels. SVG y grows down, so
    # positive heights rise from the baseline at 330.
    for item in result.rectangles:
        x = 50 + float(item.left) * 700
        height = float(item.height) * 300
        color = "#e69538" if item.index == selected else "#9bc4ea"
        rectangles.append(f'<rect x="{x}" y="{330-height}" width="{float(item.width)*700}" height="{height}" fill="{color}" stroke="#334155"/>')
    points = []
    for i in range(101):
        x = Fraction(i, 100)
        y = evaluate_function(result.function_id, x)
        points.append(f"{50+float(x)*700},{330-float(y)*300}")
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 370">'
            '<rect width="800" height="370" fill="white"/><path d="M50 30V330H750" fill="none" stroke="#334155"/>'
            + ''.join(rectangles) + f'<polyline points="{" ".join(points)}" fill="none" stroke="#173f79" stroke-width="3"/></svg>')

