Shader "Quest/Flat" {
 Properties { _Color ("Color", Color) = (1,1,1,1) }
 SubShader { Tags { "RenderType"="Opaque" } Pass {
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 fixed4 _Color;
 struct v2f { float4 pos:SV_POSITION; float light:TEXCOORD0; };
 v2f vert(appdata_base v) { v2f o; o.pos=UnityObjectToClipPos(v.vertex); o.light=.72+.28*max(0,dot(UnityObjectToWorldNormal(v.normal),normalize(float3(-.4,.8,-.6)))); return o; }
 fixed4 frag(v2f i):SV_Target { return fixed4(_Color.rgb*i.light,1); }
 ENDCG
 } }
}
