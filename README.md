# From MIDI to Piano Accompaniment

Open `index.html` in a modern browser or serve the folder with `python3 -m http.server 8000`.
The site uses Web Audio for MIDI playback. The note data and the 15-second example
load locally, including when opened from the file system.

## Comparing arrangements

Choose one of nine samples. Play the melody and chord guide on the left.
On the right, switch between generated piano and the combined arrangement.
Only one player sounds at a time. The MIDI download follows the output selection.

## Tokenization

The example uses the supplied POP909 #596 excerpt (bars 40–45, zero-based).
The supplied JSON retains all 345 tokens and their IDs. The two streams share a
48-position-per-quarter grid and join in condition-first order at the end.
The MIDI file contains 14.4 seconds of music and 0.6 seconds of trailing silence.

## Repository and GitHub Pages

Repository:

```text
https://github.com/geerai/Demo-Page
```

Once GitHub Pages is configured to deploy from `main` and `/ (root)`, the site
is available at:

```text
https://geerai.github.io/Demo-Page/
```
