package local.pixel.editor;
import android.app.*;
import android.os.*;
import android.widget.*;
import android.content.*;
import com.google.android.gms.ads.*;
import com.google.android.gms.ads.interstitial.*;
import com.google.android.gms.ads.rewarded.*;
import com.google.android.gms.ads.nativead.*;

public class TestActivity extends MainActivity {
 @Override protected boolean adsEnabled(){return true;}
 private static final String BASE="ca-app-pub-3940256099942544/";
 private InterstitialAd inter;
 private RewardedAd reward;
 private SharedPreferences prefs;
 private boolean active,showing;
 private long it,rt;
 private boolean ready(){return active&&!isDestroyed()&&!isFinishing();}
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  prefs=getSharedPreferences("testAds",0);
  MobileAds.initialize(this,status->runOnUiThread(()->preload()));
 }
 @Override public void onResume(){super.onResume();active=true;preload();}
 @Override public void onPause(){active=false;super.onPause();}
 private void preload(){
  if(!ready()||showing)return;
  long now=System.currentTimeMillis();
  if(now-it>3300000){inter=null;it=now;
   InterstitialAd.load(this,BASE+"1033173712",new AdRequest.Builder().build(),new InterstitialAdLoadCallback(){
    public void onAdLoaded(InterstitialAd ad){inter=ad;}
    public void onAdFailedToLoad(LoadAdError e){it=0;}
   });
  }
  if(now-rt>3300000){reward=null;rt=now;
   RewardedAd.load(this,BASE+"5224354917",new AdRequest.Builder().build(),new RewardedAdLoadCallback(){
    public void onAdLoaded(RewardedAd ad){reward=ad;}
    public void onAdFailedToLoad(LoadAdError e){rt=0;}
   });
  }
 }
 @Override protected void unlock(){
  if(!ready()||showing){finishReward(false);return;}
  preload();
  if(reward==null){finishReward(false);return;}
  RewardedAd ad=reward;reward=null;rt=0;showing=true;
  final boolean[] earned={false};
  ad.setFullScreenContentCallback(new FullScreenContentCallback(){
   public void onAdDismissedFullScreenContent(){showing=false;finishReward(earned[0]);preload();}
   public void onAdFailedToShowFullScreenContent(AdError e){showing=false;finishReward(false);preload();}
  });
  ad.show(this,item->{earned[0]=true;prefs.edit().putLong("quiet",System.currentTimeMillis()+7200000).apply();});
 }
 @Override protected void exported(){
  if(!ready()||showing)return;
  preload();
  long now=System.currentTimeMillis();
  int count=prefs.getInt("exports",0)+1,day=(int)java.util.concurrent.TimeUnit.MILLISECONDS.toDays(now);
  int shown=prefs.getInt("day",-1)==day?prefs.getInt("shown",0):0;
  prefs.edit().putInt("exports",count%5).apply();
  if(count%5==0&&shown<5&&now>=prefs.getLong("quiet",0)&&now-prefs.getLong("last",0)>=600000&&inter!=null){
   InterstitialAd ad=inter;inter=null;it=0;showing=true;
   ad.setFullScreenContentCallback(new FullScreenContentCallback(){
    public void onAdShowedFullScreenContent(){prefs.edit().putInt("day",day).putInt("shown",shown+1).putLong("last",now).apply();}
    public void onAdDismissedFullScreenContent(){showing=false;preload();}
    public void onAdFailedToShowFullScreenContent(AdError e){showing=false;preload();}
   });
   ad.show(this);
  }else completion();
 }
 private TextView label(String text){TextView v=new TextView(this);v.setText(text);v.setPadding(24,16,24,16);v.setTextColor(0xffffffff);return v;}
 private void completion(){
  NativeAdView view=new NativeAdView(this);
  AlertDialog dialog=new AlertDialog.Builder(this,android.R.style.Theme_Material_NoActionBar_Fullscreen)
    .setMessage(localized("导出完成","Export complete","保存完了")).setView(view)
    .setPositiveButton(android.R.string.ok,null).create();
  dialog.getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xff162328));
  dialog.setOnDismissListener(x->view.destroy());
  dialog.show();
  dialog.getWindow().setLayout(-1,-1);
  new AdLoader.Builder(this,BASE+"2247696110").forNativeAd(ad->{
    if(!ready()||!dialog.isShowing()){ad.destroy();return;}
    dialog.setOnDismissListener(x->{view.destroy();ad.destroy();});
    LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);
    view.addView(box);box.addView(label(localized("测试广告","Test Ad","テスト広告")));
    TextView title=label(ad.getHeadline());box.addView(title);view.setHeadlineView(title);
    MediaView media=new MediaView(this);box.addView(media,-1,(int)(180*getResources().getDisplayMetrics().density));view.setMediaView(media);
    if(ad.getIcon()!=null){ImageView icon=new ImageView(this);icon.setImageDrawable(ad.getIcon().getDrawable());box.addView(icon,100,100);view.setIconView(icon);}
    if(ad.getCallToAction()!=null){Button b=new Button(this);b.setText(ad.getCallToAction());box.addView(b);view.setCallToActionView(b);}
    view.setNativeAd(ad);
  }).withAdListener(new AdListener(){public void onAdFailedToLoad(LoadAdError e){if(dialog.isShowing())dialog.dismiss();}}).build().loadAd(new AdRequest.Builder().build());
 }
}