Shader "Quest/Water" {
 Properties { _Color("Ocean",Color)=(.08,.5,.62,1) }
 SubShader { Tags {"RenderType"="Opaque"} Pass { CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #pragma multi_compile_fog
 #include "UnityCG.cginc"
 float4 _Color;
 struct v2f{float4 pos:SV_POSITION;float3 world:TEXCOORD0;UNITY_FOG_COORDS(1)};
 v2f vert(float4 v:POSITION){v2f o;o.world=mul(unity_ObjectToWorld,v).xyz;o.pos=UnityObjectToClipPos(v);UNITY_TRANSFER_FOG(o,o.pos);return o;}
 fixed4 frag(v2f i):SV_Target{float wave=sin(i.world.x*1.9+_Time.y*.8)*sin(i.world.z*1.1-_Time.y*.6);float shimmer=pow(saturate(sin(i.world.x*.6+i.world.z*.4+_Time.y*.4)*.5+.5),22);fixed4 col=_Color+wave*.024+shimmer*.055;UNITY_APPLY_FOG(i.fogCoord,col);return col;}
 ENDCG } } FallBack Off
}
