using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
public static class QuestBuild {
 public static void PlayTest(){CreateScene();EditorApplication.isPlaying=true;}
 static string Fingerprint(string path){
  using(var hash=SHA256.Create()){
   var id=System.BitConverter.ToString(hash.ComputeHash(File.ReadAllBytes(path))).Replace("-","").ToLowerInvariant().Substring(0,12);
   var name="quest-"+id+"-"+Path.GetFileName(path);
   var destination=Path.Combine(Path.GetDirectoryName(path),name);
   if(File.Exists(destination))File.Delete(destination);
   File.Move(path,destination);
   return "Build/"+name;
  }
 }
 [MenuItem("Quest/Create game scene")] public static void CreateScene(){
  Directory.CreateDirectory("Assets/Resources");foreach(var pair in new[]{new[]{"QuestSurface","Standard"},new[]{"QuestSky","Quest/GradientSky"},new[]{"QuestWater","Quest/Water"}}){var shader=Shader.Find(pair[1]);if(shader==null)throw new System.Exception(pair[1]+" shader missing");var path="Assets/Resources/"+pair[0]+".mat";var material=AssetDatabase.LoadAssetAtPath<Material>(path);if(!material){material=new Material(shader);AssetDatabase.CreateAsset(material,path);}else material.shader=shader;}AssetDatabase.SaveAssets();
  Directory.CreateDirectory("Assets/Scenes");var names=new[]{"BinaryIslands","AlgorithmTrail","CyberGuard"};var ids=new[]{"binary-islands","algorithm-trail","cyber-guard"};
  for(int i=0;i<3;i++){EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);new GameObject("QuestBridge").AddComponent<BinaryIslands>().startupMode=ids[i];EditorSceneManager.SaveScene(EditorSceneManager.GetActiveScene(),"Assets/Scenes/"+names[i]+".unity");}
  EditorBuildSettings.scenes=names.Select(n=>new EditorBuildSettingsScene("Assets/Scenes/"+n+".unity",true)).ToArray();EditorSceneManager.OpenScene("Assets/Scenes/BinaryIslands.unity");
 }
 [MenuItem("Quest/Verify all game rules")] public static void Verify(){
  var maze=BinaryIslands.GenerateMaze(410);var route=BinaryIslands.FindPath(maze,new Vector2Int(1,1),new Vector2Int(13,13));if(route.Count<10)throw new System.Exception("Maze must have a playable route");foreach(var p in route)if(maze[p.x,p.y])throw new System.Exception("Maze route crosses wall");
  for(int i=0;i<5;i++)if(BinaryIslands.Targets[i]<1||BinaryIslands.Targets[i]>15)throw new System.Exception("Bit target invalid");
  foreach(var id in new[]{"Spaceship","Artillery","Police","Walker","Car","Hovercar"}){
   var model=Resources.Load<GameObject>("Models/"+id);if(!model||model.GetComponentsInChildren<Renderer>().Length==0)throw new System.Exception("GLB not imported: "+id);
   foreach(var r in model.GetComponentsInChildren<Renderer>())foreach(var m in r.sharedMaterials)if(m==null||m.shader==null||m.shader.name=="Hidden/InternalErrorShader")throw new System.Exception("Invalid GLB material: "+id);
  }
  for(int seed=1;seed<=20;seed++){
   var grid=BinaryIslands.GenerateMaze(seed);var points=BinaryIslands.FindPath(grid,new Vector2Int(1,1),new Vector2Int(13,13));
   var compiled=BinaryIslands.CompileRoute(points,new Vector2Int(1,1),0);var at=new Vector2Int(1,1);int direction=0;
   var dirs=new[]{Vector2Int.up,Vector2Int.right,Vector2Int.down,Vector2Int.left};
   foreach(int op in compiled){if(op==1)direction=(direction+3)%4;else if(op==2)direction=(direction+1)%4;else if(op==0){at+=dirs[direction];if(grid[at.x,at.y])throw new System.Exception("Program enters wall");}}
   if(at!=new Vector2Int(13,13)||compiled.Last()!=3)throw new System.Exception("Algorithm did not reach goal");
  }
  UnityEngine.Debug.Log("QUEST VERIFIED 6.0: six GLBs and materials, 20 maze/compiled algorithm routes, five data keys");
 }
 [MenuItem("Quest/Build WebGL for platform")] public static void Build(){
  Verify();CreateScene();
  PlayerSettings.companyName="Informatika Quest";
  PlayerSettings.productName="Quest Worlds";
  PlayerSettings.bundleVersion="6.0.0";
  PlayerSettings.WebGL.compressionFormat=WebGLCompressionFormat.Disabled;
  PlayerSettings.WebGL.decompressionFallback=false;
  var configured=System.Environment.GetEnvironmentVariable("QUEST_WEBGL_OUTPUT");
  var output=string.IsNullOrEmpty(configured)?Path.GetFullPath(Path.Combine(Application.dataPath,"../../../public/unity/build")):Path.GetFullPath(configured);
  var report=BuildPipeline.BuildPlayer(new BuildPlayerOptions{scenes=new[]{"Assets/Scenes/BinaryIslands.unity"},locationPathName=output,target=BuildTarget.WebGL,options=BuildOptions.None});
  if(report.summary.result!=UnityEditor.Build.Reporting.BuildResult.Succeeded)throw new System.Exception("Unity build failed");
  var directory=Path.Combine(output,"Build");
  var name=Path.GetFileName(Directory.GetFiles(directory,"*.loader.js").First(path=>!Path.GetFileName(path).StartsWith("quest-"))).Replace(".loader.js","");
  var loader=Fingerprint(Path.Combine(directory,name+".loader.js"));
  var data=Fingerprint(Path.Combine(directory,name+".data"));
  var framework=Fingerprint(Path.Combine(directory,name+".framework.js"));
  var code=Fingerprint(Path.Combine(directory,name+".wasm"));
  File.WriteAllText(Path.Combine(output,"manifest.json"),"{\"loaderUrl\":\""+loader+"\",\"dataUrl\":\""+data+"\",\"frameworkUrl\":\""+framework+"\",\"codeUrl\":\""+code+"\"}");
  var keep=new System.Collections.Generic.HashSet<string>(new[]{loader,data,framework,code}.Select(Path.GetFileName));
  foreach(var file in Directory.GetFiles(directory,"quest-*")){
   var generated=file.EndsWith(".loader.js")||file.EndsWith(".framework.js")||file.EndsWith(".data")||file.EndsWith(".wasm");
   if(generated&&!keep.Contains(Path.GetFileName(file)))File.Delete(file);
  }
 }
}
