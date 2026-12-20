# Thin grid

**Looks like:** very faint squares behind everything, as on squared paper.

**Layers:** thin lines in one group, with low opacity.

**Values**
- Squares of 6 to 7% of the width, lines of 1 px for each 1000 px of width.
- Colour a little darker than the background, opacity 30 to 60. Seen only when you look for it.
- Half a square free at the edges, so no line lies on the border.

**Commands**
```json
[
  {"do": "shape.line", "as": "v1", "points": [{"x": 36, "y": 0}, {"x": 36, "y": 1350}], "color": "#D9DBE6", "width": 1, "name": "Line"},
  {"do": "shape.line", "as": "h1", "points": [{"x": 0, "y": 36}, {"x": 1080, "y": 36}], "color": "#D9DBE6", "width": 1, "name": "Line"},
  {"do": "layer.group", "as": "grid", "layers": ["v1", "h1"], "name": "Grid"},
  {"do": "layer.blend", "layer": "grid", "opacity": 55}
]
```

Add the other lines the same way, one square further each time.

**Mistakes**
- The grid takes the eye from the title: lower the opacity.
