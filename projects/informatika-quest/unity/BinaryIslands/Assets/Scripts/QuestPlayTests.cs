using UnityEngine;
using System;
using System.Collections;
using System.Collections.Generic;
using System.Reflection;
using System.IO;

// Explicit engine integration test entry point; never runs during ordinary play.
public sealed class QuestPlayTests : MonoBehaviour {
 BinaryIslands game;string output;bool failed;readonly List<string> checks=new List<string>();
 const BindingFlags Hidden=BindingFlags.Instance|BindingFlags.NonPublic;
 [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)] static void Enable(){if(Array.IndexOf(Environment.GetCommandLineArgs(),"-quest-self-test")>=0)new GameObject("Frontier engine tests").AddComponent<QuestPlayTests>();}
 T Read<T>(string field){return (T)typeof(BinaryIslands).GetField(field,Hidden).GetValue(game);}
 void Act(string kind,int value=0,float x=0,float y=0){game.QuestAction("{\"kind\":\""+kind+"\",\"value\":"+value+",\"x\":"+x.ToString(System.Globalization.CultureInfo.InvariantCulture)+",\"y\":"+y.ToString(System.Globalization.CultureInfo.InvariantCulture)+"}");}
 void Check(bool ok,string text){if(!ok)throw new Exception("QUEST TEST FAILED: "+text);checks.Add(text);Debug.Log("QUEST PLAY PASS: "+text);}
 void OnEnable(){Application.logMessageReceived+=OnLog;}
 void OnDisable(){Application.logMessageReceived-=OnLog;}
 void OnLog(string message,string stack,LogType type){if(failed||type!=LogType.Exception)return;failed=true;if(output!=null)File.WriteAllText(Path.Combine(output,"FAILED.txt"),message+"\n"+stack);Finish(1);}
 void Finish(int code){Time.timeScale=1;
  #if UNITY_EDITOR
  UnityEditor.EditorApplication.isPlaying=false;UnityEditor.EditorApplication.Exit(code);
  #else
  Application.Quit(code);
  #endif
 }
 void Begin(string id,bool isolated=false){game.BeginSession("{\"gameId\":\""+id+"\",\"name\":\"Test\"}");Time.timeScale=3;if(isolated)DeferGuards();Act("ready");}
 void DeferGuards(){foreach(var e in Read<IList>("enemies"))e.GetType().GetField("timer").SetValue(e,999f);}
 void WarpFoot(Vector3 p){var c=Read<CharacterController>("character");c.enabled=false;Read<Transform>("foot").position=p;c.enabled=true;}
 IEnumerator Mount(QuestMotor vehicle){
  if(!game.State.onFoot){Act("move");Act("brake",1);yield return new WaitForSeconds(2);Act("vehicle");yield return null;}
  var p=vehicle.transform.position+Vector3.back*(vehicle.kind==QuestMotor.Kind.Ship?6:3);
  p.y=.2f;WarpFoot(p);yield return new WaitForSeconds(.3f);Act("vehicle");yield return null;
  Check(Read<QuestMotor>("motor")==vehicle&&!game.State.onFoot,"Walk up and enter "+vehicle.kind);
 }
 IEnumerator Fight(){
  Act("fire",1);float until=Time.realtimeSinceStartup+45;
  while(Read<IList>("enemies").Count>0&&game.State.phase=="play"&&Time.realtimeSinceStartup<until){
   var e=Read<IList>("enemies")[0];var root=(Transform)e.GetType().GetField("root").GetValue(e);var toCenter=(Vector3.zero-root.position).normalized;toCenter.y=0;var p=root.position+toCenter*5;p.y=.2f;
   var chassis=Read<QuestMotor>("motor");if(chassis)chassis.ResetAt(p,Quaternion.identity);else WarpFoot(p);
   if(game.State.ability<=0)Act("shield");yield return new WaitForSeconds(.4f);
  }
  Act("fire",0);Check(Read<IList>("enemies").Count==0,"All guards destroyed by physical projectiles, round "+game.State.round+" / "+game.State.gameId);
 }
 IEnumerator Start(){
  output=Environment.GetEnvironmentVariable("QUEST_TEST_OUTPUT")??"D:/Unity/QuestArtifacts/frontier-action-play";Directory.CreateDirectory(output);yield return null;yield return null;
  game=FindFirstObjectByType<BinaryIslands>();Check(game!=null&&game.State!=null,"Unity starts real imported scene");
  foreach(var id in new[]{"Spaceship","Artillery","Police","Walker","Car","Hovercar"})Check(Resources.Load<GameObject>("Models/"+id)!=null,"Imported GLB: "+id);
  Begin("binary-islands",true);yield return new WaitForSeconds(1);Check(game.State.onFoot,"All operations start on foot");
  var foot=Read<Transform>("foot");var start=foot.position;
  var bones=foot.GetComponentsInChildren<Transform>();var rotations=new Quaternion[bones.Length];for(int i=0;i<bones.Length;i++)rotations[i]=bones[i].localRotation;
  Act("move",0,1,0);yield return new WaitForSeconds(.5f);bool animated=false;for(int i=1;i<bones.Length;i++)if(Quaternion.Angle(rotations[i],bones[i].localRotation)>2)animated=true;
  Check(animated,"Police skeleton animation changes bone rotations");yield return new WaitForSeconds(.5f);Act("move");Check(Vector3.Distance(start,foot.position)>2,"Police walks with collision controller");
  float ground=foot.position.y;Act("jump");yield return new WaitForSeconds(.25f);Check(foot.position.y>ground+.4f,"Police jumps under gravity");yield return new WaitForSeconds(1);
  var fleet=Read<List<QuestMotor>>("fleet");var car=fleet.Find(v=>v.kind==QuestMotor.Kind.Car);yield return Mount(car);yield return new WaitForSeconds(1);
  Check(car.groundContacts>0,"Car suspension grounded");start=car.transform.position;Act("move",0,0,1);yield return new WaitForSeconds(3);float speed=car.speed;Check(Vector3.Distance(start,car.transform.position)>3&&speed>5,"Car torque drives wheels");
  Act("move");Act("brake",1);yield return new WaitForSeconds(2);Check(car.speed<speed*.6f,"Car brakes physically");
  car.ResetAt(new Vector3(-7,1,-8),Quaternion.identity);yield return new WaitForSeconds(2);Act("orbit",0,120,0);yield return new WaitForSeconds(.3f);game.CapturePhoto(Path.Combine(output,"vector-car.png"));
  // The chassis remains level; the imported mesh must no longer stand vertically.
  var carArt=car.transform.GetChild(0);var meshes=carArt.GetComponentsInChildren<MeshRenderer>();Bounds body=new Bounds(car.transform.position,Vector3.zero);foreach(var r in meshes)if(!r.GetComponent<TextMesh>())body.Encapsulate(r.bounds);
  Debug.Log("CAR VISUAL BOUNDS: "+body.size);Check(body.size.y<body.size.z*1.2f,"Car visual orientation is horizontal");
  var hover=fleet.Find(v=>v.kind==QuestMotor.Kind.Hover);yield return Mount(hover);yield return new WaitForSeconds(2);Check(hover.groundContacts==4&&hover.transform.position.y>.5f&&hover.transform.position.y<3,"Hover levitation stable on four probes");
  Act("brake",0);Act("move",0,0,1);start=hover.transform.position;yield return new WaitForSeconds(2);Check(Vector3.Distance(start,hover.transform.position)>2,"Hover uses propulsion forces");Act("move");Act("brake",1);yield return new WaitForSeconds(3);game.CapturePhoto(Path.Combine(output,"vector-hover.png"));
  var ship=fleet.Find(v=>v.kind==QuestMotor.Kind.Ship);yield return Mount(ship);Act("brake",0);Act("lift",1);yield return new WaitForSeconds(3);Act("lift",0);
  Check(game.State.altitude>6,"Spaceship takes off under flight forces");Act("vehicle");Check(!game.State.onFoot,"Airborne exit is rejected");
  Act("move",0,0,1);start=ship.transform.position;yield return new WaitForSeconds(2);Check(Vector3.Distance(start,ship.transform.position)>5,"Spaceship flies forward");Act("move");Act("brake",1);yield return new WaitForSeconds(2);
  for(int i=0;i<8;i++)Act("orbit",0,200,0);yield return new WaitForSeconds(.3f);Check(game.State.yaw>=0&&game.State.yaw<360,"Camera orbits beyond 360 degrees");game.CapturePhoto(Path.Combine(output,"vector-flight.png"));
  Act("lift",-1);yield return new WaitForSeconds(8);Act("lift",0);yield return new WaitForSeconds(2);Check(game.State.altitude<3.3f,"Spaceship lands safely");Act("vehicle");yield return null;Check(game.State.onFoot,"Pilot exits after landing");
  var walker=fleet.Find(v=>v.kind==QuestMotor.Kind.Walker);yield return Mount(walker);Act("brake",0);Act("move",0,1,0);start=walker.transform.position;yield return new WaitForSeconds(1.5f);Check(Vector3.Distance(start,walker.transform.position)>1,"Walker moves with Rigidbody");Act("move");
  Begin("binary-islands");yield return new WaitForSeconds(.4f);
  for(int round=0;round<5;round++){
   yield return Fight();var goal=Read<Transform>("goal");WarpFoot(goal.position+Vector3.back*2.5f+Vector3.up*.2f);yield return new WaitForSeconds(.2f);Act("interact");Check(game.State.phase=="puzzle","Convoy relay reached on foot "+round);
   Act("check");Check(game.State.correct==round,"Wrong binary key gives no score "+round);for(int bit=0;bit<4;bit++)if((BinaryIslands.Targets[round]&(1<<(3-bit)))!=0)Act("bit",bit);Act("check");Check(game.State.phase=="feedback"&&game.State.correct==round+1,"Convoy data delivered "+round);Act("next");
  }
  Check(game.State.phase=="complete"&&game.State.correct==5,"Convoy finishes five action/data stages");
  Begin("algorithm-trail",true);yield return new WaitForSeconds(.5f);game.CapturePhoto(Path.Combine(output,"blackout-foot.png"));
  for(int round=1;round<=5;round++){
   DeferGuards();var goal=Read<Transform>("goal");WarpFoot(goal.position+Vector3.back*2.5f+Vector3.up*.2f);yield return new WaitForSeconds(.2f);Act("interact");Check(game.State.phase=="puzzle","Blackout terminal accessible "+round);
   Act("command",4);Act("run");Check(game.State.alarm==25&&game.State.correct==round-1,"Wrong command order raises alarm without score "+round);Act("clear");foreach(int op in BinaryIslands.HackOrder(round))Act("command",op);Act("run");Check(game.State.phase=="feedback"&&game.State.correct==round,"Conditional hacking protocol accepted "+round);Act("next");
  }
  Check(game.State.phase=="complete","Blackout completes five distinct protocol conditions");
  Begin("cyber-guard",true);yield return new WaitForSeconds(.5f);WarpFoot(new Vector3(8,.2f,-13));yield return new WaitForSeconds(.2f);int hp=game.State.health;
  typeof(BinaryIslands).GetMethod("MakeShot",Hidden).Invoke(game,new object[]{new Vector3(8,1.7f,-3),Vector3.back*18,true,12});yield return new WaitForSeconds(1);Check(game.State.health==hp,"Cargo cover blocks enemy projectile");
  Act("shield");yield return null;Check(game.State.protectedNow&&game.State.ability>0,"Shield starts with cooldown");
  typeof(BinaryIslands).GetMethod("MakeShot",Hidden).Invoke(game,new object[]{Read<Transform>("player").position+Vector3.up*1.5f+Vector3.forward*3,Vector3.back*18,true,12});yield return new WaitForSeconds(.4f);Check(game.State.health==hp,"Active shield prevents projectile damage");
  fleet=Read<List<QuestMotor>>("fleet");walker=fleet.Find(v=>v.kind==QuestMotor.Kind.Walker);yield return Mount(walker);yield return new WaitForSeconds(.3f);game.CapturePhoto(Path.Combine(output,"sentinel-walker.png"));
  foreach(var e in Read<IList>("enemies"))e.GetType().GetField("timer").SetValue(e,1.2f);
  for(int round=0;round<5;round++){yield return Fight();Check(game.State.phase=="feedback"&&game.State.correct==round+1,"Sentinel wave complete "+round);Act("next");}
  Check(game.State.phase=="complete","Sentinel finishes five combat waves");
  File.WriteAllText(Path.Combine(output,"checks.json"),"{\"passed\":"+checks.Count+",\"checks\":["+string.Join(",",checks.ConvertAll(s=>"\""+s+"\""))+"]}");Debug.Log("QUEST ALL PLAY TESTS PASSED: "+checks.Count);Finish(0);
 }
}
