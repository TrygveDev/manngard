# Base's voice (and the boy's), from words to the game's sound file
1. `lines.json` holds the words, `|` is where the caption changes. The same words stand in `RADIO` in `src/main.js`. Nobody real: Base is a designed voice, `ref/voice-a.wav`, described in `ref/voice-a.json`.
2. Record: Fish Audio S2-Pro in `fish/` (`fish/repo` the code, `fish/s2-pro` the weights, `fish/venv`), 12-14 GB on the graphics card. Copy a job from `jobs-used/` to `jobs/` (its name must start with `fish-`), run `BATCH=8 SEQ=1200 fish/venv/Scripts/python.exe serve_fish.py`, stop it with `touch jobs/fish.stop` and remove that file before the next time.
3. Choose: `python pick.py takes/new`, listen, write the file into `picks.json`. Directions are free words in `[brackets]`. "Tears", "urgent" and `!` make her shrill; "low, hoarse, trembling, fast" does not.
4. Finish: `python finish.py out` cuts long silences, speeds slow takes up by 12 % at most and puts her on the radio (`radio.py`, `ease=1`, so loud stays loud). `out/caps.json` gets the caption times. `picks.json` can take one phrase from another take, as in `base_intro`: the name was "AY-ver" there.
5. `base_4` is not her. Calm, kind, no breath between the phrases, a lower voice under hers, hiss that swells, nobody lets go of the button.
6. Check: `python check.py out` (words and caption times, large-v3). "end off" is wrong for radio clips, ignore it. The name comes out as "eaver" there, which counts as a difference and is right.
7. Pack: `node audio.mjs <raw sounds> out pack`, `python samepack.py ../../public/assets/audio pack` (nothing but voices may differ), then copy `sfx.flac` and `sfx.json`. Listen: `python listen.py pack listen`.
8. Python needs faster-whisper, torch, torchaudio, transformers, librosa, soundfile, scipy, pyloudnorm, and ffmpeg with rubberband. The measuring models are kept in `hf/`, or where `VOICE_HF` points.
9. The boy's lines are finished takes from earlier rounds, only levelled. `finish.py out kid_cold` makes one again.
10. The front page must keep saying "Built with Fish Audio". The licence asks for it.
