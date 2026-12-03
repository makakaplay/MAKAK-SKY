package com.makakaplay.sky;
import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import android.net.Uri;
import java.io.*;
public final class MainActivity extends Activity {
  private WebView web;
  private static final String HOST="appassets.androidplatform.net";
  @Override public void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    web=new WebView(this);web.setBackgroundColor(Color.rgb(16,27,42));
    WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    s.setSupportZoom(false);s.setBuiltInZoomControls(false);s.setDisplayZoomControls(false);s.setMediaPlaybackRequiresUserGesture(true);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r){return !isLocal(r.getUrl());}
      @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
        Uri u=r.getUrl();
        if(!isLocal(u))return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",null,new ByteArrayInputStream(new byte[0]));
        String p=u.getPath(); if(p==null||p.equals("/"))p="/index.html";
        String mime;
        switch(p){case "/index.html":mime="text/html";break;case "/game.js":mime="application/javascript";break;case "/icon.svg":mime="image/svg+xml";break;case "/icon-192.png":case "/icon-512.png":mime="image/png";break;case "/manifest.webmanifest":mime="application/manifest+json";break;default:return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));}
        try{return new WebResourceResponse(mime,mime.equals("image/png")?null:"UTF-8",getAssets().open(p.substring(1)));}catch(IOException ex){return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));}
      }
    });
    web.setWebChromeClient(new WebChromeClient());setContentView(web);immersive();web.loadUrl("https://"+HOST+"/index.html");
  }
  private boolean isLocal(Uri u){return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443);}
  private void immersive(){getWindow().getDecorView().setSystemUiVisibility(5894|View.SYSTEM_UI_FLAG_LAYOUT_STABLE);}
  @Override public void onWindowFocusChanged(boolean f){super.onWindowFocusChanged(f);if(f)immersive();}
  @Override protected void onPause(){super.onPause();if(web!=null){web.onPause();web.pauseTimers();}}
  @Override protected void onResume(){super.onResume();if(web!=null){web.resumeTimers();web.onResume();}immersive();}
  @Override protected void onDestroy(){if(web!=null){web.stopLoading();web.destroy();web=null;}super.onDestroy();}
  @Override public void onBackPressed(){if(web!=null)web.evaluateJavascript("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));",null);}
}
