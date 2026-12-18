PixelVeil 3.0.0 · GNU AGPL-3.0 · Source and build instructions
https://github.com/penghuo258/PixelVeil

Third-party files are redistributed as supplied and retain their own terms.

- ONNX Runtime Web 1.17.3, Microsoft, MIT. See vendor/ORT-LICENSE.txt.
  https://github.com/microsoft/onnxruntime/tree/v1.17.3
- NudeNet 3.4.2, Bedapudi Praneeth, 320n.onnx from the Python wheel.
  https://pypi.org/project/nudenet/3.4.2/
  The package metadata indicates MIT while its included LICENSE is AGPL-3.0.
  The browser adapts the in-memory IR header for ORT 1.17.3.
- 01miku, nsfw-anime-nano-x640.onnx (renamed anime.onnx).
  https://huggingface.co/01miku/anime-nsfw-segm-yolo26
  The model card indicates MIT while the embedded Ultralytics metadata states AGPL-3.0.
  https://github.com/ultralytics/ultralytics

The AGPL text is included in LICENSE. Check the respective upstream terms before redistributing.
