# Soft glow

**Looks like:** light in the design: a soft colour cloud behind a person, a glowing line or logo, a rim of light. Gives a dark design depth.

**Layers:** for a cloud, an ellipse, blurred, in screen mode. For a glowing line, the sharp line on top and a wide blurred copy under it.

**Values**
- Cloud: 40 to 70% as wide as the design, blur 15 to 25% of its own width, opacity 40 to 80, screen mode.
- Glowing line or logo: the sharp one thin and bright; the copy blurred 4 to 10 times the line's width, opacity 60 to 90, screen mode.
- Behind a person: put it just above the background, and its colour on the side of the light.
- One colour of light per design, or two that sit well together.

**Commands**
```json
[
  {"do": "shape.ellipse", "as": "cloud", "x": 240, "y": 300, "w": 600, "h": 600, "fill": "#3C7BFF", "name": "Glow"},
  {"do": "layer.blur", "layer": "cloud", "radius": 120},
  {"do": "layer.blend", "layer": "cloud", "opacity": 65, "mode": "screen"},
  {"do": "shape.line", "as": "line", "points": [{"x": 140, "y": 900}, {"x": 400, "y": 640}, {"x": 700, "y": 760}, {"x": 940, "y": 480}], "curved": true, "color": "#9FD0FF", "width": 6, "name": "Light line"},
  {"do": "layer.copy", "as": "halo", "layer": "line", "name": "Light line glow"},
  {"do": "layer.order", "layer": "halo", "below": "line"},
  {"do": "layer.blur", "layer": "halo", "radius": 30},
  {"do": "layer.blend", "layer": "halo", "opacity": 85, "mode": "screen"}
]
```

**Mistakes**
- A flat coloured ball: the blur is too small. Blur more than feels right.
- Grey haze: screen mode on a light design does little. Glow belongs on dark grounds.
- Too many lights: keep one strong one.
