# sounds

The interface's sounds, in the form the browser gets them. `lib/sound/` is what plays them, and
it is the only place that names these files: components say what happened (`onboarding.start`)
and the tables there decide which file that is.

| File | Sound | Length |
|---|---|---|
| `select.wav` | an option is picked | 70 ms |
| `snap.wav` | a box is ticked, where more than one can be | 70 ms |
| `tick.wav` | a pick comes undone | 35 ms |
| `press.wav` | the visitor goes back a question | 120 ms |
| `start.wav` | the visitor starts | 1.0 s |
| `next.wav` | a question is answered and the next one comes | 130 ms |
| `card-yes.wav` | a word card is answered "I know it" | 55 ms |
| `card-no.wav` | a word card is answered "I don't" | 220 ms |
| `measure-done.wav` | the last word card is answered | 0.8 s |

The two card sounds say which side was answered and nothing about whether it was right: the
measurement never tells, and neither of them is a reward or a buzzer.

`select`, `snap`, `tick` and `press` are not recordings: they are four recipes of the beUI
sound kit (MIT, Copyright (c) 2026 Saurabh Chauhan, `starc007/ui-components`), rendered to a
file through the kit's own engine and then given the edit below.

## One edit for all of them

Every file is the same edit, so they read as one set: downmixed to one channel, 44.1 kHz,
16-bit, and gained so each peaks at −6 dBFS. A pair where one is louder than the other reads as
two different controls rather than one being pressed and released.

Silence is cut from the front, so the sound starts on the press and not a tenth of a second
after it, and from the tail, with a short fade so the cut is not heard.

They are uncompressed. At 20 milliseconds a codec's own padding is a bigger file than the
sound, and the frame it adds is audible as a second click; at one second it would save some
tens of kilobytes on a file that is fetched off the critical path, and cost the delay a decoder
adds before the first sample.

```
# start and length are where the sound really begins and ends in the original
ffmpeg -ss <start> -t <length> -i original \
  -af "pan=mono|c0=0.5*c0+0.5*c1,afade=t=out:st=<length - 0.06>:d=0.06,volume=<gain>dB" \
  -ar 44100 -c:a pcm_s16le -map_metadata -1 name.wav
```

`<gain>` is −6 minus the peak that `-af volumedetect` reports for the trimmed mono file.

## Adding one

The file here, made as above, plus a line in `SOUNDS` and one in `EVENTS` in
`lib/sound/index.ts`. What deserves a sound is a decision about the surface, not about this
folder.
