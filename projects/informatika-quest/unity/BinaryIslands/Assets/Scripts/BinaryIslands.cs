using UnityEngine;
using UnityEngine.Rendering;
using System;
using System.Collections;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public class BinaryIslands : MonoBehaviour {
 public string startupMode="binary-islands";
 [Serializable] class Session {public string name,gameId;}
 [Serializable] class Command {public string kind;public int value;public float x,y;}
 [Serializable] public class ViewState {
  public string gameId,title,phase,prompt,hint,feedback="",program="",map="",vehicle="",ai="",interaction="";
  public int round=1,total=5,correct,target,value,mask,health=100,shield=100,enemies,coins,mapSize,heading,programStep;
  public float playerX,playerZ,goalX,goalZ,yaw,pitch,distance,ability,speed,altitude,timeLeft=150;
  public int alarm;public bool success,near,guide,protectedNow,running,onFoot=true,canBoard;public string[] choices=new string[0];
 }
 [Serializable] class Result {public string gameId;public int correct,total=5;}
 #if UNITY_WEBGL && !UNITY_EDITOR
 [DllImport("__Internal")] static extern void QuestReportResult(string json);
 [DllImport("__Internal")] static extern void QuestReportState(string json);
 [DllImport("__Internal")] static extern void QuestReportPhoto(string png);
 #endif
 public static readonly int[] Targets={3,5,6,9,12};
 public static readonly Vector3[] Islands={new Vector3(-18,0,25),new Vector3(18,0,48),new Vector3(-18,0,72),new Vector3(18,0,98),new Vector3(0,0,126)};
 public static bool[,] GenerateMaze(int seed){return LegacyBinaryIslands.GenerateMaze(seed);}
 public static List<Vector2Int> FindPath(bool[,] maze,Vector2Int start,Vector2Int end){return LegacyBinaryIslands.FindPath(maze,start,end);}
 static readonly Vector2Int[] Directions={Vector2Int.up,Vector2Int.right,Vector2Int.down,Vector2Int.left};
 public static List<int> CompileRoute(List<Vector2Int> path,Vector2Int start,int heading){
  var result=new List<int>();foreach(var p in path){int next=Array.IndexOf(Directions,p-start);if(next<0)throw new ArgumentException("Route is not contiguous");int turns=(next-heading+4)%4;if(turns==3)result.Add(1);else for(int i=0;i<turns;i++)result.Add(2);result.Add(0);heading=next;start=p;}result.Add(3);return result;
 }
 public ViewState State{get;private set;}
 class Enemy {public Transform root;public float hp,timer;public int phase;public Vector3 origin;public LineRenderer aim;}
 class Projectile {public Transform root;public Vector3 velocity;public float life;public bool hostile;public int damage;}
 class Flight {public Transform root;public Vector3 center;public float radius,speed,offset;}
 readonly List<Enemy> enemies=new List<Enemy>();readonly List<Projectile> shots=new List<Projectile>();readonly List<Flight> flights=new List<Flight>();
 readonly List<Transform> terminals=new List<Transform>();readonly List<int> program=new List<int>();readonly Dictionary<string,Material> materials=new Dictionary<string,Material>();
 readonly List<QuestMotor> fleet=new List<QuestMotor>();
 Transform world,structures,actors,player,foot,art,goal,core;QuestMotor motor;CharacterController character;QuestModelMotion robotMotion;QuestMotor nearbyVehicle;
 Camera view;Light sun;Font font;AudioSource audioSource;AudioClip pulse,confirm,hitTone;Material surface;
 Vector2 input;Vector3 checkpoint;Vector2Int robotCell;bool[,] maze;Vector2Int[] goals;
 bool initialized,reported,firing,braking,executing,jumpPressed;string pending,learner="Зерттеуші",resume="play";float yaw,pitch=23,distance=11,timer,elapsed,fireTimer,shieldTimer,shieldTime,stepTimer,vertical,liftInput;
 int heading;
 readonly Color steel=new Color(.28f,.34f,.39f),dark=new Color(.065f,.085f,.11f),white=new Color(.74f,.79f,.82f),amber=new Color(1,.61f,.16f),cyan=new Color(.16f,.72f,.95f),red=new Color(1,.16f,.07f);
 void Start(){
  gameObject.name="QuestBridge";Application.targetFrameRate=60;Time.fixedDeltaTime=.02f;
  QualitySettings.antiAliasing=2;QualitySettings.shadowDistance=65;QualitySettings.shadowResolution=ShadowResolution.High;QualitySettings.pixelLightCount=3;
  font=Resources.Load<Font>("QuestUI");surface=Resources.Load<Material>("QuestSurface");
  view=new GameObject("Frontier · 360 camera").AddComponent<Camera>();view.gameObject.AddComponent<AudioListener>();view.fieldOfView=58;view.nearClipPlane=.12f;view.farClipPlane=450;
  sun=new GameObject("Late afternoon sun").AddComponent<Light>();sun.type=LightType.Directional;sun.shadows=LightShadows.Soft;sun.shadowBias=.035f;sun.shadowNormalBias=.3f;sun.shadowStrength=.85f;
  audioSource=gameObject.AddComponent<AudioSource>();audioSource.volume=.18f;pulse=Tone(110,.11f);confirm=Tone(550,.3f);hitTone=Tone(65,.16f);
  initialized=true;if(pending!=null){BeginSession(pending);pending=null;}
  #if UNITY_EDITOR || UNITY_STANDALONE
  else BeginSession(JsonUtility.ToJson(new Session{name=learner,gameId=startupMode}));
  #endif
 }
 public void BeginSession(string json){
  if(!initialized){pending=json;return;}Session s;try{s=JsonUtility.FromJson<Session>(json);}catch{return;}if(s==null)return;
  StopAllCoroutines();executing=false;Time.timeScale=1;
  if(world){world.gameObject.SetActive(false);Destroy(world.gameObject);}world=new GameObject("QUEST FRONTIER · imported world").transform;
  structures=Group("Architecture",Vector3.zero,world);actors=Group("Dynamic bodies",Vector3.zero,world);
  enemies.Clear();shots.Clear();flights.Clear();terminals.Clear();program.Clear();fleet.Clear();motor=null;character=null;robotMotion=null;maze=null;core=null;nearbyVehicle=null;vertical=liftInput=0;
  input=Vector2.zero;elapsed=fireTimer=shieldTime=shieldTimer=0;timer=.1f;firing=reported=braking=false;yaw=0;pitch=23;distance=11;heading=0;
  learner=string.IsNullOrEmpty(s.name)?"Зерттеуші":s.name;
  State=new ViewState{gameId=s.gameId=="algorithm-trail"||s.gameId=="cyber-guard"?s.gameId:"binary-islands",phase="briefing"};
  State.title=State.gameId=="binary-islands"?"VECTOR · Конвой операциясы":State.gameId=="algorithm-trail"?"BLACKOUT · Базаға ену":"SENTINEL · Әуе және мех қорғанысы";
  Atmosphere();if(State.gameId=="binary-islands")BuildTransport();else if(State.gameId=="algorithm-trail")BuildBlackout();else BuildSentinel();
  var garage=State.gameId=="algorithm-trail"?new Vector3(-12,0,-14):State.gameId=="cyber-guard"?new Vector3(0,0,-17):new Vector3(0,0,-8);
  ParkVehicle(QuestMotor.Kind.Car,garage+new Vector3(-7,1,0));ParkVehicle(QuestMotor.Kind.Hover,garage+new Vector3(7,1.6f,0));ParkVehicle(QuestMotor.Kind.Ship,garage+new Vector3(16,2,-3));ParkVehicle(QuestMotor.Kind.Walker,garage+new Vector3(0,.5f,6));
  checkpoint=garage+new Vector3(0,.2f,0);MakeFoot(checkpoint);
  SetupMission();State.phase="briefing";StaticBatchingUtility.Combine(structures.gameObject);Physics.SyncTransforms();UpdateCamera(true);Emit();
 }
 Transform Group(string name,Vector3 position,Transform parent=null){var t=new GameObject(name).transform;t.SetParent(parent?parent:structures,false);t.localPosition=position;return t;}
 Material Mat(Color c,float metal=0,bool glow=false,string texture=null){
  string key=ColorUtility.ToHtmlStringRGBA(c)+metal+glow+texture;if(materials.TryGetValue(key,out var m))return m;
  m=surface?new Material(surface):new Material(Shader.Find("Standard"));m.color=c;m.SetFloat("_Metallic",metal);m.SetFloat("_Glossiness",metal>.4f?.58f:.24f);
  if(texture!=null){m.mainTexture=Resources.Load<Texture2D>("Surfaces/"+texture);m.mainTextureScale=new Vector2(3,3);}
  if(glow){m.EnableKeyword("_EMISSION");m.SetColor("_EmissionColor",c*1.8f);}materials[key]=m;return m;
 }
 Transform Box(string name,Vector3 position,Vector3 scale,Color color,bool solid=true,Transform parent=null,float metal=0,bool glow=false,string texture=null){
  var o=GameObject.CreatePrimitive(PrimitiveType.Cube);o.name=name;o.transform.SetParent(parent?parent:structures,false);o.transform.localPosition=position;o.transform.localScale=scale;o.GetComponent<Renderer>().sharedMaterial=Mat(color,metal,glow,texture);
  if(!solid){o.GetComponent<Collider>().enabled=false;Destroy(o.GetComponent<Collider>());}return o.transform;
 }
 void Label(string text,Vector3 p,float size=.07f,Transform parent=null){var t=Group(text,p,parent);var m=t.gameObject.AddComponent<TextMesh>();m.font=font;m.fontSize=64;m.characterSize=size;m.anchor=TextAnchor.MiddleCenter;m.text=text;m.color=white;if(font)m.GetComponent<Renderer>().sharedMaterial=font.material;}
 Transform Model(string id,Vector3 position,float longest,Transform parent=null,float angle=0,bool animate=false){
  var holder=Group(id,position,parent?parent:actors);var prefab=Resources.Load<GameObject>("Models/"+id);if(!prefab)throw new InvalidOperationException("Required GLB missing: "+id);
  var mesh=Instantiate(prefab,holder,false);mesh.name=id+" · textured model";mesh.transform.localPosition=Vector3.zero;mesh.transform.localRotation=Quaternion.Euler(0,angle,0)*mesh.transform.localRotation;
  var renderers=mesh.GetComponentsInChildren<Renderer>();if(renderers.Length==0)throw new InvalidOperationException(id+" has no renderers");
  var bounds=renderers[0].bounds;foreach(var r in renderers){bounds.Encapsulate(r.bounds);r.shadowCastingMode=ShadowCastingMode.On;r.receiveShadows=true;if(r is SkinnedMeshRenderer skin)skin.updateWhenOffscreen=true;}
  float factor=longest/Mathf.Max(bounds.size.x,Mathf.Max(bounds.size.y,bounds.size.z));mesh.transform.localScale*=factor;
  var center=holder.InverseTransformPoint(bounds.center);mesh.transform.localPosition-=new Vector3(center.x,center.y-bounds.extents.y,center.z)*factor;
  foreach(var a in mesh.GetComponentsInChildren<Animator>())a.enabled=false;
  if(animate){var motion=mesh.AddComponent<QuestModelMotion>();motion.resource="Models/"+id;motion.always=id=="Artillery";}
  return holder;
 }
 void Atmosphere(){
  bool night=State.gameId=="cyber-guard";sun.transform.rotation=Quaternion.Euler(night?22:34,-38,0);sun.intensity=night?.85f:1.35f;sun.color=night?new Color(.68f,.77f,.98f):new Color(1,.86f,.67f);
  RenderSettings.ambientMode=AmbientMode.Trilight;RenderSettings.ambientSkyColor=new Color(.38f,.47f,.57f);RenderSettings.ambientEquatorColor=new Color(.27f,.32f,.37f);RenderSettings.ambientGroundColor=new Color(.15f,.17f,.19f);
  var sky=Resources.Load<Material>("QuestSky");if(sky){var m=new Material(sky);m.SetColor("_Top",night?new Color(.04f,.07f,.13f):new Color(.23f,.36f,.5f));m.SetColor("_Horizon",night?new Color(.22f,.28f,.35f):new Color(.77f,.73f,.65f));RenderSettings.skybox=m;}
  RenderSettings.fog=true;RenderSettings.fogMode=FogMode.ExponentialSquared;RenderSettings.fogColor=night?new Color(.12f,.17f,.23f):new Color(.5f,.55f,.59f);RenderSettings.fogDensity=.0035f;
  Box("Bedrock",new Vector3(0,-.6f,50),new Vector3(320,1,360),new Color(.63f,.64f,.63f),true,null,0,false,"Concrete");
  var random=new System.Random(63);for(int i=0;i<30;i++){
   float x=(i%2==0?-1:1)*(55+random.Next(0,85)),z=random.Next(-65,200),h=random.Next(10,48);var t=Group("Industrial skyline",new Vector3(x,0,z));
   Box("Concrete tower",new Vector3(0,h*.5f,0),new Vector3(9,h,10),steel,true,t,.2f,false,"Concrete");
   for(int floor=1;floor<h/3;floor++)for(int k=-1;k<=1;k++)Box("Office windows",new Vector3(k*2.4f,floor*3,-5.02f),new Vector3(1.8f,.85f,.04f),floor%3==0?amber:new Color(.21f,.32f,.4f),false,t,.6f,floor%3==0);
   Box("Rooftop ventilation",new Vector3(0,h+.6f,0),new Vector3(4,1.2f,3),dark,false,t,.5f);
  }
 }
 void Floodlight(Vector3 p){Box("Floodlight mast",p+Vector3.up*4,new Vector3(.18f,8,.18f),steel,true,null,.7f);Box("Luminaire",p+Vector3.up*8,new Vector3(1.6f,.14f,.35f),white,false,null,.4f,true);}
 void Hangar(Vector3 p,float width,float depth,string sign){
  var t=Group(sign,p);Box("Hangar slab",new Vector3(0,-.1f,0),new Vector3(width,.2f,depth),white,true,t,0,false,"Concrete");
  Box("Hangar rear",new Vector3(0,5,depth*.5f),new Vector3(width,10,.4f),steel,true,t,.4f,false,"Steel");
  for(int s=-1;s<=1;s+=2)Box("Hangar side",new Vector3(s*width*.5f,5,0),new Vector3(.4f,10,depth),steel,true,t,.35f,false,"Steel");
  Box("Hangar roof",new Vector3(0,10,0),new Vector3(width+.4f,.3f,depth),steel,true,t,.5f,false,"Steel");
  for(int i=0;i<6;i++){float z=-depth*.5f+(i+.5f)*depth/6;Box("Steel roof truss",new Vector3(0,9.3f,z),new Vector3(width,.22f,.25f),dark,false,t,.6f);Box("Ceiling strip",new Vector3(0,9.1f,z),new Vector3(width*.6f,.06f,.13f),new Color(.8f,.9f,1),false,t,0,true);}
  Label(sign,new Vector3(0,8.1f,-depth*.5f-.25f),.065f,t);
 }
 void Crate(Vector3 p,Vector3 scale){
  var t=Group("Reinforced cargo",p);Box("Cargo shell",new Vector3(0,scale.y*.5f,0),scale,new Color(.52f,.56f,.55f),true,t,.3f,false,"Steel");
  for(int s=-1;s<=1;s+=2)Box("Cargo corner",new Vector3(s*(scale.x*.5f+.02f),scale.y*.5f,-scale.z*.5f-.04f),new Vector3(.12f,scale.y,.12f),dark,false,t,.8f);
  Box("Cargo ID stripe",new Vector3(0,scale.y*.65f,-scale.z*.5f-.06f),new Vector3(scale.x*.75f,.16f,.04f),amber,false,t);
 }
 Transform Terminal(Vector3 p,string text){
  var root=Group("Data station "+text,p,actors);Box("Equipment pedestal",new Vector3(0,.5f,0),new Vector3(1.1f,1,.8f),steel,true,root,.6f,false,"Steel");
  Box("Monitor",new Vector3(0,1.4f,0),new Vector3(1.3f,.72f,.12f),dark,false,root,.5f);Box("Display glass",new Vector3(0,1.4f,-.07f),new Vector3(1.15f,.58f,.025f),cyan,false,root,0,true);Label(text,new Vector3(0,2.2f,0),.055f,root);
  Box("Ground locator",new Vector3(0,.025f,-2.3f),new Vector3(4.4f,.025f,4.4f),new Color(.16f,.48f,.58f),false,root,.5f);return root;
 }
 void Road(Vector3 a,Vector3 b,float width){
  var d=b-a;float length=d.magnitude;var t=Group("Service road",(a+b)*.5f);t.rotation=Quaternion.LookRotation(d);
  Box("Asphalt road",Vector3.zero,new Vector3(width,.15f,length+width),new Color(.7f,.72f,.75f),true,t,0,false,"Asphalt");
  for(int s=-1;s<=1;s+=2)Box("Road edge",new Vector3(s*(width*.5f-.4f),.083f,0),new Vector3(.12f,.015f,length),white,false,t);
  for(float z=-length*.5f;z<length*.5f;z+=5)Box("Centerline",new Vector3(0,.085f,z),new Vector3(.12f,.02f,2.1f),amber,false,t);
 }
 void BuildTransport(){
  checkpoint=new Vector3(0,1,-5);Hangar(new Vector3(-24,0,-4),18,22,"VECTOR / MOTOR POOL");
  Vector3 previous=Vector3.zero;for(int i=0;i<5;i++){Road(previous,Islands[i],12);terminals.Add(Terminal(Islands[i]+Vector3.forward*2,"RELAY 0"+(i+1)));previous=Islands[i];Crate(Islands[i]+new Vector3(8,0,3),new Vector3(3,2,4));Floodlight(Islands[i]+Vector3.left*9);}
  Road(new Vector3(37,0,-15),new Vector3(37,0,135),14);for(int i=0;i<16;i++)Box("Runway threshold",new Vector3(37,.12f,-12+i*9),new Vector3(6,.025f,.3f),white,false);
  var ship=Model("Spaceship",new Vector3(37,8,80),25);flights.Add(new Flight{root=ship,center=new Vector3(37,10,65),radius=45,speed=.065f,offset=1.6f});
  Model("Artillery",new Vector3(-23,0,2),4,null,95,true);Model("Walker",new Vector3(-28,0,-9),4.3f,null,40,true);
  var patrol=Model("Police",new Vector3(-13,0,-3),2.2f,null,0,true);var motion=patrol.GetComponentInChildren<QuestModelMotion>();if(motion)motion.moving=true;
  flights.Add(new Flight{root=patrol,center=new Vector3(-13,0,4),radius=4,speed=.12f});
 }
 QuestMotor ParkVehicle(QuestMotor.Kind kind,Vector3 p){
  string id=kind==QuestMotor.Kind.Car?"Car":kind==QuestMotor.Kind.Hover?"Hovercar":kind==QuestMotor.Kind.Ship?"Spaceship":"Walker";
  var root=Group(id+" · enterable vehicle",p,actors);root.gameObject.layer=8;var graphics=Model(id,Vector3.zero,kind==QuestMotor.Kind.Ship?10:4.5f,root,0,kind==QuestMotor.Kind.Walker);
  var chassis=root.gameObject.AddComponent<QuestMotor>();chassis.Configure(kind,graphics);chassis.enabledDrive=false;chassis.brake=true;fleet.Add(chassis);
  Label(id+" / E",new Vector3(0,kind==QuestMotor.Kind.Ship?5:3,0),.035f,root);return chassis;
 }
 void MakeFoot(Vector3 p){
  foot=Group("Police · on foot",p,actors);foot.gameObject.layer=8;character=foot.gameObject.AddComponent<CharacterController>();character.height=2.1f;character.radius=.35f;character.center=Vector3.up*1.05f;character.stepOffset=.28f;
  var graphics=Model("Police",Vector3.zero,2.4f,foot,0,true);robotMotion=graphics.GetComponentInChildren<QuestModelMotion>();player=foot;motor=null;State.onFoot=true;State.vehicle="POLICE / ЖАЯУ";
 }
 void BoardOrExit(){
  if(State.phase!="play")return;
  if(motor){
   if(State.altitude>3.3f){State.feedback="Алдымен қон: R / Төмен арқылы биіктікті азайт.";Emit();return;}
   if(motor.speed>5){State.feedback="Түсу үшін көлікті тоқтат.";Emit();return;}
   var parked=motor;Vector3 exit=Vector3.zero;bool safe=false;float side=parked.kind==QuestMotor.Kind.Ship?5.5f:2.3f;
   for(int s=-1;s<=1;s+=2){var candidate=parked.transform.position+parked.transform.right*s*side+Vector3.up*3;
    if(Physics.Raycast(candidate,Vector3.down,out var hit,10,1,QueryTriggerInteraction.Ignore)){
     var ground=hit.point+Vector3.up*.15f;if(!Physics.CheckCapsule(ground+Vector3.up*.4f,ground+Vector3.up*1.8f,.36f,1,QueryTriggerInteraction.Ignore)){exit=ground;safe=true;break;}
    }
   }
   if(!safe){State.feedback="Бұл жерде түсуге орын жоқ. Ашық жерге тоқта.";Emit();return;}
   parked.input=Vector2.zero;parked.enabledDrive=false;parked.brake=true;parked.lift=0;character.enabled=false;foot.position=exit;foot.gameObject.SetActive(true);character.enabled=true;
   player=foot;motor=null;State.onFoot=true;State.vehicle="POLICE / ЖАЯУ";vertical=0;distance=9;input=Vector2.zero;firing=false;State.feedback="Техникадан түстің. Жаяу қозғалысты жалғастыр.";
  }else if(nearbyVehicle){
   if(Vector3.Distance(foot.position,nearbyVehicle.transform.position)>8){State.feedback="Техникаға жақында.";Emit();return;}
   foot.gameObject.SetActive(false);motor=nearbyVehicle;motor.enabledDrive=true;motor.brake=false;player=motor.transform;State.onFoot=false;State.vehicle=motor.kind.ToString().ToUpperInvariant();distance=motor.kind==QuestMotor.Kind.Ship?19:12;pitch=24;input=Vector2.zero;State.feedback=motor.kind==QuestMotor.Kind.Ship?"Кемеге міндің. Space/Жоғары — көтерілу, R/Төмен — қону, WASD — ұшу.":"Техникаға міндің. WASD арқылы басқар; E — тоқтап түсу.";
  }else State.feedback="Міну үшін техникаға жақында. Көк E белгісін ізде.";
  Emit();
 }
 public static int[] HackOrder(int round){return round==1?new[]{0,2,4}:round==2?new[]{0,1,2,4}:round==3?new[]{0,2,3,4}:new[]{0,1,2,3,4};}
 void BuildBlackout(){
  checkpoint=new Vector3(-12,.2f,-14);pitch=25;distance=9;
  Box("Blackout compound",new Vector3(0,-.08f,45),new Vector3(70,.2f,120),white,true,null,0,false,"Concrete");
  var points=new[]{new Vector3(-18,0,14),new Vector3(18,0,31),new Vector3(-15,0,48),new Vector3(18,0,65),new Vector3(0,0,88)};
  for(int i=0;i<5;i++){
   var p=points[i];terminals.Add(Terminal(p,"SECURITY / 0"+(i+1)));
   for(int s=-1;s<=1;s+=2){Crate(p+new Vector3(s*6,0,-5),new Vector3(4,3,2.5f));Box("Security fence",p+new Vector3(s*10,1.4f,0),new Vector3(.3f,2.8f,13),steel,true,null,.7f);}
   Box("Overhead security beam",p+new Vector3(0,5,3),new Vector3(20,.4f,.4f),steel,true,null,.7f);Floodlight(p+new Vector3(-11,0,3));
   for(int k=0;k<3;k++)Crate(p+new Vector3((k-1)*5,0,9),new Vector3(3,2.5f,2.5f));
  }
  Hangar(new Vector3(0,0,108),35,22,"BLACKOUT / NETWORK OPERATIONS");
  var ship=Model("Spaceship",new Vector3(35,12,45),25);flights.Add(new Flight{root=ship,center=new Vector3(35,14,45),radius=30,speed=.06f});
 }
 void BuildSentinel(){
  checkpoint=new Vector3(0,.5f,-13);distance=13;pitch=24;Box("Heavy landing pad",new Vector3(0,-.15f,0),new Vector3(56,.3f,56),white,true,null,.25f,false,"Concrete");
  for(int i=-5;i<=5;i++){Box("Expansion seam",new Vector3(i*5,.015f,0),new Vector3(.025f,.02f,55),dark,false);Box("Expansion seam",new Vector3(0,.015f,i*5),new Vector3(55,.02f,.025f),dark,false);}
  core=Group("Telemetry uplink",Vector3.zero,actors);Box("Armoured data core",new Vector3(0,1.9f,0),new Vector3(2.6f,3.8f,2.6f),steel,true,core,.8f,false,"Steel");
  for(int s=-1;s<=1;s+=2)Box("Server bank status",new Vector3(s*1.32f,2,0),new Vector3(.04f,2.5f,1.3f),cyan,false,core,0,true);Box("Uplink antenna",new Vector3(0,5,0),new Vector3(.14f,3,.14f),white,false,core,.8f);
  for(int s=-1;s<=1;s+=2)for(int z=-1;z<=1;z+=2){Crate(new Vector3(s*8,0,z*8),new Vector3(3.5f,2.7f,2.3f));Floodlight(new Vector3(s*25,0,z*25));}
  for(int s=-1;s<=1;s+=2){Box("Blast protection",new Vector3(s*28,1,0),new Vector3(.7f,2,56),steel,true,null,.6f,false,"Concrete");Box("Blast protection",new Vector3(0,1,s*28),new Vector3(56,2,.7f),steel,true,null,.6f,false,"Concrete");}
  Hangar(new Vector3(0,0,43),32,20,"SENTINEL / DEFENCE OPERATIONS");Model("Car",new Vector3(-9,0,38),4.5f);Model("Hovercar",new Vector3(10,1.4f,39),4.5f);Model("Police",new Vector3(17,0,39),2.2f,null,0,true);
  var ship=Model("Spaceship",new Vector3(0,12,43),27);flights.Add(new Flight{root=ship,center=new Vector3(0,14,43),radius=26,speed=.045f});
 }
 void SetupMission(){
  State.phase="play";State.feedback="";State.success=false;State.near=false;State.value=State.mask=0;input=Vector2.zero;firing=false;State.timeLeft=180;State.alarm=0;
  if(State.gameId=="binary-islands"){goal=terminals[State.round-1];State.target=Targets[State.round-1];State.prompt="RELAY 0"+State.round+" · күзетті тоқтат, дерек жеткіз";State.hint="Техникаға жақындап E бас. Көлікпен не кемемен RELAY-ге жет. Күзетті жой, тоқта, техникадан түсіп екілік кілтті енгіз. Жаяу: Space — секіру, F — ату.";State.choices=new[]{"8","4","2","1"};SpawnWave();}
  else if(State.gameId=="algorithm-trail"){goal=terminals[State.round-1];program.Clear();State.program="";State.programStep=0;State.prompt="SECURITY 0"+State.round+" · дерек арнасын аш";State.choices=new[]{"SCAN","FILTER","DECODE","ROUTE","COMMIT"};State.hint="Базаға кір, оқтан қалқалан, терминалға жаяу жақында. SCAN бірінші, COMMIT соңғы; DECODE міндетті. "+(State.round==1?"Қосымша сүзгі/маршрут қажет емес.":State.round==2?"Зақымдалған пакеттер: DECODE алдында FILTER керек.":State.round==3?"DECODE кейін ROUTE қажет; сүзгі керек емес.":"Бүлінген пакеттерді сүз, шифрын аш, маршрутта, бекіт.");SpawnWave();}
  else{goal=core;State.prompt="Толқын "+State.round+" / 5 · Uplink қорғау";State.hint="WASD — мех · F — ату · Q — 4 с қалқан. Қызыл көздеу сызығынан қаш, жәшіктерді қалқа ретінде қолдан.";SpawnWave();}Emit();
 }
 void SpawnWave(){
  foreach(var e in enemies)if(e.root)Destroy(e.root.gameObject);enemies.Clear();foreach(var shot in shots)if(shot.root)Destroy(shot.root.gameObject);shots.Clear();
  int count=State.gameId=="cyber-guard"?Mathf.Min(5,State.round+1):Mathf.Min(3,State.round+1);for(int i=0;i<count;i++){float a=i/(float)count*Mathf.PI*2+.55f;var p=State.gameId=="cyber-guard"?new Vector3(Mathf.Sin(a)*21,.1f,Mathf.Cos(a)*21):goal.position+new Vector3(i%2==0?-8:8,.1f,4+i*2);var t=Model("Artillery",p,4.4f,null,180,true);t.gameObject.layer=9;var collider=t.gameObject.AddComponent<BoxCollider>();collider.center=new Vector3(0,1.6f,0);collider.size=new Vector3(2.5f,3.1f,2.7f);var aim=t.gameObject.AddComponent<LineRenderer>();aim.positionCount=2;aim.startWidth=.035f;aim.endWidth=.07f;aim.sharedMaterial=Mat(red,0,true);aim.enabled=false;enemies.Add(new Enemy{root=t,origin=p,hp=3+State.round,timer=2.5f+i*.8f,aim=aim});}
 }
 public void QuestAction(string json){
  if(State==null)return;Command a;try{a=JsonUtility.FromJson<Command>(json);}catch{return;}if(a==null)return;
  if(a.kind=="photo"){StartCoroutine(Photo());return;}if(a.kind=="pause"){if(State.phase=="paused"){State.phase=resume;Time.timeScale=1;}else{resume=State.phase;State.phase="paused";Time.timeScale=0;input=Vector2.zero;firing=false;}Emit();return;}
  if(a.kind=="restart"){BeginSession(JsonUtility.ToJson(new Session{name=learner,gameId=State.gameId}));return;}
  if(a.kind=="orbit"){yaw+=Mathf.Clamp(a.x,-200,200)*.28f;pitch=Mathf.Clamp(pitch+Mathf.Clamp(a.y,-200,200)*.22f,8,75);return;}if(a.kind=="zoom"){distance=Mathf.Clamp(distance+a.y,5,24);return;}if(a.kind=="camera"){yaw=0;pitch=State.gameId=="algorithm-trail"?43:23;distance=12;return;}
  if(a.kind=="ready"&&State.phase=="briefing"){State.phase="play";Emit();return;}if(a.kind=="next"&&State.phase=="feedback"){if(State.round==5)Complete();else{State.round++;if(State.gameId=="algorithm-trail")checkpoint=player.position;SetupMission();}return;}if(a.kind=="retry"&&State.phase=="failed"){State.health=State.shield=100;Respawn();SetupMission();return;}
  if(a.kind=="move"){input=Vector2.ClampMagnitude(new Vector2(a.x,a.y),1);return;}if(a.kind=="step"){input=Vector2.ClampMagnitude(new Vector2(a.x,a.y),1);stepTimer=.2f;return;}
  if(a.kind=="lift"){liftInput=Mathf.Clamp(a.value,-1,1);return;}
  if(a.kind=="brake"||a.kind=="jump"){if(State.onFoot&&a.kind=="jump")jumpPressed=true;else braking=a.kind=="jump"?!braking:a.value==1;return;}if(a.kind=="fire"){firing=a.value==1;return;}if(a.kind=="pulse"){Shoot();return;}
  if(State.phase!="play"&&State.phase!="puzzle")return;
  if(a.kind=="vehicle"){BoardOrExit();return;}
  if(a.kind=="shield"&&shieldTimer<=0){shieldTime=4;shieldTimer=10;State.feedback="Қорғаныс 4 секунд белсенді";Emit();return;}
  if(a.kind=="guide"){State.feedback=State.hint;Emit();return;}
  if(State.gameId=="algorithm-trail"&&State.phase=="puzzle"){
   if(a.kind=="command"&&a.value>=0&&a.value<=4&&program.Count<8){program.Add(a.value);State.program=string.Join(" → ",program.ConvertAll(n=>State.choices[n]));Emit();return;}
   if(a.kind=="undo"&&program.Count>0){program.RemoveAt(program.Count-1);State.program=string.Join(" → ",program.ConvertAll(n=>State.choices[n]));Emit();return;}
   if(a.kind=="clear"){program.Clear();State.program="";Emit();return;}
   if(a.kind=="run"){
    var expected=HackOrder(State.round);bool valid=program.Count==expected.Length;for(int i=0;valid&&i<expected.Length;i++)valid=program[i]==expected[i];
    if(valid)Win("Алгоритм орындалды: "+State.program+". Арна ашық, дерек қауіпсіз шығарылды.");
    else{State.alarm=Mathf.Min(100,State.alarm+25);State.feedback="Операциялар реті қате. Дабыл +25. Шартты қайта оқып, ретті түзет.";if(State.alarm>=100){State.phase="failed";State.feedback="Дабыл 100%: жүйе операцияны бұғаттады. Осы миссияны қайта баста.";}Emit();}return;
   }
  }
  if(a.kind=="interact"){Interact();return;}
  if(a.kind=="close"&&State.phase=="puzzle"){State.phase="play";Emit();return;}
  if(State.gameId=="binary-islands"&&State.phase=="puzzle"){
   if(a.kind=="close"){State.phase="play";Emit();}if(a.kind=="bit"&&a.value>=0&&a.value<4){State.mask^=1<<(3-a.value);State.value=State.mask;State.feedback="";Emit();}
   if(a.kind=="check"){if(State.mask==State.target){checkpoint=Islands[State.round-1]+new Vector3(0,1,-4);Win(State.target+" = "+Convert.ToString(State.target,2).PadLeft(4,'0')+"₂. Дерек жеткізілді.");}else{State.feedback="Қосынды "+State.value+". Кілт "+State.target+" болуы керек. Биттерді түзет.";Emit();}}
  }
 }
 void Interact(){
  if(State.phase!="play")return;
  if(motor){BoardOrExit();return;}
  if(State.near&&State.gameId!="cyber-guard"){
   if(State.gameId=="binary-islands"&&enemies.Count>0){State.feedback="RELAY бұғатталған: алдымен осы аймақтағы күзет мехтерін тоқтат.";Emit();return;}
   State.phase="puzzle";program.Clear();State.program="";input=Vector2.zero;firing=false;Emit();
  }else BoardOrExit();
 }
 void Win(string message){State.correct++;State.health=Mathf.Min(100,State.health+20);State.success=true;State.phase="feedback";State.feedback=message;State.coins+=25;input=Vector2.zero;firing=false;Sfx(confirm);Emit();}
 void Complete(){State.phase="complete";State.feedback=learner+", бес миссия аяқталды. Алгоритм, дерек және тактиканы іс жүзінде қолдандың.";Emit();if(reported)return;reported=true;
  #if UNITY_WEBGL && !UNITY_EDITOR
  QuestReportResult(JsonUtility.ToJson(new Result{gameId=State.gameId,correct=State.correct}));
  #endif
 }
 void Respawn(){input=Vector2.zero;firing=false;if(motor)motor.ResetAt(checkpoint,Quaternion.identity);else{character.enabled=false;player.position=checkpoint+Vector3.up*.12f;character.enabled=true;}State.feedback="Соңғы қауіпсіз нүктеге оралдың.";}
 void Update(){
  if(State==null||!player)return;elapsed+=Time.deltaTime;fireTimer-=Time.deltaTime;shieldTime=Mathf.Max(0,shieldTime-Time.deltaTime);shieldTimer=Mathf.Max(0,shieldTimer-Time.deltaTime);
  #if UNITY_EDITOR || UNITY_STANDALONE
  if(!Application.isBatchMode){
   input=new Vector2((Input.GetKey(KeyCode.D)?1:0)-(Input.GetKey(KeyCode.A)?1:0),(Input.GetKey(KeyCode.W)?1:0)-(Input.GetKey(KeyCode.S)?1:0));
   braking=Input.GetKey(KeyCode.Space)&&motor&&motor.kind!=QuestMotor.Kind.Ship;liftInput=(Input.GetKey(KeyCode.Space)?1:0)-(Input.GetKey(KeyCode.R)?1:0);
   if(State.onFoot&&Input.GetKeyDown(KeyCode.Space))jumpPressed=true;if(Input.GetKeyDown(KeyCode.E))Interact();if(Input.GetKeyDown(KeyCode.V))QuestAction("{\"kind\":\"vehicle\"}");if(Input.GetKeyDown(KeyCode.Q))QuestAction("{\"kind\":\"shield\"}");firing=Input.GetKey(KeyCode.F);
   if(Input.GetMouseButton(1)){yaw+=Input.GetAxis("Mouse X")*3;pitch=Mathf.Clamp(pitch-Input.GetAxis("Mouse Y")*2,8,75);}distance=Mathf.Clamp(distance-Input.mouseScrollDelta.y,5,24);
  }
  #endif
  bool active=State.phase=="play";if(stepTimer>0){stepTimer-=Time.deltaTime;if(stepTimer<=0)input=Vector2.zero;}
  var worldInput=Quaternion.Euler(0,yaw,0)*new Vector3(input.x,0,input.y);
  if(motor){motor.enabledDrive=active;motor.input=motor.kind==QuestMotor.Kind.Walker?new Vector2(worldInput.x,worldInput.z):input;motor.brake=braking||!active;motor.lift=active?liftInput:0;State.speed=motor.speed;}
  else{
   if(character.isGrounded&&vertical<0)vertical=-2;if(jumpPressed&&character.isGrounded&&active)vertical=6;vertical-=18*Time.deltaTime;
   var wish=active?Vector3.ClampMagnitude(worldInput,1)*4.5f:Vector3.zero;character.Move((wish+Vector3.up*vertical)*Time.deltaTime);
   if(wish.sqrMagnitude>.01f)foot.rotation=Quaternion.Slerp(foot.rotation,Quaternion.LookRotation(wish),Time.deltaTime*12);
   if(robotMotion)robotMotion.moving=wish.sqrMagnitude>.05f;State.speed=wish.magnitude*3.6f;
  }
  jumpPressed=false;nearbyVehicle=null;float nearest=8;
  if(!motor)foreach(var vehicle in fleet){float d=Vector3.Distance(foot.position,vehicle.transform.position);if(d<nearest&&d<(vehicle.kind==QuestMotor.Kind.Ship?8:5)){nearest=d;nearbyVehicle=vehicle;}}
  State.canBoard=nearbyVehicle!=null;State.interaction=motor?"E · Техникадан түсу":nearbyVehicle?"E · "+nearbyVehicle.kind+" міну":"E · Әрекет";
  State.altitude=Physics.Raycast(player.position+Vector3.up*.2f,Vector3.down,out var floorHit,100,1,QueryTriggerInteraction.Ignore)?Mathf.Max(0,player.position.y-floorHit.point.y):player.position.y;
  if(active){
   if(firing)Shoot();Combat();UpdateShots();
   if(State.gameId!="cyber-guard"){State.timeLeft=Mathf.Max(0,State.timeLeft-Time.deltaTime);if(State.timeLeft<=0){State.phase="failed";State.feedback="Уақыт аяқталды. Келесі әрекетте техникамен жылдамырақ жетіп, тапсырманы орында.";Emit();}}
  }
  if(player.position.y<-5||Mathf.Abs(player.position.x)>150||player.position.z>230||player.position.z<-100)Respawn();
  foreach(var f in flights){float a=elapsed*f.speed+f.offset;f.root.position=f.center+new Vector3(Mathf.Sin(a)*f.radius,f.root.name=="Police"?0:Mathf.Sin(a*2)*.7f,Mathf.Cos(a)*f.radius);f.root.rotation=Quaternion.Euler(0,a*Mathf.Rad2Deg+90,f.root.name=="Spaceship"?-5:0);}
  State.playerX=player.position.x;State.playerZ=player.position.z;State.goalX=goal.position.x;State.goalZ=goal.position.z;
  State.near=Vector2.Distance(new Vector2(State.playerX,State.playerZ),new Vector2(State.goalX,State.goalZ))<6;State.yaw=Mathf.Repeat(yaw,360);State.pitch=pitch;State.distance=distance;State.ability=shieldTimer;State.protectedNow=shieldTime>0;State.enemies=enemies.Count;State.heading=heading;if((timer-=Time.deltaTime)<=0){timer=.15f;Emit();}
 }
 void LateUpdate(){if(player)UpdateCamera(false);}
 void UpdateCamera(bool snap){
  var focus=player.position+Vector3.up*(State.onFoot?1.3f:motor&&motor.kind==QuestMotor.Kind.Walker?2.4f:motor&&motor.kind==QuestMotor.Kind.Ship?2.7f:.9f);var desired=focus+Quaternion.Euler(pitch,yaw,0)*Vector3.back*distance;var delta=desired-focus;
  float limit=delta.magnitude;foreach(var hit in Physics.SphereCastAll(focus,.22f,delta.normalized,limit,1|(1<<8),QueryTriggerInteraction.Ignore))if(hit.collider.transform!=player&&!hit.collider.transform.IsChildOf(player)&&hit.distance<limit)limit=hit.distance;
  if(limit<delta.magnitude)desired=focus+delta.normalized*Mathf.Max(1,limit-.25f);view.transform.position=snap?desired:Vector3.Lerp(view.transform.position,desired,1-Mathf.Exp(-Time.deltaTime*9));view.transform.LookAt(focus);
 }
 void Shoot(){
  if(State==null||State.phase!="play"||fireTimer>0)return;fireTimer=motor&&motor.kind==QuestMotor.Kind.Ship?.5f:.3f;var from=player.position+Vector3.up*(State.onFoot?1.5f:2.3f);Enemy target=null;float closest=65;
  foreach(var e in enemies){var aim=e.root.position+Vector3.up*1.8f;float d=Vector3.Distance(aim,from);if(d<closest&&(!Physics.Linecast(from,aim,out var obstruction,1|(1<<9),QueryTriggerInteraction.Ignore)||obstruction.collider.transform==e.root)){closest=d;target=e;}}
  var to=target!=null?target.root.position+Vector3.up*1.8f:from+Quaternion.Euler(0,yaw,0)*Vector3.forward*40;MakeShot(from,(to-from).normalized*48,false,motor?(motor.kind==QuestMotor.Kind.Ship?3:2):1);Sfx(pulse);
 }
 void MakeShot(Vector3 from,Vector3 velocity,bool hostile,int damage){var t=Box(hostile?"Artillery shell":"Walker pulse",from,new Vector3(.13f,.13f,.65f),hostile?amber:cyan,false,actors,0,true);t.rotation=Quaternion.LookRotation(velocity);shots.Add(new Projectile{root=t,velocity=velocity,life=4,hostile=hostile,damage=damage});}
 void Combat(){
  State.ai="PATROL → AIM → FIRE → RELOAD";foreach(var e in enemies){if(Vector3.Distance(e.root.position,player.position)>48&&State.gameId!="cyber-guard"){e.aim.enabled=false;continue;}e.timer-=Time.deltaTime;e.root.LookAt(new Vector3(player.position.x,e.root.position.y,player.position.z));
   if(e.phase==0){e.root.position=Vector3.Lerp(e.root.position,e.origin+new Vector3(Mathf.Sin(elapsed*.4f+e.origin.x)*2,0,0),Time.deltaTime*.5f);if(e.timer<=0){e.phase=1;e.timer=1.3f;e.aim.enabled=true;}}
   else if(e.phase==1){e.aim.SetPosition(0,e.root.position+Vector3.up*2.3f);e.aim.SetPosition(1,player.position+Vector3.up*1.8f);if(e.timer<=0){var from=e.root.position+Vector3.up*2.3f;var target=State.gameId=="cyber-guard"&&State.round>=3&&enemies.IndexOf(e)%2==0?Vector3.up*1.6f:player.position+Vector3.up*1.8f;MakeShot(from,(target-from).normalized*(12+State.round),true,12);e.phase=2;e.timer=2.1f;e.aim.enabled=false;}}
   else if(e.timer<=0){e.phase=0;e.timer=1.6f;}}
  if(State.health<=0||State.shield<=0){State.phase="failed";State.feedback=State.health<=0?"Мех зақымданды. AIM сызығын бақылап, қалқанды уақытында қос.":"Uplink зақымданды. Ядроға оқ ататын мехтерді бірінші тоқтат.";input=Vector2.zero;firing=false;Emit();}
 }
 void UpdateShots(){
  for(int i=shots.Count-1;i>=0;i--){var shot=shots[i];if(!shot.root){shots.RemoveAt(i);continue;}var displacement=shot.velocity*Time.deltaTime;bool remove=false;int layers=shot.hostile?(1|(1<<8)):(1|(1<<9));
   if(Physics.SphereCast(shot.root.position,.12f,displacement.normalized,out var hit,displacement.magnitude,layers,QueryTriggerInteraction.Ignore)){
    remove=true;Impact(hit.point,shot.hostile?amber:cyan);
    if(shot.hostile){if(hit.collider.transform==player&&shieldTime<=0){State.health=Mathf.Max(0,State.health-shot.damage);Sfx(hitTone);}else if(core&&hit.collider.transform.IsChildOf(core))State.shield=Mathf.Max(0,State.shield-shot.damage);}
    else for(int j=enemies.Count-1;j>=0;j--)if(hit.collider.transform==enemies[j].root){var e=enemies[j];e.hp-=shot.damage;if(e.hp<=0){Impact(e.root.position+Vector3.up*2,amber);Destroy(e.root.gameObject);enemies.RemoveAt(j);State.coins+=10;if(enemies.Count==0){if(State.gameId=="cyber-guard")Win("Толқын тоқтатылды. Нысаналар нақты снаряд соққысымен жойылды; Uplink сақталды.");else State.feedback="Күзет тоқтатылды. Терминалға жаяу жақындап, E бас.";}}break;}
   }
   shot.root.position+=displacement;shot.life-=Time.deltaTime;if(remove||shot.life<=0){Destroy(shot.root.gameObject);shots.RemoveAt(i);}
  }
 }
 void Impact(Vector3 p,Color c){var t=Box("Impact flash",p,Vector3.one*.35f,c,false,actors,0,true);Destroy(t.gameObject,.16f);}
 AudioClip Tone(float frequency,float duration){int n=(int)(22050*duration);var samples=new float[n];for(int i=0;i<n;i++){float t=i/22050f;samples[i]=Mathf.Sin(t*frequency*(1+t)*Mathf.PI*2)*Mathf.Pow(1-t/duration,2)*.4f;}var clip=AudioClip.Create("Frontier sound",n,1,22050,false);clip.SetData(samples,0);return clip;}
 void Sfx(AudioClip clip){if(audioSource&&clip)audioSource.PlayOneShot(clip);}
 IEnumerator Photo(){yield return new WaitForEndOfFrame();CapturePhoto(null);}
 public void CapturePhoto(string path){
  var rt=RenderTexture.GetTemporary(1920,1080,24);var previous=RenderTexture.active;var old=view.targetTexture;float ratio=view.aspect;Texture2D image=null;
  try{view.targetTexture=rt;view.aspect=16f/9;view.Render();RenderTexture.active=rt;image=new Texture2D(1920,1080,TextureFormat.RGB24,false);image.ReadPixels(new Rect(0,0,1920,1080),0,0);image.Apply();var bytes=image.EncodeToPNG();
   #if UNITY_WEBGL && !UNITY_EDITOR
   QuestReportPhoto(Convert.ToBase64String(bytes));
   #else
   System.IO.File.WriteAllBytes(path??System.IO.Path.Combine(Application.persistentDataPath,"Frontier-"+State.gameId+".png"),bytes);
   #endif
  }finally{view.targetTexture=old;view.aspect=ratio;RenderTexture.active=previous;RenderTexture.ReleaseTemporary(rt);if(image)Destroy(image);}
 }
 void Emit(){
  #if UNITY_WEBGL && !UNITY_EDITOR
  QuestReportState(JsonUtility.ToJson(State));
  #endif
 }
 void OnGUI(){
  #if UNITY_EDITOR || UNITY_STANDALONE
  if(State==null)return;float scale=Mathf.Max(.65f,Screen.width/1440f);GUI.matrix=Matrix4x4.Scale(Vector3.one*scale);float w=Screen.width/scale,h=Screen.height/scale;
  var label=new GUIStyle(GUI.skin.label){font=font,fontSize=17,wordWrap=true};var small=new GUIStyle(label){fontSize=13};var button=new GUIStyle(GUI.skin.button){font=font,fontSize=15};GUI.color=new Color(.85f,.93f,1);
  GUI.Box(new Rect(18,18,w-36,85),"");for(int i=0;i<3;i++)if(GUI.Button(new Rect(30+i*230,28,220,40),new[]{"VECTOR / Конвой","BLACKOUT / Ену","SENTINEL / Қорғаныс"}[i],button))BeginSession(JsonUtility.ToJson(new Session{name=learner,gameId=new[]{"binary-islands","algorithm-trail","cyber-guard"}[i]}));
  if(GUI.Button(new Rect(w-150,28,120,40),State.phase=="paused"?"Жалғастыру":"Кідірту",button))QuestAction("{\"kind\":\"pause\"}");
  GUI.Label(new Rect(32,73,w-64,25),"WASD / қозғалыс · E / міну, түсу, терминал · F / ату · Q / қалқан · Space / секіру, тежегіш, көтерілу · R / қону · Оң тінтуір / 360°",small);
  GUI.Box(new Rect(18,115,300,110),"");GUI.Label(new Rect(30,123,275,95),State.vehicle+" · "+Mathf.RoundToInt(State.speed)+" км/сағ\nМех/робот: "+State.health+"%  · Uplink: "+State.shield+"%\nКүзет: "+enemies.Count+"  · Дабыл: "+State.alarm+"%\nБиіктік: "+Mathf.RoundToInt(State.altitude)+" м  · Уақыт: "+Mathf.CeilToInt(State.timeLeft)+" с",small);
  GUI.Box(new Rect(18,h-160,w-36,142),"");GUI.Label(new Rect(34,h-150,w-65,28),State.prompt+" · "+State.correct+"/5",label);GUI.Label(new Rect(34,h-120,w-65,45),State.feedback!=""?State.feedback:State.hint,small);
  if(State.phase=="briefing"){if(GUI.Button(new Rect(34,h-65,240,36),"Операцияны бастау",button))QuestAction("{\"kind\":\"ready\"}");}
  else if(State.phase=="paused"){if(GUI.Button(new Rect(34,h-65,240,36),"Жалғастыру",button))QuestAction("{\"kind\":\"pause\"}");}
  else if(State.phase=="feedback"||State.phase=="complete"){if(GUI.Button(new Rect(34,h-65,240,36),State.phase=="complete"?"Қайта бастау":"Келесі миссия",button))QuestAction(State.phase=="complete"?"{\"kind\":\"restart\"}":"{\"kind\":\"next\"}");}
  else if(State.phase=="failed"){if(GUI.Button(new Rect(34,h-65,240,36),"Миссияны қайталау",button))QuestAction("{\"kind\":\"retry\"}");}
  else if(State.phase=="puzzle"&&State.gameId=="binary-islands"){
   for(int i=0;i<4;i++)if(GUI.Button(new Rect(34+i*94,h-65,86,36),State.choices[i]+" : "+((State.mask&(1<<(3-i)))!=0?"1":"0"),button))QuestAction(JsonUtility.ToJson(new Command{kind="bit",value=i}));
   if(GUI.Button(new Rect(420,h-65,200,36),State.value+" → Тексеру",button))QuestAction("{\"kind\":\"check\"}");
  }else if(State.phase=="puzzle"&&State.gameId=="algorithm-trail"){
   GUI.Box(new Rect(w/2-350,240,700,170),"");GUI.Label(new Rect(w/2-330,250,660,70),State.hint+"\n"+State.program,small);
   for(int i=0;i<5;i++)if(GUI.Button(new Rect(w/2-330+i*131,330,123,36),State.choices[i],button))QuestAction(JsonUtility.ToJson(new Command{kind="command",value=i}));
   if(GUI.Button(new Rect(34,h-65,200,36),"Алгоритмді орындау",button))QuestAction("{\"kind\":\"run\"}");if(GUI.Button(new Rect(250,h-65,170,36),"Тазалау",button))QuestAction("{\"kind\":\"clear\"}");
  }else if(State.phase=="play"){
   if(GUI.Button(new Rect(34,h-65,270,36),State.interaction,button))Interact();
   if(GUI.Button(new Rect(320,h-65,170,36),"Q · Қалқан",button))QuestAction("{\"kind\":\"shield\"}");
   if(GUI.Button(new Rect(505,h-65,170,36),"F · Импульс",button))Shoot();
  }
  #endif
 }
 void OnDestroy(){Time.timeScale=1;foreach(var m in materials.Values)if(m)Destroy(m);}
}
