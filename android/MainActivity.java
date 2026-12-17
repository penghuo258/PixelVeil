package local.pixel.editor;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;

public final class MainActivity extends Activity {
    private static final int OPEN = 10, SAVE = 11;
    private WebView editor;
    private ValueCallback<Uri[]> picker;
    private String pending;
    private volatile String lang = java.util.Locale.getDefault().getLanguage();
    private String localized(String zh, String en, String ja) {
        return "zh".equals(lang) ? zh : "ja".equals(lang) ? ja : en;
    }
    private boolean writing;
    private boolean shareAfterSave;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        editor = new WebView(this);
        setContentView(editor);
        WebSettings settings = editor.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false); // Android assets remain available.
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        editor.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return true;
            }
        });
        editor.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                      FileChooserParams params) {
                if (picker != null) return false;
                picker = callback;
                Intent intent = document(Intent.ACTION_OPEN_DOCUMENT, "image/*");
                try {
                    startActivityForResult(intent, OPEN);
                } catch (RuntimeException e) {
                    picker = null;
                    callback.onReceiveValue(null);
                    message(localized("无法打开系统文件选择器", "Cannot open file picker", "ファイルを選択できません"));
                }
                return true;
            }
        });
        editor.addJavascriptInterface(new ExportBridge(), "Android");
        editor.loadUrl("file:///android_asset/index.html");
    }

    private Intent document(String action, String type) {
        return new Intent(action).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(type).putExtra(Intent.EXTRA_LOCAL_ONLY, true);
    }

    private void message(String text) {
        Toast.makeText(getApplicationContext(), text, Toast.LENGTH_SHORT).show();
    }

    public final class ExportBridge {
        @JavascriptInterface public void language(String code) { lang = code; }
        @JavascriptInterface public void save(final String data, final String filename, final boolean share) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (isFinishing() || isDestroyed()) return;
                    if (writing || pending != null) {
                        message(localized("正在导出，请稍候", "Export in progress", "保存中です"));
                        return;
                    }
                    String type;
                    if (data != null && data.startsWith("data:image/png;base64,")) type = "image/png";
                    else if (data != null && data.startsWith("data:image/jpeg;base64,")) type = "image/jpeg";
                    else {
                        message(localized("导出失败，请减小图片尺寸后重试", "Try exporting a smaller image", "小さい画像でお試しください"));
                        return;
                    }
                    pending = data;
                    shareAfterSave = share;
                    try {
                        startActivityForResult(document(Intent.ACTION_CREATE_DOCUMENT, type)
                                .putExtra(Intent.EXTRA_TITLE, filename), SAVE);
                    } catch (RuntimeException e) {
                        pending = null;
                        message(localized("无法打开系统保存窗口", "Cannot open save dialog", "保存画面を開けません"));
                    }
                }
            });
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent intent) {
        super.onActivityResult(code, result, intent);
        final Uri uri = result == RESULT_OK && intent != null ? intent.getData() : null;
        boolean valid = uri != null && "content".equals(uri.getScheme());
        if (code == OPEN && picker != null) {
            ValueCallback<Uri[]> callback = picker;
            picker = null;
            callback.onReceiveValue(valid ? new Uri[]{uri} : null);
        } else if (code == SAVE) {
            final String data = pending;
            pending = null;
            if (!valid) return;
            if (data == null) {
                message(localized("编辑器已重新启动，请重新导出", "Editor restarted. Export again.", "再起動しました。再度保存してください"));
                return;
            }
            writing = true;
            new Thread(new Runnable() {
                @Override public void run() {
                    boolean success = false;
                    try {
                        writeImage(uri, data);
                        success = true;
                    } catch (Exception ignored) {
                        // The document provider may revoke access or run out of space.
                    }
                    final boolean saved = success;
                    runOnUiThread(new Runnable() {
                        @Override public void run() {
                            writing = false;
                            message(saved ? localized("图片已保存", "Image saved", "保存しました") : localized("保存失败，请检查可用空间或更换目录", "Check free space or try another folder", "空き容量や保存先をご確認ください"));
                            if (saved && shareAfterSave && !isDestroyed() && !isFinishing()) {
                                Intent send = new Intent(Intent.ACTION_SEND).setType("image/png")
                                        .putExtra(Intent.EXTRA_STREAM, uri)
                                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                                try {
                                    startActivity(Intent.createChooser(send, localized("分享已保存的图片", "Share saved image", "保存した画像を共有")));
                                } catch (RuntimeException unavailable) {
                                    message(localized("请从文件管理器分享图片", "Share from your file manager", "ファイル管理アプリから共有してください"));
                                }
                            }
                        }
                    });
                }
            }, "ImageExport").start();
        }
    }

    private void writeImage(Uri uri, String data) throws IOException {
        try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) throw new IOException();
            // Keep each chunk aligned to complete Base64 quartets.
            for (int i = data.indexOf(',') + 1; i < data.length(); i += 65536) {
                out.write(Base64.decode(data.substring(i, Math.min(i + 65536, data.length())),
                        Base64.NO_WRAP));
            }
        }
    }

    @Override public void onBackPressed() {
        if (writing) {
            message(localized("正在保存图片，请稍候", "Saving image", "画像を保存中です"));
            return;
        }
        new AlertDialog.Builder(this).setMessage(localized("退出编辑器？未导出的修改将丢失。", "Exit? Unsaved changes will be lost.", "終了すると未保存の編集は失われます。"))
                .setNegativeButton(localized("继续编辑", "Keep editing", "編集を続ける"), null)
                .setPositiveButton(localized("退出", "Exit", "終了"), new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface dialog, int which) { finish(); }
                }).show();
    }

    @Override protected void onDestroy() {
        if (picker != null) picker.onReceiveValue(null);
        pending = null;
        editor.removeJavascriptInterface("Android");
        ((android.view.ViewGroup)editor.getParent()).removeView(editor);
        editor.destroy();
        super.onDestroy();
    }
}
