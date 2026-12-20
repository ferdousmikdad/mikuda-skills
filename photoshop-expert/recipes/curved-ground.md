# Curved ground

**Looks like:** the lower part is one colour with a soft hill for an edge. People and things sit on it.

**Layers:** one huge ellipse that runs off the document.

**Values**
- Top of the hill at 60 to 68% of the height.
- For width W and a hill that falls by S at the sides: radius = (W² / 4 + S²) / (2 × S). S is 5 to 7% of W.
- x = W / 2 − radius, y = top, w = h = 2 × radius.
- Where a thing stands at distance d from the middle: y = top + radius − √(radius² − d²).
- Colours go from bottom to top. Only the top of the circle shows, so keep the light colour for the last stop.

**Commands**
```json
[
  {"do": "shape.ellipse", "as": "ground", "x": -1368, "y": 877, "w": 3816, "h": 3816, "gradient": {"colors": ["#2C2070", "#2C2070", "#2C2070", "#2C2070", "#2C2070", "#2C2070", "#2C2070", "#4837A3"], "angle": 90}, "name": "Ground"}
]
```

**Mistakes**
- It looks like a ball: S is too big.
- Things hang in the air at the sides: the fall of the hill was forgotten.
