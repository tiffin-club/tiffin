# Music on a recorded piano

Left of each picture: the demo before, a loop of four chords on oscillators. Right: *Clair de lune* from its score, on
fifteen recorded notes of a concert grand. `before-after-390x844.jpg`, `before-after-1440x900.jpg`.

Measured on what each plays, rendered whole with OfflineAudioContext and read with ffmpeg's `ebur128`:

| | Before | After |
|---|---|---|
| What sounds | one oscillator a note | a recording of the note, or of one at most three semitones away |
| Loudness range (EBU R128) | 0.9 LU | 15.1 LU |
| Notes before it repeats | 28, in 10 seconds | 1,468, in 4 min 52 s |
| Velocities used | 3 | 16 to 106 |
| Peak | 0.53 | 0.95 |

A picture and a meter say nothing of how it sounds: that is for a listener.

# Recorded thunder

`thunder-before-after.jpg`: strikes at 0.3, 1.1 and 4 miles, 0 to 5 kHz over 52 seconds. Above, filtered noise that ends in
two to four seconds; below, the recordings, over rain.

Without the rain, over the 14 seconds after each strike:

| Distance | Level, before | Level, after | Above 300 Hz, before | Above 300 Hz, after | Peak, before | Peak, after |
|---|---|---|---|---|---|---|
| 0.3 mi | -25.7 dB | -20.9 dB | -30.6 dB | -26.1 dB | 1.16 (clips) | 0.88 |
| 1.1 mi | -27.9 dB | -24.8 dB | -35.3 dB | -28.9 dB | 0.81 | 0.47 |
| 4 mi | -33.2 dB | -28.7 dB | -51.9 dB | -43.1 dB | 0.36 | 0.16 |
