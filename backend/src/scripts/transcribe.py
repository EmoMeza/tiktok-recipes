import sys
from faster_whisper import WhisperModel

audio_path = sys.argv[1]

model = WhisperModel("small", device="cpu", compute_type="int8")
segments, _ = model.transcribe(audio_path, language="es")

transcript = " ".join(segment.text.strip() for segment in segments)
print(transcript)
