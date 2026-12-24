package kz.informatika.quest;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageDecoder;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

/** Photo Picker and device TTS: selected files stay on the device. */
@CapacitorPlugin(name="QuestStudy")
public class QuestStudyPlugin extends Plugin {
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private TextToSpeech tts; private int ttsStatus=0;
    private final List<Runnable> pending=new ArrayList<>();
    private final Map<String,PluginCall> audioJobs=new ConcurrentHashMap<>();
    private final Map<String,File> audioFiles=new ConcurrentHashMap<>();
    private final Map<String,byte[]> saveJobs=new ConcurrentHashMap<>();
    @Override public void load(){getActivity().runOnUiThread(()->{
        tts=new TextToSpeech(getContext(),status->{ttsStatus=status==TextToSpeech.SUCCESS?1:-1;for(Runnable job:new ArrayList<>(pending))job.run();pending.clear();});
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
            public void onStart(String id){}
            public void onDone(String id){
                PluginCall call=audioJobs.remove(id);File file=audioFiles.remove(id);
                if(call!=null&&file!=null)io.execute(()->{try{byte[] data=read(file,20*1024*1024);JSObject result=new JSObject();result.put("base64",Base64.encodeToString(data,Base64.NO_WRAP));call.resolve(result);}catch(Exception e){call.reject("Дыбыс файлы жасалмады.",e);}finally{file.delete();}});
                if(id.endsWith("-last")){JSObject state=new JSObject();state.put("speaking",false);notifyListeners("speechState",state);}
            }
            public void onError(String id){PluginCall call=audioJobs.remove(id);File file=audioFiles.remove(id);if(file!=null)file.delete();if(call!=null)call.reject("Дауыс қозғалтқышы аудио жасай алмады. Дауыс пакетін тексеріңіз.");JSObject state=new JSObject();state.put("speaking",false);state.put("error","Дыбыс ойнатылмады. Дауыс пакетін немесе интернетті тексеріңіз.");notifyListeners("speechState",state);}
        });
    });}
    private void withTts(PluginCall call,Runnable action){getActivity().runOnUiThread(()->{Runnable check=()->{if(ttsStatus!=1){call.reject("Телефонда сөйлеу қозғалтқышы жоқ. Жүйе баптауларынан орнатыңыз.");return;}action.run();};if(ttsStatus==0)pending.add(check);else check.run();});}
    private boolean configure(PluginCall call){String language=call.getString("lang","kk-KZ");if(!language.matches("(kk-KZ|ru-RU|en-US)")){call.reject("Тіл қолдау таппады.");return false;}Locale locale=Locale.forLanguageTag(language);if(tts.isLanguageAvailable(locale)<0){call.reject("Бұл тілдің дауысы орнатылмаған. «Дауыс пакетін орнату» батырмасын басыңыз. Қазақша мәтін басқа тілдегі дауыспен оқылмайды.");return false;}tts.setLanguage(locale);String id=call.getString("voice","");if(!id.isEmpty()){boolean found=false;for(Voice v:tts.getVoices()){if(v.getName().equals(id)&&v.getLocale().getLanguage().equals(locale.getLanguage())){tts.setVoice(v);found=true;break;}}if(!found){call.reject("Таңдалған дауыс қолжетімсіз. Дауыстарды қайта тексеріңіз.");return false;}}tts.setSpeechRate(Math.max(.5f,Math.min(1.6f,call.getFloat("rate",1f))));return true;}
    @PluginMethod public void voices(PluginCall call){withTts(call,()->{JSArray list=new JSArray();Set<Voice> voices=tts.getVoices();if(voices!=null)for(Voice v:voices){String lang=v.getLocale().getLanguage();if(!Arrays.asList("kk","ru","en").contains(lang))continue;JSObject o=new JSObject();o.put("id",v.getName());o.put("name",v.getName());o.put("lang",v.getLocale().toLanguageTag());o.put("network",v.isNetworkConnectionRequired());list.put(o);}JSObject result=new JSObject();result.put("voices",list);result.put("ready",true);call.resolve(result);});}
    @PluginMethod public void speak(PluginCall call){withTts(call,()->{String text=call.getString("text","").trim();if(text.isEmpty()||text.length()>200000){call.reject("Оқуға арналған мәтін бос немесе тым үлкен.");return;}if(!configure(call))return;stopAudio();String id=UUID.randomUUID().toString();int max=2800,index=0;while(index<text.length()){int end=Math.min(text.length(),index+max);if(end<text.length()){int split=text.lastIndexOf(' ',end);if(split>index)end=split;}int result=tts.speak(text.substring(index,end),TextToSpeech.QUEUE_ADD,null,id+(end==text.length()?"-last":"-"+index));if(result==TextToSpeech.ERROR){call.reject("Дыбыс ойнатылмады.");return;}index=end;}call.resolve();});}
    private void stopAudio(){if(tts!=null)tts.stop();for(PluginCall job:audioJobs.values())job.reject("Дыбыс жасау тоқтатылды.");audioJobs.clear();for(File f:audioFiles.values())f.delete();audioFiles.clear();}
    @PluginMethod public void stop(PluginCall call){getActivity().runOnUiThread(()->{stopAudio();call.resolve();});}
    @PluginMethod public void settings(PluginCall call){getActivity().runOnUiThread(()->{try{getActivity().startActivity(new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA));call.resolve();}catch(Exception e){try{getActivity().startActivity(new Intent("com.android.settings.TTS_SETTINGS"));call.resolve();}catch(Exception ex){call.reject("Телефон баптаулары → Тілдер → Мәтінді дыбыстау бөлімін ашыңыз.");}}});}
    @PluginMethod public void copyText(PluginCall call){String text=call.getString("text","");if(text.length()>200000){call.reject("Мәтін тым үлкен.");return;}getActivity().runOnUiThread(()->{android.content.ClipboardManager manager=(android.content.ClipboardManager)getContext().getSystemService(android.content.Context.CLIPBOARD_SERVICE);manager.setPrimaryClip(android.content.ClipData.newPlainText("Оқу студиясы",text));call.resolve();});}
    @PluginMethod public void audio(PluginCall call){withTts(call,()->{String text=call.getString("text","").trim();if(text.isEmpty()||text.length()>3500){call.reject("Бір WAV файлына 1–3500 таңба енгізіңіз.");return;}if(!configure(call))return;stopAudio();String id=UUID.randomUUID().toString();File file=new File(getContext().getCacheDir(),"study-"+id+".wav");audioJobs.put(id,call);audioFiles.put(id,file);if(tts.synthesizeToFile(text,new Bundle(),file,id)==TextToSpeech.ERROR){audioJobs.remove(id);audioFiles.remove(id);call.reject("Дыбыс файлы жасалмады.");}});}
    @PluginMethod public void pickPhoto(PluginCall call){getActivity().runOnUiThread(()->{Intent intent;if(Build.VERSION.SDK_INT>=33){intent=new Intent(MediaStore.ACTION_PICK_IMAGES);intent.setType("image/*");}else{intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);intent.setType("image/*");intent.addCategory(Intent.CATEGORY_OPENABLE);}startActivityForResult(call,intent,"pickedPhoto");});}
    @ActivityCallback private void pickedPhoto(PluginCall call,ActivityResult result){if(call==null)return;if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null){JSObject o=new JSObject();o.put("cancelled",true);call.resolve(o);return;}Uri uri=result.getData().getData();if(uri==null){call.reject("Сурет таңдалмады.");return;}io.execute(()->{try{Bitmap bitmap;if(Build.VERSION.SDK_INT>=28){bitmap=ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContext().getContentResolver(),uri),(decoder,info,source)->{int w=info.getSize().getWidth(),h=info.getSize().getHeight();float scale=Math.min(1f,2400f/Math.max(w,h));decoder.setTargetSize(Math.max(1,(int)(w*scale)),Math.max(1,(int)(h*scale)));decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);});}else{BitmapFactory.Options options=new BitmapFactory.Options();options.inJustDecodeBounds=true;try(InputStream in=getContext().getContentResolver().openInputStream(uri)){BitmapFactory.decodeStream(in,null,options);}if(options.outWidth<1||options.outHeight<1)throw new IOException("Invalid photo");options.inSampleSize=Math.max(1,Math.max(options.outWidth,options.outHeight)/2200);options.inJustDecodeBounds=false;try(InputStream in=getContext().getContentResolver().openInputStream(uri)){bitmap=BitmapFactory.decodeStream(in,null,options);}}if(bitmap==null||bitmap.getWidth()<120||bitmap.getHeight()<120){if(bitmap!=null)bitmap.recycle();call.reject("Сурет тым кішкентай. Анығырақ кітап бетін таңдаңыз.");return;}ByteArrayOutputStream output=new ByteArrayOutputStream();bitmap.compress(Bitmap.CompressFormat.JPEG,90,output);bitmap.recycle();JSObject o=new JSObject();o.put("dataUrl","data:image/jpeg;base64,"+Base64.encodeToString(output.toByteArray(),Base64.NO_WRAP));call.resolve(o);}catch(Exception e){call.reject("Сурет ашылмады. JPG не PNG таңдаңыз.",e);}});}
    @PluginMethod public void exportFile(PluginCall call){io.execute(()->{try{String name=call.getString("name","lecture.txt").replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_");if(name.length()>120)name=name.substring(0,120);String mime=call.getString("mime","application/octet-stream"),data=call.getString("base64","");if(data.length()>49*1024*1024)throw new IOException("File too large");byte[] bytes=Base64.decode(data,Base64.DEFAULT);if(bytes.length>35*1024*1024)throw new IOException("File too large");if(call.getBoolean("share",false)){File folder=new File(getContext().getCacheDir(),"study-shared");folder.mkdirs();File[] old=folder.listFiles();if(old!=null)for(File f:old)if(f.lastModified()<System.currentTimeMillis()-86400000)f.delete();File file=new File(folder,name);try(FileOutputStream out=new FileOutputStream(file)){out.write(bytes);}Uri uri=FileProvider.getUriForFile(getContext(),getContext().getPackageName()+".fileprovider",file);Intent intent=new Intent(Intent.ACTION_SEND);intent.setType(mime);intent.putExtra(Intent.EXTRA_STREAM,uri);intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);getActivity().runOnUiThread(()->{try{getActivity().startActivity(Intent.createChooser(intent,"Файлды бөлісу"));call.resolve();}catch(Exception e){call.reject("Бөлісу терезесі ашылмады.",e);}});}else{saveJobs.put(call.getCallbackId(),bytes);Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType(mime);intent.putExtra(Intent.EXTRA_TITLE,name);getActivity().runOnUiThread(()->startActivityForResult(call,intent,"savedFile"));}}catch(Exception e){call.reject("Файл экспортталмады. Көлемін және бос орынды тексеріңіз.",e);}});}
    @ActivityCallback private void savedFile(PluginCall call,ActivityResult result){if(call==null)return;byte[] data=saveJobs.remove(call.getCallbackId());if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null){JSObject o=new JSObject();o.put("cancelled",true);call.resolve(o);return;}Uri uri=result.getData().getData();io.execute(()->{try(OutputStream out=getContext().getContentResolver().openOutputStream(uri)){if(out==null||data==null)throw new IOException();out.write(data);call.resolve();}catch(Exception e){call.reject("Файл сақталмады. Бос орынды тексеріңіз.",e);}});}
    private byte[] read(File file,int max)throws IOException{if(file.length()>max)throw new IOException("Audio too large");ByteArrayOutputStream out=new ByteArrayOutputStream();try(InputStream in=new FileInputStream(file)){byte[] buffer=new byte[8192];int n;while((n=in.read(buffer))>0){out.write(buffer,0,n);if(out.size()>max)throw new IOException("Audio too large");}}return out.toByteArray();}
    @Override protected void handleOnDestroy(){stopAudio();if(tts!=null)tts.shutdown();io.shutdownNow();}
}
