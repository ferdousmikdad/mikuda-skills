# Contact block

**Looks like:** a few short lines in a lower corner: place, what to do, and a big phone number.

**Layers:** small text, a thin line that fades out, small text, big text.

**Values**
- All lines start at the side margin.
- The phone number is 1.4 to 1.6 times the small text, and bold.
- The thin line: 0.3% of the width tall, 28 to 32% wide, fading to nothing.
- A second block in the other corner ends at the other margin. One word in a strong second colour, such as yellow.

**Commands**
```json
[
  {"do": "text.add", "as": "place", "text": "Location:\nYOUR CITY", "font": "Arial-BoldMT", "size": 27, "fill": "#FFFFFF", "x": 58, "y": 1070, "name": "Place"},
  {"do": "shape.box", "as": "fade", "x": 58, "y": 1150, "w": 320, "h": 3, "gradient": {"colors": ["#FFFFFF", "#FFFFFF"], "opacity": [100, 0], "angle": 0}, "name": "Fading line"},
  {"do": "text.add", "as": "do", "text": "Send Your CV", "font": "Arial-BoldMT", "size": 27, "fill": "#FFFFFF", "x": 58, "y": 1174, "name": "What to do"},
  {"do": "text.add", "as": "phone", "text": "YOUR NUMBER", "font": "Arial-BoldMT", "size": 40, "fill": "#FFFFFF", "x": 58, "y": 1212, "name": "Phone"},
  {"do": "layer.group", "as": "contact", "layers": ["place", "fade", "do", "phone"], "name": "Contact"}
]
```

**Mistakes**
- A made-up number that looks real. Write "YOUR NUMBER" until the person gives theirs.
- Text over a busy part of the photo.
