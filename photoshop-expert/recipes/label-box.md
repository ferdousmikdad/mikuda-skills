# Label box

**Looks like:** a filled box with short bold text, mostly under a title or before a list.

**Layers:** box, text.

**Values**
- Text 60 to 65% of the box's height, free space at each side about half the box's height.
- Corners: 0 for a strong look, 10 to 15% of the height for a soft one, half the height for a pill.
- Use the one strong colour of the design, with white or very dark text.
- For lists, the same height for every label, and gaps of a third of it.

**Commands**
```json
[
  {"do": "shape.box", "as": "label", "x": 280, "y": 425, "w": 520, "h": 72, "fill": "#463A96", "name": "Label"},
  {"do": "text.add", "as": "role", "text": "GRAPHIC DESIGNER", "font": "Arial-BoldMT", "fit_w": 470, "fill": "#FFFFFF", "center_in": "label", "name": "Label text"}
]
```

**Mistakes**
- Text too near the edge: make the box wider, not the text smaller.
- Too many colours of labels. One, or two at most.
