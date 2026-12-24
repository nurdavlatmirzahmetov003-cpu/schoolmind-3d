Shader "Quest/GradientSky" {
 Properties { _Top("Zenith",Color)=(.2,.5,.9,1) _Horizon("Horizon",Color)=(.8,.94,1,1) }
 SubShader { Tags {"Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox"} Cull Off ZWrite Off
 Pass { CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 float4 _Top,_Horizon;
 struct v2f {float4 pos:SV_POSITION;float3 direction:TEXCOORD0;};
 v2f vert(float4 v:POSITION){v2f o;o.pos=UnityObjectToClipPos(v);o.direction=v.xyz;return o;}
 fixed4 frag(v2f i):SV_Target {float h=saturate(normalize(i.direction).y);return lerp(_Horizon,_Top,pow(h,.6));}
 ENDCG }
 } FallBack Off
}
