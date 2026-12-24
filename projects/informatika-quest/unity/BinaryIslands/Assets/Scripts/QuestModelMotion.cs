using UnityEngine;

// Imported glTF clips are sampled in place; gameplay owns the physics root.
public sealed class QuestModelMotion : MonoBehaviour {
 public string resource; public float rate=1; public bool moving,always;
 AnimationClip clip; float clock; Vector3 anchor; Quaternion orientation;
 void Start(){
  foreach(var a in GetComponentsInChildren<Animator>())a.enabled=false;
  foreach(var a in GetComponentsInChildren<Animation>())a.enabled=false;
  foreach(var c in Resources.LoadAll<AnimationClip>(resource))if(c.length>.1f){clip=c;break;}
  anchor=transform.localPosition;orientation=transform.localRotation;
 }
 void LateUpdate(){if(!clip)return;if(moving||always)clock+=Time.deltaTime*rate;
  clip.SampleAnimation(gameObject,Mathf.Repeat(clock,clip.length));
  transform.localPosition=anchor;transform.localRotation=orientation;
 }
}
