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
| `swipe.wav` | a word card is thrown, to either side | 200 ms |
| `seek.wav` | the dial's needle goes for a level: 130 ms of air as it travels, then a wooden knock as it lands | 320 ms |
| `found.wav` | their level: a short level-up phrase, a recording, made with the edit below | 1.06 s |

`seek.wav` and `found.wav` are played by `lib/sound/dial.ts`. `seek.wav` is not played as
it is: the knock is higher the further up the level the needle lands on, each one quieter
than the last, and the same knock without its air climbs a tone a level into `found.wav`,
which is played 5 dB under its file. `seek` is a recipe written with the voices of the beUI
sound kit (credited below) and rendered through its engine at 44.1 kHz: its Timer woodblock
(a 3.6 kHz click and a wood strike at 780 Hz, both 130 ms in) behind the kind of low-passed
air its Whisper is made of (700 to 1500 Hz, 110 ms to swell), in a little of the kit's room
(0.14), because the woodblock dry and alone is a metronome (Joaquin, 17/dic).

`swipe.wav` is made and played differently. It is the one sound heard thirty times in a row,
so it is never played the same way twice: `lib/sound/throw.ts` plays it faster, brighter and
louder the harder the card was thrown, slightly to the side it went, and quieter in a run
(Joaquin, 4/dic). The file is the middle of that range.

The original is a film whoosh: 83% of it under 400 Hz, 160 ms of build before its loudest
point, 415 ms long. Here it starts 85 ms in and is let go by 200 ms, the rumble under 200 Hz is
out (a phone's speaker cannot play it), a little presence is added at 1.5 kHz so it sits with
the other sounds, and it peaks at −14 dBFS to leave room for the brightest playing.

```
ffmpeg -i original \
  -af "atrim=start=0.200:end=0.400,asetpts=PTS-STARTPTS,pan=mono|c0=0.5*c0+0.5*c1,\
highpass=f=200,highpass=f=200,equalizer=f=1500:t=q:w=0.8:g=3,\
afade=t=in:st=0:d=0.035:curve=qsin,afade=t=out:st=0.095:d=0.105:curve=hsin,volume=<gain>dB" \
  -ac 1 -ar 44100 -c:a pcm_s16le -map_metadata -1 swipe.wav
```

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
