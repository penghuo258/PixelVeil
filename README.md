# PixelVeil

**Offline image redaction for Android and the browser.** Review suggested regions before applying a mask, or use one-click masking. No image uploads, accounts or API keys.

[Open PixelVeil](https://penghuo258.github.io/PixelVeil/) · [简体中文](#简体中文) · [日本語](#日本語) · [License](LICENSE)

## 3.0 · Independent distribution

[Android APK](https://github.com/penghuo258/PixelVeil/releases/download/v3.0.0/PixelVeil-3.0.0.apk) · [HTML](https://github.com/penghuo258/PixelVeil/releases/download/v3.0.0/PixelVeil-3.0.0.html)

Both release files work offline. The optional Monetag placement belongs to the APK download page only. Set monetagSmartLink in index.html to the approved public HTTPS destination from the publisher dashboard. Leave empty to hide. Never include account credentials. Ads do not unlock downloads or features. The older commercial debug flavor is for testing only.

## Quick start

1. Open the site and choose **Offline HTML**. The first download loads the editor and both models. Save the file, disconnect, then open it in a recent Chromium browser with WebAssembly SIMD support.
2. Try the built-in landscape or open an image. **Auto mask** applies directly. **Preview** lets you toggle boxes and drag to add missed areas.
3. Zoom in, review edges and export a flattened PNG. Use solid black for information that must be hidden. Pixelation and automatic detection can leave details visible.

### V2.9 Android testing

The offline build has no network permission. The commercial debug build uses Google's sample AdMob app and ad units only. It uses system pickers without broad storage access. Do not distribute the debug build as a production app.
Use Photos or the folder button to select 4–30 images and opt into a rewarded ad. Completion grants the current batch and two interstitial-free hours. Regular saves show a separate native ad screen or, every fifth save when eligible, an interstitial (10-minute interval, 5 per UTC day). Share operations bypass ads.

### What's new in 2.8

Select 2–30 images with Photos or the folder button. Review the numbered results and exclude unwanted images before saving a ZIP. Failed or unmasked images are skipped. PNG payload limit per batch is 16 MiB on Android or 96 MiB in browsers. Check every result for missed regions.
Build with assembleOfflineDebug or assembleCommercialDebug. The commercial variant has a separate application ID.

### What's new in 2.7

- Android opens Photos directly. The folder button opens local files. Both work if you decline the optional photo and shared storage permissions at first launch.
- Portrait mode puts four actions in one row to leave more space for the image.

### What's new in 2.6

- **High recall** keeps more uncertain regions. Switch it off for stricter cross-checking in Deep and Dual modes. A stricter scan can miss targets.
- Switch between English, Chinese and Japanese without reloading the image.
- Brush, rectangle, eraser, pan, undo, redo and six local effects. Mosaic cells start at the larger of 4 px or one percent of the long edge, rounded up.

Deep mode runs up to 30 initial passes. Strict verification can add up to 12 passes. Large images are rejected rather than silently resized. The long edge is limited to 8192 pixels, and total pixels to 24 million in a browser or 12.5 million in the app.

## 简体中文

打开[项目主页](https://penghuo258.github.io/PixelVeil/)，选择中文，下载单文件 HTML 后可断网使用。默认高灵敏度优先防漏。关闭后，防漏扫和双模型模式会进一步筛选候选。自动打码直接应用，识别预览允许点框取消、拖动补选。导出前请检查轮廓和接触位置。需要彻底遮挡时请用黑色遮罩。

## 日本語

[サイト](https://penghuo258.github.io/PixelVeil/)で日本語を選び、オフライン版を保存すると、通信なしで使えます。高感度は見落としを減らす設定です。オフにすると、精密・併用モードで候補をより厳しく判定します。自動処理のほか、プレビューで枠をタップして選択を変更したり、ドラッグで範囲を追加したりできます。保存前に輪郭や接触部分をご確認ください。確実に隠す必要がある場合は黒塗りを使ってください。

## Build from source

Run `node bundle.js` with Node.js 20 or newer. Open `dist/index.html` for the standalone editor. No package install is needed. For the web launcher serve the project root over HTTP. Pages assembles the same editor in the browser from same-origin files. It never needs an image to prepare the download.

For Android, run `gradle -p android assembleOfflineDebug` after bundling, with Gradle 8.9, JDK 17 and Android SDK 35. The Android wrapper uses the system document picker and requests no network permission. Sharing is an explicit user action. A debug build uses your own signing key and cannot replace another signed build.

## Contributing

Bug reports are welcome in [Issues](https://github.com/penghuo258/PixelVeil/issues). Include the version, browser or WebView, image dimensions, mode and steps. Use the sample landscape or synthetic shapes. Do not post private images.

PixelVeil source is licensed under AGPL-3.0. See [third-party notices](NOTICE.md) for model sources and license differences.
