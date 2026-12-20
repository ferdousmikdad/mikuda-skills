# Cutout and shadow

**Looks like:** a person or thing with no background, standing or sitting in the design as if it was there.

**Layers:** wide soft shadow, small dark contact shadow, the photo with its mask, a colour change clipped to it.

**Values**
- Contact shadow: 60 to 80% as wide as the thing, 4 to 8% as tall as it is wide, opacity 50 to 70, blur about 5% of the width.
- Wide shadow: as wide as the thing, opacity 20 to 35, blur about 12%.
- Shadow colour: the ground's colour made very dark, never pure black.
- **Cut first, then move with h, x, align and bottom.** After the cut, the size is that of the visible part, so the feet land exactly where you say. The width is not known before, so place it by its middle.

**Commands**
```json
[
  {"do": "shape.ellipse", "as": "wide", "x": 360, "y": 880, "w": 340, "h": 46, "fill": "#160C45", "name": "Wide shadow"},
  {"do": "layer.blur", "layer": "wide", "radius": 30},
  {"do": "layer.blend", "layer": "wide", "opacity": 35, "mode": "multiply"},
  {"do": "shape.ellipse", "as": "contact", "x": 410, "y": 890, "w": 240, "h": 18, "fill": "#160C45", "name": "Contact shadow"},
  {"do": "layer.blur", "layer": "contact", "radius": 10},
  {"do": "layer.blend", "layer": "contact", "opacity": 65, "mode": "multiply"},
  {"do": "photo.place", "as": "person", "file": "person.jpg", "x": 340, "y": 560, "w": 400, "h": 740, "name": "Person"},
  {"do": "photo.cutout", "layer": "person"},
  {"do": "layer.move", "layer": "person", "h": 732, "x": 540, "align": "center", "bottom": 1300},
  {"do": "layer.adjust", "layer": "person", "hue": {"saturation": -6}, "name": "Match colour"}
]
```

**Small things** (a pen, a cup, headphones): place them about 1000 pixels tall, cut them out, and only then use layer.move with w to make them small. Photoshop finds the edge badly on a small photo.

**Mistakes**
- It floats: the contact shadow is missing, too light or too low.
- It looks pasted on: light from the wrong side, or brighter whites than the rest. Change it with levels, or take another photo.
- A bright line round the hair: the old background. Use photo.edges (see clean-edges), or a photo with a background near the new colour.
