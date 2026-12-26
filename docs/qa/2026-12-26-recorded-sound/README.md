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
