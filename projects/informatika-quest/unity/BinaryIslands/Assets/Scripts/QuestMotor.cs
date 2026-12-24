using UnityEngine;

// Forces run at the fixed physics timestep. Render rate never changes acceleration.
public sealed class QuestMotor : MonoBehaviour {
 public enum Kind {Car,Hover,Walker,Ship}
 public Kind kind;public Vector2 input;public bool brake,enabledDrive=true;
 public float speed,lift;public int groundContacts; public Rigidbody Body{get;private set;}float altitude=1.7f;
 WheelCollider[] wheels;Transform art;float steering;QuestModelMotion motion;
 readonly Transform[] wheelArt=new Transform[4];readonly Quaternion[] wheelBind=new Quaternion[4];
 public void Configure(Kind type,Transform graphics){
  kind=type;art=graphics;motion=art.GetComponentInChildren<QuestModelMotion>();
  Body=gameObject.AddComponent<Rigidbody>();Body.mass=type==Kind.Car?1250:type==Kind.Hover?1500:4200;
  Body.interpolation=RigidbodyInterpolation.Interpolate;Body.collisionDetectionMode=CollisionDetectionMode.ContinuousDynamic;
  Body.centerOfMass=new Vector3(0,type==Kind.Car?.38f:1,0);Body.maxAngularVelocity=3;
  var collider=gameObject.AddComponent<BoxCollider>();collider.center=new Vector3(0,type==Kind.Ship?2.5f:type==Kind.Walker?1.8f:.9f,0);collider.size=type==Kind.Ship?new Vector3(9,4.5f,9):type==Kind.Walker?new Vector3(1.5f,3.5f,1.8f):new Vector3(1.8f,.95f,3.8f);
  collider.material=new PhysicsMaterial("Chassis contact"){dynamicFriction=.12f,staticFriction=.18f,frictionCombine=PhysicsMaterialCombine.Minimum};
  if(type==Kind.Walker)Body.constraints=RigidbodyConstraints.FreezeRotationX|RigidbodyConstraints.FreezeRotationZ;
  if(type==Kind.Car){
   wheels=new WheelCollider[4];
   for(int i=0;i<4;i++){
    var w=new GameObject("Suspension "+i);w.transform.SetParent(transform,false);
    w.transform.localPosition=new Vector3(i%2==0?-.83f:.83f,.52f,i<2?1.3f:-1.3f);
    var c=w.AddComponent<WheelCollider>();c.radius=.39f;c.mass=28;c.suspensionDistance=.28f;
    var spring=c.suspensionSpring;spring.spring=36000;spring.damper=4600;spring.targetPosition=.5f;c.suspensionSpring=spring;
    var friction=c.sidewaysFriction;friction.stiffness=1.5f;c.sidewaysFriction=friction;wheels[i]=c;
   }
   var groups=new System.Collections.Generic.List<Transform>[4];for(int i=0;i<4;i++)groups[i]=new System.Collections.Generic.List<Transform>();
   // The supplied model puts several tires under the same named node. Group actual meshes spatially.
   foreach(var renderer in art.GetComponentsInChildren<MeshRenderer>()){
    var name=renderer.name.ToLowerInvariant();if(!name.Contains("tire")&&!name.Contains("rims"))continue;
    var p=transform.InverseTransformPoint(renderer.bounds.center);int index=(p.z>0?0:2)+(p.x>0?1:0);groups[index].Add(renderer.transform);
   }
   for(int i=0;i<4;i++)if(groups[i].Count>0){
    Vector3 center=Vector3.zero;foreach(var part in groups[i])center+=part.GetComponent<Renderer>().bounds.center;center/=groups[i].Count;
    var pivot=new GameObject("Visual wheel axle "+i).transform;pivot.SetParent(transform,true);pivot.SetPositionAndRotation(center,transform.rotation);
    foreach(var part in groups[i])part.SetParent(pivot,true);wheelArt[i]=pivot;wheelBind[i]=Quaternion.identity;
   }
  }
 }
 void LateUpdate(){if(wheels==null)return;for(int i=0;i<4;i++)if(wheelArt[i]){wheels[i].GetWorldPose(out var p,out var r);wheelArt[i].SetPositionAndRotation(p,r*wheelBind[i]);}}
 void FixedUpdate(){if(!Body)return;var controls=enabledDrive?input:Vector2.zero;speed=Body.linearVelocity.magnitude*3.6f;groundContacts=0;
  if(kind==Kind.Car){
   steering=Mathf.MoveTowards(steering,controls.x*30,Time.fixedDeltaTime*100);
   for(int i=0;i<4;i++){
    var w=wheels[i];if(w.isGrounded)groundContacts++;w.steerAngle=i<2?steering:0;
    float direction=Vector3.Dot(Body.linearVelocity,transform.forward);
    bool reversing=controls.y*direction<-.9f;
    w.motorTorque=brake||reversing||speed>100?0:controls.y*1100;
    w.brakeTorque=brake||reversing?2800:Mathf.Abs(controls.y)<.05f?180:0;
   }
   Body.AddForce(-transform.up*Body.linearVelocity.sqrMagnitude*12);
  }else if(kind==Kind.Hover){
   for(int i=0;i<4;i++){
    var p=transform.TransformPoint(new Vector3(i%2==0?-.8f:.8f,.3f,i<2?1.3f:-1.3f));
    if(Physics.Raycast(p,Vector3.down,out var hit,3,1<<0,QueryTriggerInteraction.Ignore)){
     groundContacts++;float vertical=Body.GetPointVelocity(p).y;
     float force=Mathf.Max(0,(1.5f-hit.distance)*22000-vertical*3800+Body.mass*9.81f/4);
     Body.AddForceAtPosition(Vector3.up*force,p);
    }
   }
   Body.AddForce(transform.forward*controls.y*14500);Body.AddTorque(Vector3.up*controls.x*6000);
   var v=transform.InverseTransformDirection(Body.linearVelocity);v.x*=.92f;v.z*=brake?.88f:.994f;Body.linearVelocity=transform.TransformDirection(v);
   var correction=Vector3.Cross(transform.up,Vector3.up)*14000-Body.angularVelocity*2400;correction.y=0;Body.AddTorque(correction);
  }else if(kind==Kind.Ship){
   if(enabledDrive)altitude=Mathf.Clamp(altitude+lift*Time.fixedDeltaTime*7,1.7f,45);
   float floor=0;if(Physics.Raycast(transform.position+Vector3.up,Vector3.down,out var hit,100,1,QueryTriggerInteraction.Ignore))floor=hit.point.y;
   float target=Mathf.Max(altitude,floor+1.7f);float force=(target-Body.position.y)*5-Body.linearVelocity.y*3+9.81f;
   Body.AddForce(Vector3.up*force,ForceMode.Acceleration);
   Body.AddForce(transform.forward*controls.y*13,ForceMode.Acceleration);
   Body.AddTorque(Vector3.up*controls.x*4,ForceMode.Acceleration);
   var velocity=transform.InverseTransformDirection(Body.linearVelocity);velocity.x*=.94f;velocity.z*=brake?.88f:.985f;Body.linearVelocity=transform.TransformDirection(velocity);
   var correction=Vector3.Cross(transform.up,Vector3.up)*14-Body.angularVelocity*3;correction.y=0;Body.AddTorque(correction,ForceMode.Acceleration);
   groundContacts=Body.position.y-floor<3?1:0;
  }else{
   var desired=new Vector3(controls.x,0,controls.y)*5;
   var change=desired-new Vector3(Body.linearVelocity.x,0,Body.linearVelocity.z);
   Body.AddForce(Vector3.ClampMagnitude(change,12)*Body.mass*3);
   if(Physics.Raycast(transform.position+Vector3.up*.25f,Vector3.down,.6f,1))groundContacts=1;
   if(desired.sqrMagnitude>.05f)Body.MoveRotation(Quaternion.Slerp(Body.rotation,Quaternion.LookRotation(desired),Time.fixedDeltaTime*6));
  }
  if(motion)motion.moving=speed>1;
 }
 public void ResetAt(Vector3 position,Quaternion rotation){Body.position=position;Body.rotation=rotation;Body.linearVelocity=Vector3.zero;Body.angularVelocity=Vector3.zero;input=Vector2.zero;}
}
