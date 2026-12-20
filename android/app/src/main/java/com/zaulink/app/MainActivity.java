package com.zaulink.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.OutputStream;

/**
 * ZauLink para Android: muestra https://www.zaulink.com dentro de la app.
 * Los enlaces externos (WhatsApp, correo, etc.) se entregan al sistema con una
 * orden normal de Android, por eso aparece «Abrir con» cuando hay WhatsApp clonado.
 */
public class MainActivity extends Activity {

    private static final String INICIO = "https://www.zaulink.com/";
    private static final int ELEGIR_ARCHIVO = 41;

    private WebView web;
    private ValueCallback<Uri[]> archivoCallback;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        web = new WebView(this);
        web.setLayoutParams(new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.setBackgroundColor(0xFFFFFFFF);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportMultipleWindows(false);   // los enlaces target=_blank pasan por shouldOverrideUrlLoading
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setUserAgentString(s.getUserAgentString() + " ZauLinkApp/1.0");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);

        // Permite a la página pedir «Imprimir o guardar PDF» (informe del estudiante)
        web.addJavascriptInterface(new Puente(), "ZauLinkApp");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (esPropio(uri)) return false;
                abrirFuera(uri);
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError error) {
                if (req.isForMainFrame()) mostrarSinConexion();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (archivoCallback != null) archivoCallback.onReceiveValue(null);
                archivoCallback = callback;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        "application/vnd.ms-excel",
                        "application/vnd.oasis.opendocument.spreadsheet",
                        "text/csv", "text/comma-separated-values", "application/octet-stream"});
                try {
                    startActivityForResult(Intent.createChooser(i, "Elegir archivo"), ELEGIR_ARCHIVO);
                } catch (ActivityNotFoundException e) {
                    archivoCallback = null;
                    Toast.makeText(MainActivity.this, "No hay una app para elegir archivos", Toast.LENGTH_LONG).show();
                    return false;
                }
                return true;
            }
        });

        // Descargas (por ejemplo, la plantilla de Excel): las abre el navegador del celular.
        web.setDownloadListener((url, agente, disposicion, tipo, largo) -> abrirFuera(Uri.parse(url)));

        if (estado != null) web.restoreState(estado);
        else web.loadUrl(INICIO);
    }

    private class Puente {
        /** Guarda en «Descargas» un archivo creado por la página (por ejemplo, la plantilla de notas). */
        @JavascriptInterface
        public void guardarArchivo(String nombre, String base64, String mime) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < 29) {
                    Toast.makeText(MainActivity.this, "Tu Android no permite guardar desde la app. Descarga la plantilla desde la computadora.", Toast.LENGTH_LONG).show();
                    return;
                }
                try {
                    byte[] datos = Base64.decode(base64, Base64.DEFAULT);
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, nombre);
                    v.put(MediaStore.Downloads.MIME_TYPE, mime);
                    v.put(MediaStore.Downloads.IS_PENDING, 1);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) throw new Exception("sin destino");
                    try (OutputStream o = getContentResolver().openOutputStream(uri)) { o.write(datos); }
                    v.clear();
                    v.put(MediaStore.Downloads.IS_PENDING, 0);
                    getContentResolver().update(uri, v, null, null);
                    Toast.makeText(MainActivity.this, "Guardado en Descargas: " + nombre, Toast.LENGTH_LONG).show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "No se pudo guardar el archivo", Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void imprimir() {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                if (pm == null) return;
                pm.print("Informe ZauLink", web.createPrintDocumentAdapter("Informe ZauLink"),
                        new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            });
        }
    }

    private boolean esPropio(Uri uri) {
        String host = uri.getHost();
        if (host == null) return false;
        String esquema = uri.getScheme();
        if (!"https".equals(esquema) && !"http".equals(esquema)) return false;
        if (uri.getPath() != null && uri.getPath().endsWith(".xlsx")) return false; // plantilla: descargar fuera
        return host.equals("zaulink.com") || host.endsWith(".zaulink.com") || host.endsWith(".vercel.app");
    }

    /** Entrega el enlace a Android con una orden normal (sin elegir app): así el sistema muestra «Abrir con». */
    private void abrirFuera(Uri uri) {
        try {
            Intent i;
            if ("intent".equals(uri.getScheme())) {
                i = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                i.setComponent(null);
                i.setSelector(null);
            } else {
                i = new Intent(Intent.ACTION_VIEW, uri);
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "No hay una app para abrir este enlace", Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            Toast.makeText(this, "No se pudo abrir el enlace", Toast.LENGTH_LONG).show();
        }
    }

    private void mostrarSinConexion() {
        String html = "<html><head><meta name='viewport' content='width=device-width,initial-scale=1'></head>"
                + "<body style='font-family:sans-serif;background:#b8f5d0;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center'>"
                + "<div><h2>Sin conexión</h2><p>Revisa tu internet e inténtalo de nuevo.</p>"
                + "<a href='" + INICIO + "' style='display:inline-block;padding:14px 24px;background:#0b0b0b;color:#fff;border-radius:10px;text-decoration:none'>Reintentar</a></div></body></html>";
        web.loadDataWithBaseURL(INICIO, html, "text/html", "UTF-8", INICIO);
    }

    @Override
    protected void onActivityResult(int codigo, int resultado, Intent datos) {
        if (codigo == ELEGIR_ARCHIVO && archivoCallback != null) {
            Uri[] r = WebChromeClient.FileChooserParams.parseResult(resultado, datos);
            archivoCallback.onReceiveValue(r);
            archivoCallback = null;
            return;
        }
        super.onActivityResult(codigo, resultado, datos);
    }

    @Override
    protected void onSaveInstanceState(Bundle estado) {
        super.onSaveInstanceState(estado);
        web.saveState(estado);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }
}
