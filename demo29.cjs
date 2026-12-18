const fs=require('fs')
const root='dist/demo/'
fs.mkdirSync(root+'android',{recursive:true})
fs.copyFileSync('dist/index.html',root+'index.html')
fs.cpSync('android/res',root+'android/res',{recursive:true})
fs.writeFileSync(root+'android/AndroidManifest.xml',fs.readFileSync('android/AndroidManifest.xml','utf8').replace('local.pixel.editor','local.pixel.demo').replace('label="PixelVeil"','label="PixelVeil Demo"'))
fs.writeFileSync(root+'android/MainActivity.java',fs.readFileSync('android/MainActivity.java','utf8').replace('local.pixel.editor','local.pixel.demo').replace('protected boolean adsEnabled(){return false;}','protected boolean adsEnabled(){return true;}').replace('protected void exported(){}',`private android.content.SharedPreferences stats(){return getSharedPreferences("demo",0);}
    protected void exported(){
        if(isFinishing()||isDestroyed())return;
        long now=System.currentTimeMillis();
        int day=(int)(now/86400000L),count=stats().getInt("count",0)+1;
        int shown=stats().getInt("day",-1)==day?stats().getInt("shown",0):0;
        stats().edit().putInt("count",count%5).apply();
        boolean eligible=count%5==0&&shown<5&&now>=stats().getLong("quiet",0)&&now-stats().getLong("last",0)>=600000;
        if(eligible) stats().edit().putInt("day",day).putInt("shown",shown+1).putLong("last",now).apply();
        AlertDialog.Builder b=new AlertDialog.Builder(this,android.R.style.Theme_Material_NoActionBar_Fullscreen);
        b.setTitle(localized("导出完成","Export complete","保存完了"))
         .setMessage(eligible?localized("插屏广告模拟","Interstitial demo","全画面広告デモ"):localized("原生广告模拟 · PixelVeil 离线编辑器","Native demo · PixelVeil offline editor","ネイティブ広告デモ · PixelVeil"))
         .setPositiveButton(android.R.string.ok,null);
        AlertDialog d=b.create();d.getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xff152329));d.show();
    }`).replace('protected void unlock(){finishReward(false);}',`protected void unlock(){
        final AlertDialog d=new AlertDialog.Builder(this).setTitle(localized("激励广告模拟","Reward demo","リワード広告デモ"))
         .setMessage("PixelVeil · 5 s").setNegativeButton(android.R.string.cancel,new DialogInterface.OnClickListener(){
            public void onClick(DialogInterface x,int n){finishReward(false);}
         }).setCancelable(false).show();
        new android.os.CountDownTimer(5000,500){
            public void onTick(long ms){if(!d.isShowing()){cancel();return;}d.setMessage("PixelVeil · "+((ms+999)/1000)+" s");}
            public void onFinish(){if(d.isShowing()){d.dismiss();stats().edit().putLong("quiet",System.currentTimeMillis()+7200000).apply();finishReward(true);}}
        }.start();
    }`))
