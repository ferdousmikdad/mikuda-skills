# A strip across a big title

**Looks like:** a huge word with a thin box through its middle, holding a small line of text. The word can still be read.

**Layers:** the word, the strip in the background's colour, the small text in the word's colour.

**Values**
- Strip: 30 to 35% of the word's height, 50 to 55% of its width, centred on the word.
- Small text: 60 to 70% of the strip's height, with 4% free at each side.
- Works best with a very heavy font and 5 to 8 letters.

**Commands**
```json
[
  {"do": "text.add", "as": "word", "text": "HIRING", "font": "Arial-Black", "fit_w": 650, "fill": "#463A96", "align": "center", "x": 540, "y": 290, "name": "Title 2"},
  {"do": "shape.box", "as": "strip", "x": 372, "y": 329, "w": 336, "h": 40, "fill": "#FFFFFF", "name": "Strip"},
  {"do": "text.add", "as": "small", "text": "JOIN OUR TEAM", "font": "Arial-Black", "fit_w": 306, "fill": "#463A96", "center_in": "strip", "name": "Strip text"}
]
```

**Mistakes**
- The word cannot be read: the strip is too tall or too wide.
- The strip shows as a box beside the letters: its colour is not the background's.
