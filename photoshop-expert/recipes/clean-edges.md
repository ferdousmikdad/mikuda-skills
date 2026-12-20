# Clean edges

**Looks like:** a cut-out person or thing that sits in the design with no white or dark line round it, as if shot there.

**Layers:** the photo with its mask, its edge pulled in and tinted by photo.edges, then photo.match for its light.

**Values**
- After every photo.cutout, use photo.edges: shrink 1 and soft 1 for a sharp photo; shrink 2 and soft 1.5 for a soft or small one.
- Hair on a dark design: shrink 1, blend 50 to 60, so the old light ground in the hair turns dark.
- Then photo.match. Then any style.set, but style.set takes the edge tint away: so give styles first, photo.edges last.
- A cutout from the web: only where right-click gives "Copy Image", and from the large picture, not a small one.

**Commands**
```json
[
  {"do": "shape.box", "as": "ground", "x": 0, "y": 0, "w": 1080, "h": 1350, "fill": "#101018", "name": "Dark ground"},
  {"do": "photo.place", "as": "person", "file": "person.jpg", "x": 240, "y": 300, "w": 600, "h": 1050, "name": "Person"},
  {"do": "photo.cutout", "layer": "person"},
  {"do": "photo.match", "layer": "person"},
  {"do": "photo.edges", "layer": "person", "shrink": 1, "soft": 1, "blend": 50}
]
```

**Mistakes**
- A light line round the hair still: blend more, or shrink 2.
- Fingers or hair ends gone: shrink is too big. Use 1.
