# Fuenzer Bot launch film

"So we sent a sloth." 50 seconds, no voice, music and effects only.

| File | Format |
|---|---|
| `fuenzer-bot-launch-16x9.mp4` | 1920x1080, H.264 + AAC |
| `fuenzer-bot-launch-9x16.mp4` | 1080x1920, H.264 + AAC, recomposed shot by shot |

## Edit

- `index.html`: the on-screen lines, as `data-composition-variables`.
- `film.js`: everything drawn. One canvas, every frame a function of time. `L(wide, tall)` holds the 16:9 and 9:16 value of each shot; `b(n)` is bar n of the music (1.92 s).
- `logos.js`: platform marks. `assets/`: logo, fonts, music.
- `tools/cut-music.py`: how the track was cut to the film.

## Render

Needs Chrome, FFmpeg and the [huashu-motion](https://github.com/alchaincyf/huashu-motion) CLI, plus Noto Color Emoji installed for the emoji.

```sh
tools/render.sh wide fuenzer-bot-launch-16x9.mp4
tools/render.sh tall fuenzer-bot-launch-9x16.mp4
```

Licences of the music, fonts and marks: [LICENSES.md](LICENSES.md).
