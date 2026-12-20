# Dashed arrow to a note

**Looks like:** a thin, curved, dashed line with a small head, from the person to a short note.

**Layers:** arrow, note text, all in one group.

**Values**
- Line 0.2% of the width, dashes 3 times the line, gaps 2 times.
- 3 points: start near the person, a bend, the end 10 to 15 px before the note.
- The last bit goes straight at the note, as the head looks along it.
- Note text 2.2 to 2.5% of the width, not bold.

**Commands**
```json
[
  {"do": "text.add", "as": "note", "text": "Good Design Sense", "font": "ArialMT", "size": 25, "fill": "#463A96", "x": 668, "y": 592, "name": "Note"},
  {"do": "shape.line", "as": "arrow", "points": [{"x": 580, "y": 685}, {"x": 598, "y": 640}, {"x": 648, "y": 606}], "curved": true, "color": "#463A96", "width": 2, "dash": [6, 4], "arrow": true, "name": "Arrow"},
  {"do": "layer.group", "as": "notes", "layers": ["note", "arrow"], "name": "Notes"}
]
```

**Mistakes**
- Arrows cross the face or each other.
- All arrows with the same bend: change them a little, so they look drawn by hand.
