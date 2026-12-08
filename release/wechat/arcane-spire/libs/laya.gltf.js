(function(K,n){"use strict";var ve=`#if !defined(glTFMetallicRoughness_lib)
#define glTFMetallicRoughness_lib
#include "ShadingFrag.glsl";
#include "PBRFrag.glsl";
struct SurfaceInputs{vec3 diffuseColor;float alpha;float alphaTest;float metallic;float roughness;float occlusion;vec3 emissionColor;vec3 normalTS;float specular;float specularFactor;vec3 specularColor;
#ifdef CLEARCOAT
float clearCoat;float clearCoatRoughness;
#ifdef CLEARCOAT_NORMAL
vec3 clearCoatNormalTS;
#endif
#endif
#ifdef ANISOTROPIC
float anisotropy;vec2 anisotropyDirection;
#endif
#ifdef IOR
float ior;
#endif
#ifdef IRIDESCENCE
float iridescence;float iridescenceIor;float iridescenceThickness;
#endif
#ifdef SHEEN
vec3 sheenColor;float sheenRoughness;
#endif
#ifdef TRANSMISSION
float transmission;
#endif
#ifdef THICKNESS
float thickness;vec3 attenuationColor;float attenuationDistance;
#endif
};void initSurface(inout Surface surface,const in SurfaceInputs inputs,const in PixelParams pixel){surface.alpha=inputs.alpha;surface.normalTS=inputs.normalTS;vec3 baseColor=inputs.diffuseColor;float metallic=inputs.metallic;float perceptualRoughness=inputs.roughness;
#ifdef IOR
float ior=inputs.ior;surface.ior=ior;vec3 f0=vec3(dielectricIorToF0(ior));
#else
vec3 f0=vec3(dielectricSpecularToF0(inputs.specular));surface.ior=dielectricF0ToIor(f0.x);
#endif
f0*=inputs.specularFactor*inputs.specularColor;surface.perceptualRoughness=max(perceptualRoughness,MIN_PERCEPTUAL_ROUGHNESS);surface.roughness=surface.perceptualRoughness*surface.perceptualRoughness;surface.diffuseColor=computeDiffuse(baseColor,metallic);surface.f0=computeF0(f0,baseColor,metallic);surface.f90=computeF90(surface.f0);surface.occlusion=inputs.occlusion;
#ifdef EMISSION
surface.emissionColor=inputs.emissionColor;
#endif
#ifdef IRIDESCENCE
surface.iridescence=inputs.iridescence;surface.iridescenceIor=inputs.iridescenceIor;surface.iridescenceThickness=inputs.iridescenceThickness;
#endif
#ifdef SHEEN
surface.sheenColor=inputs.sheenColor;surface.sheenPerceptualRoughness=max(inputs.sheenRoughness,MIN_PERCEPTUAL_ROUGHNESS);surface.sheenRoughness=pow2(surface.sheenPerceptualRoughness);
#endif
#ifdef CLEARCOAT
surface.clearCoat=inputs.clearCoat;surface.clearCoatPerceptualRoughness=clamp(inputs.clearCoatRoughness,MIN_PERCEPTUAL_ROUGHNESS,1.0);surface.clearCoatRoughness=surface.clearCoatPerceptualRoughness*surface.clearCoatPerceptualRoughness;
#ifdef CLEARCOAT_NORMAL
surface.clearCoatNormalTS=inputs.clearCoatNormalTS;
#endif
#endif
#ifdef ANISOTROPIC
surface.anisotropy=inputs.anisotropy;surface.anisotropyDirection=inputs.anisotropyDirection;
#endif
#ifdef TRANSMISSION
surface.transmission=inputs.transmission;
#endif
#ifdef THICKNESS
surface.thickness=inputs.thickness;surface.attenuationColor=inputs.attenuationColor;surface.attenuationDistance=inputs.attenuationDistance;
#endif
}vec4 glTFMetallicRoughness(const in SurfaceInputs inputs,in PixelParams pixel){
#ifdef ALPHATEST
if(inputs.alpha<inputs.alphaTest){discard;}
#endif
Surface surface;initSurface(surface,inputs,pixel);PixelInfo info;getPixelInfo(info,pixel,surface);vec3 surfaceColor=vec3(0.0);surfaceColor+=PBRLighting(surface,info);return vec4(surfaceColor,surface.alpha);}
#endif
`,Ee=`#define SHADER_NAME glTFPBRVS
#include "Math.glsl";
#include "Scene.glsl";
#include "SceneFogInput.glsl";
#include "Camera.glsl";
#include "Sprite3DVertex.glsl";
#include "VertexCommon.glsl";
#include "PBRVertex.glsl";
void main(){Vertex vertex;getVertexParams(vertex);PixelParams pixel;initPixelParams(pixel,vertex);gl_Position=getPositionCS(pixel.positionWS);gl_Position=remapPositionZ(gl_Position);
#ifdef FOG
FogHandle(gl_Position.z);
#endif
}`,Ne=`#define SHADER_NAME glTFPBRFS
#include "Color.glsl";
#include "Scene.glsl";
#include "SceneFog.glsl";
#include "Camera.glsl";
#include "Sprite3DFrag.glsl";
#include "glTFMetallicRoughness.glsl";
void initSurfaceInputs(inout SurfaceInputs inputs,const in PixelParams pixel){vec2 uv=vec2(0.0);
#ifdef UV
uv=pixel.uv0;
#endif
inputs.alphaTest=u_AlphaTestValue;inputs.diffuseColor=u_BaseColorFactor.xyz;inputs.alpha=u_BaseColorFactor.w;
#ifdef COLOR
#ifdef ENABLEVERTEXCOLOR
inputs.diffuseColor*=pixel.vertexColor.xyz;inputs.alpha*=pixel.vertexColor.a;
#endif
#endif
#ifdef BASECOLORMAP
vec2 baseColorUV=uv;
#ifdef BASECOLORMAP_TRANSFORM
baseColorUV=(u_BaseColorMapTransform*vec3(baseColorUV,1.0)).xy;
#endif
vec4 baseColorSampler=texture2D(u_BaseColorTexture,baseColorUV);
#ifdef Gamma_u_BaseColorTexture
baseColorSampler=gammaToLinear(baseColorSampler);
#endif
inputs.diffuseColor*=baseColorSampler.rgb;inputs.alpha*=baseColorSampler.a;
#endif
inputs.specular=u_Specular;inputs.specularFactor=1.0;inputs.specularColor=vec3(1.0);inputs.specularFactor=u_SpecularFactor;
#ifdef SPECULARFACTORMAP
vec2 specularFactorUV=uv;
#ifdef SPECULARFACTORMAP_TRANSFORM
specularFactorUV=(u_SpecularFactorMapTransfrom*specularFactorUV).xy;
#endif
vec4 specularFactorSampler=texture2D(u_SpecularFactorTexture,specularFactorUV);inputs.specularFactor*=specularFactorSampler.a;
#endif
inputs.specularColor=u_SpecularColorFactor;
#ifdef SPECULARCOLORMAP
vec2 specularColorUV=uv;
#ifdef SPECULARFACTORMAP_TRANSFORM
specularColorUV=(u_SpecularColorMapTransform*specularColorUV).xy;
#endif
vec4 specularColorSampler=texture2D(u_SpecularColorTexture,specularColorUV);
#ifdef Gamma_u_SpecularColorTexture
specularColorSampler=gammaToLinear(specularColorSampler);
#endif
inputs.specularColor*=specularColorSampler.rgb;
#endif
inputs.metallic=u_MetallicFactor;float roughness=u_RoughnessFactor;
#ifdef METALLICROUGHNESSMAP
vec2 metallicUV=uv;
#ifdef METALLICROUGHNESSMAP_TRANSFORM
metallicUV=(u_MetallicRoughnessMapTransform*vec3(metallicUV,1.0)).xy;
#endif METALLICROUGHNESSMAP_TRANSFORM
vec4 metallicRoughnessSampler=texture2D(u_MetallicRoughnessTexture,metallicUV);inputs.metallic*=metallicRoughnessSampler.b;roughness*=metallicRoughnessSampler.g;
#endif
inputs.roughness=roughness;float occlusion=1.0;
#ifdef OCCLUSIONMAP
vec2 occlusionUV=uv;
#ifdef OCCLUSIONMAP_TRANSFORM
occlusionUV=(u_OcclusionMapTransform*vec3(occlusionUV,1.0)).xy;
#endif
vec4 occlusionSampler=texture2D(u_OcclusionTexture,occlusionUV);
#ifdef Gamma_u_OcclusionTexture
occlusionSampler=gammaToLinear(occlusionSampler);
#endif
occlusion=occlusionSampler.r;
#endif
inputs.occlusion=(1.0-u_OcclusionStrength)+occlusion*u_OcclusionStrength;inputs.emissionColor=u_EmissionFactor*u_EmissionStrength;
#ifdef EMISSIONMAP
vec2 emissionUV=uv;
#ifdef EMISSIONMAP_TRANSFORM
emissionUV=(u_EmissionMapTransform*vec3(emissionUV,1.0)).xy;
#endif
vec4 emissionSampler=texture2D(u_EmissionTexture,emissionUV);
#ifdef Gamma_u_EmissionTexture
emissionSampler=gammaToLinear(emissionSampler);
#endif
inputs.emissionColor*=emissionSampler.rgb;
#endif
inputs.normalTS=vec3(0.0,0.0,1.0);
#ifdef NORMALMAP
vec2 normalUV=uv;
#ifdef NORMALMAP_TRANSFORM
normalUV=(u_NormalMapTransform*vec3(normalUV,1.0)).xy;
#endif
vec3 normalSampler=texture2D(u_NormalTexture,normalUV).xyz;normalSampler=normalize(normalSampler*2.0-1.0);normalSampler.y*=-1.0;inputs.normalTS=normalScale(normalSampler,u_NormalScale);
#endif
#ifdef IOR
inputs.ior=u_Ior;
#endif
#ifdef IRIDESCENCE
float iridescenceFactor=u_IridescenceFactor;
#ifdef IRIDESCENCEMAP
vec2 iridescenceUV=uv;
#ifdef IRIDESCENCEMAP_TRANSFORM
iridescenceUV=(u_IridescenceMapTransform*vec3(iridescenceUV,1.0)).xy;
#endif
vec4 iridescenceSampler=texture2D(u_IridescenceTexture,iridescenceUV);iridescenceFactor*=iridescenceSampler.r;
#endif
float iridescenceThickness=u_IridescenceThicknessMaximum;
#ifdef IRIDESCENCE_THICKNESSMAP
vec2 iridescenceThicknessUV=uv;
#ifdef IRIDESCENCE_THICKNESSMAP_TRANSFORM
iridescenceThicknessUV=(u_IridescenceThicknessMapTransform,vec3(iridescenceThicknessUV,1.0)).xy;
#endif
vec4 iridescenceThicknessSampler=texture2D(u_IridescenceThicknessTexture,iridescenceThicknessUV);iridescenceThickness=mix(u_IridescenceThicknessMinimum,u_IridescenceThicknessMaximum,iridescenceThicknessSampler.g);
#endif
inputs.iridescence=iridescenceFactor;inputs.iridescenceIor=u_IridescenceIor;inputs.iridescenceThickness=iridescenceThickness;
#endif
#ifdef SHEEN
vec3 sheenColor=u_SheenColorFactor;
#ifdef SHEENCOLORMAP
vec2 sheenColorUV=uv;
#ifdef SHEENCOLORMAP_TRANSFORM
sheenColorUV=(u_SheenColorMapTransform*vec3(sheenColorUV,1.0)).xy;
#endif
vec4 sheenColorSampler=texture2D(u_SheenColorTexture,sheenColorUV);
#ifdef Gamma_u_SheenColorFactor
sheenColorSampler=gammaToLinear(sheenColorSampler);
#endif
sheenColor*=sheenColorSampler.rgb;
#endif
float sheenRoughness=u_SheenRoughness;
#ifdef SHEEN_ROUGHNESSMAP
vec2 sheenRoughnessUV=uv;
#ifdef SHEEN_ROUGHNESSMAP_TRANSFORM
sheenRoughnessUV=(u_SheenRoughnessMapTransform*vec3(sheenRoughnessUV,1.0)).xy;
#endif
vec4 sheenRoughnessSampler=texture2D(u_SheenRoughnessTexture,sheenRoughnessUV);sheenRoughness*=sheenRoughnessSampler.a;
#endif
inputs.sheenColor=sheenColor;inputs.sheenRoughness=sheenRoughness;
#endif
#ifdef CLEARCOAT
inputs.clearCoat=u_ClearCoatFactor;inputs.clearCoatRoughness=u_ClearCoatRoughness;
#ifdef CLEARCOATMAP
vec2 clearCoatUV=uv;
#ifdef CLEARCOATMAP_TRANSFORM
clearCoatUV=(u_ClearCoatMapTransform*vec3(clearCoatUV,1.0)).xy;
#endif
vec4 clearCoatSampler=texture2D(u_ClearCoatTexture,clearCoatUV);inputs.clearCoat*=clearCoatSampler.r;
#endif
#ifdef CLEARCOAT_ROUGHNESSMAP
vec2 clearCoatRoughnessUV=uv;
#ifdef CLEARCOAT_ROUGHNESSMAP_TRANSFORM
clearCoatRoughnessUV=(u_ClearCoatRoughnessMapTransform*vec3(uv,1.0)).xy;
#endif
vec4 clearcoatSampleRoughness=texture2D(u_ClearCoatRoughnessTexture,clearCoatRoughnessUV);inputs.clearCoatRoughness*=clearcoatSampleRoughness.g;
#endif
#ifdef CLEARCOAT_NORMAL
vec2 clearCoatNormalUV=uv;
#ifdef CLEARCOAT_NORMALMAP_TRANSFORM
clearCoatNormalUV=(u_ClearCoatNormalMapTransform*vec3(clearCoatNormalUV,1.0)).xy;
#endif
vec3 clearCoatNormalSampler=texture2D(u_ClearCoatNormalTexture,clearCoatNormalUV).rgb;clearCoatNormalSampler=normalize(clearCoatNormalSampler*2.0-1.0);clearCoatNormalSampler.y*=-1.0;inputs.clearCoatNormalTS=normalScale(clearCoatNormalSampler,u_ClearCoatNormalScale);
#endif
#endif
#ifdef ANISOTROPIC
inputs.anisotropy=u_AnisotropyStrength;vec2 direction=vec2(1.0,0.0);
#ifdef ANISOTROPYMAP
vec2 anisotropyUV=uv;
#ifdef ANISOTROPYMAP_TRANSFORM
anisotropyUV=(u_AnisotropyMapTransform*vec3(anisotropyUV,1.0)).xy;
#endif
vec3 anisotropySampler=texture2D(u_AnisotropyTexture,anisotropyUV).rgb;inputs.anisotropy*=anisotropySampler.b;direction=anisotropySampler.xy*2.0-1.0;
#endif
vec2 anisotropyRotation=vec2(cos(u_AnisotropyRotation),sin(u_AnisotropyRotation));mat2 rotationMatrix=mat2(anisotropyRotation.x,anisotropyRotation.y,-anisotropyRotation.y,anisotropyRotation.x);inputs.anisotropyDirection=rotationMatrix*direction;
#endif
#ifdef TRANSMISSION
float transmission=u_TransmissionFactor;
#ifdef TRANSMISSIONMAP
vec2 transmissionUV=uv;
#ifdef TRANSMISSIONMAP_TRANSFORM
transmissionUV=(u_TransmissionMapTransform*vec3(transmissionUV,1.0)).xy;
#endif
vec4 transmissionSampler=texture2D(u_TransmissionTexture,transmissionUV);transmission*=transmissionSampler.r;
#endif
inputs.transmission=transmission;
#endif
#ifdef THICKNESS
float thicknessFactor=u_VolumeThicknessFactor;float attenuationDistance=u_VolumeAttenuationDistance;vec3 attenuationColor=u_VolumeAttenuationColor.xyz;
#ifdef THICKNESSMAP
vec2 thicknessUV=uv;
#ifdef THICKNESSMAP_TRANSFORM
thicknessUV=(u_VoluemThicknessMapTransform*vec3(thicknessUV,1.0)).xy;
#endif
vec4 thicknessSampler=texture2D(u_VolumeThicknessTexture,thicknessUV);thicknessFactor*=thicknessSampler.g;
#endif
inputs.thickness=thicknessFactor;inputs.attenuationColor=attenuationColor;inputs.attenuationDistance=attenuationDistance;
#endif
}void main(){
#ifndef DEBUG
PixelParams pixel;getPixelParams(pixel);SurfaceInputs inputs;initSurfaceInputs(inputs,pixel);vec4 surfaceColor=glTFMetallicRoughness(inputs,pixel);
#ifdef FOG
surfaceColor.rgb=sceneLitFog(surfaceColor.rgb);
#endif
gl_FragColor=surfaceColor;
#else DEBUG
PixelParams pixel;getPixelParams(pixel);SurfaceInputs inputs;initSurfaceInputs(inputs,pixel);Surface surface;initSurface(surface,inputs,pixel);PixelInfo info;getPixelInfo(info,pixel,surface);vec3 debug=vec3(0.0);
#ifdef Debug_ShadingNormal
debug=vec3(info.normalWS*0.5+0.5);
#endif
#ifdef Debug_GeometryNormal
debug=vec3(info.vertexNormalWS*0.5+0.5);
#endif
#ifdef Debug_GeometryTangent
debug=vec3(pixel.tangentWS*0.5+0.5);
#endif
#ifdef Debug_GeometryBiTangent
debug=vec3(pixel.biNormalWS*0.5+0.5);
#endif
#ifdef Debug_Roughness
debug=vec3(surface.perceptualRoughness);
#endif
#ifdef Debug_Alpha
debug=vec3(surface.alpha);
#endif
#ifdef Debug_Occlusion
debug=vec3(surface.occlusion);
#endif
#ifdef Debug_BaseColor
debug=surface.diffuseColor;
#endif
#ifdef Debug_Metallic
debug=vec3(inputs.metallic);
#endif
#ifdef THICKNESS
#ifdef Debug_VolumeThickness
debug=vec3(surface.thickness);
#endif
#ifdef Debug_Attenuation
{vec3 scaleLength=vec3(0.0);scaleLength.x=length(vec3(u_WorldMat[0].xyz));scaleLength.y=length(vec3(u_WorldMat[1].xyz));scaleLength.z=length(vec3(u_WorldMat[2].xyz));vec3 n=info.normalWS;vec3 r=-info.viewDir;float airIor=1.0;float ior=surface.ior;float etaIR=airIor/ior;float etaRI=ior/airIor;vec3 refractionVector=normalize(refract(r,n,etaIR))*surface.thickness*scaleLength;vec3 absorption=-log((surface.attenuationColor))/(surface.attenuationDistance);debug=exp(-absorption);}
#endif
#endif
#ifdef TRANSMISSION
#ifdef Debug_Transmission
vec3 E=getE(surface,info);debug=transmissionIBL(surface,info,E);
#endif
#endif
#ifdef Debug_IOR
debug=vec3(surface.ior-1.0);
#endif
#ifdef Debug_SpecularFactor
debug=vec3(inputs.specularFactor);
#endif
#ifdef Debug_SpecularColor
debug=vec3(inputs.specularColor);
#endif
#ifdef Debug_f0
debug=vec3(surface.f0);
#endif
#ifdef Debug_f90
debug=vec3(surface.f90);
#endif
#ifdef Debug_FrontFace
if(gl_FrontFacing){debug=vec3(1.0,0.0,0.0);}else{debug=vec3(0.0,1.0,0.0);}
#endif
#ifdef Debug_SpecularAO
float specularAO=saturate(pow(info.NoV+surface.occlusion,exp2(-16.0*surface.roughness-1.0))-1.0+surface.occlusion);float diffAO=specularAO-surface.occlusion;debug=vec3(abs(diffAO));if(diffAO<0.0){debug*=vec3(1.0,0.0,0.0);}else{debug*=vec3(0.0,1.0,0.0);}
#endif
debug=gammaToLinear(debug);gl_FragColor=vec4(debug,1.0);
#endif
}`,Ie=`#define SHADER_NAME glTFDepthVS
#include "DepthVertex.glsl";
void main(){Vertex vertex;getVertexParams(vertex);mat4 worldMat=getWorldMatrix();vec4 pos=(worldMat*vec4(vertex.positionOS,1.0));vec3 positionWS=pos.xyz/pos.w;mat4 normalMat=transpose(inverse(worldMat));vec3 normalWS=normalize((normalMat*vec4(vertex.normalOS,0.0)).xyz);vec4 positionCS=DepthPositionCS(positionWS,normalWS);gl_Position=remapPositionZ(positionCS);}`,be=`#define SHADER_NAME glTFDepthFS
#include "DepthFrag.glsl";
void main(){gl_FragColor=getDepthColor();}`,ye=`#define SHADER_NAME glTFPBRDepthNormalVS
#include "Math.glsl";
#include "Camera.glsl";
#include "Sprite3DVertex.glsl";
#include "VertexCommon.glsl";
#include "PBRVertex.glsl";
varying vec4 v_PositionCS;void main(){Vertex vertex;getVertexParams(vertex);PixelParams pixel;initPixelParams(pixel,vertex);sharePixelParams(pixel);vec4 positionCS=getPositionCS(pixel.positionWS);v_PositionCS=positionCS;gl_Position=positionCS;gl_Position=remapPositionZ(gl_Position);}`,Pe=`#define SHADER_NAME glTFPBRDepthNormalFS
#include "Color.glsl";
#include "Scene.glsl";
#include "SceneFog.glsl";
#include "Camera.glsl";
#include "Sprite3DFrag.glsl";
#include "ShadingFrag.glsl";
#include "DepthNormalFrag.glsl";
varying vec4 v_PositionCS;void main(){PixelParams pixel;getPixelParams(pixel);vec3 normalWS=pixel.normalWS;
#ifdef NORMALMAP
#ifdef UV
vec2 uv=pixel.uv0;vec3 normalSampler=texture2D(u_NormalTexture,uv).xyz;normalSampler=normalize(normalSampler*2.0-1.0);normalSampler.y*=-1.0;vec3 normalTS=normalScale(normalSampler,u_NormalScale);normalWS=normalize(pixel.TBN*normalTS);
#endif UV
#endif
vec4 positionCS=v_PositionCS;vec4 dephtNormal=encodeDepthNormal(positionCS,normalWS);gl_FragColor=dephtNormal;}`;class v{static init(){this.Define_BaseColorMap=n.Shader3D.getDefineByName("BASECOLORMAP"),this.Define_BaseColorMapTransform=n.Shader3D.getDefineByName("BASECOLORMAP_TRANSFORM"),this.Define_MetallicRoughnessMap=n.Shader3D.getDefineByName("METALLICROUGHNESSMAP"),this.Define_MetallicRoughnessMapTransform=n.Shader3D.getDefineByName("METALLICROUGHNESSMAP_TRANSFORM"),this.Define_NormalMap=n.Shader3D.getDefineByName("NORMALMAP"),this.Define_NormalMapTransform=n.Shader3D.getDefineByName("NORMALMAP_TRANSFORM"),this.Define_OcclusionMap=n.Shader3D.getDefineByName("OCCLUSIONMAP"),this.Define_OcclusionMapTransform=n.Shader3D.getDefineByName("OCCLUSIONMAP_TRANSFORM"),this.Define_EmissionMap=n.Shader3D.getDefineByName("EMISSIONMAP"),this.Define_EmissionMapTransform=n.Shader3D.getDefineByName("EMISSIONMAP_TRANSFORM"),this.Define_ClearCoatMap=n.Shader3D.getDefineByName("CLEARCOATMAP"),this.Define_ClearCoatMapTransform=n.Shader3D.getDefineByName("CLEARCOATMAP_TRANSFORM"),this.Define_ClearCoatRoughnessMap=n.Shader3D.getDefineByName("CLEARCOAT_ROUGHNESSMAP"),this.Define_ClearCoatRoughnessMapTransform=n.Shader3D.getDefineByName("CLEARCOAT_ROUGHNESSMAP_TRANSFORM"),this.Define_ClearCoatNormalMapTransform=n.Shader3D.getDefineByName("CLEARCOAT_NORMALMAP_TRANSFORM"),this.Define_AnisotropyMap=n.Shader3D.getDefineByName("ANISOTROPYMAP"),this.Define_AnisotropyMapTransform=n.Shader3D.getDefineByName("ANISOTROPYMAP_TRANSFORM"),this.Define_IridescenceMap=n.Shader3D.getDefineByName("IRIDESCENCEMAP"),this.Define_IridescenceMapTransform=n.Shader3D.getDefineByName("IRIDESCENCEMAP_TRANSFORM"),this.Define_IridescenceThicknessMap=n.Shader3D.getDefineByName("IRIDESCENCE_THICKNESSMAP"),this.Define_IridescenceThicknessMapTransform=n.Shader3D.getDefineByName("IRIDESCENCE_THICKNESSMAP_TRANSFORM"),this.Define_SheenColorMap=n.Shader3D.getDefineByName("SHEENCOLORMAP"),this.Define_SheenColorMapTransform=n.Shader3D.getDefineByName("SHEENCOLORMAP_TRANSFORM"),this.Define_SheenRoughnessMap=n.Shader3D.getDefineByName("SHEEN_ROUGHNESSMAP"),this.Define_SheenRoughnessMapTransform=n.Shader3D.getDefineByName("SHEEN_ROUGHNESSMAP_TRANSFORM"),this.Define_TransmissionMap=n.Shader3D.getDefineByName("TRANSMISSIONMAP"),this.Define_TransmissionMapTransform=n.Shader3D.getDefineByName("TRANSMISSIONMAP_TRANSFORM"),this.Define_VolumeThicknessMap=n.Shader3D.getDefineByName("THICKNESSMAP"),this.Define_VolumeThicknessMapTransform=n.Shader3D.getDefineByName("THICKNESSMAP_TRANSFORM"),this.Define_SpecularFactorMap=n.Shader3D.getDefineByName("SPECULARFACTORMAP"),this.Define_SpecularFactorMapTransform=n.Shader3D.getDefineByName("SPECULARFACTORMAP_TRANSFORM"),this.Define_SpecularColorMap=n.Shader3D.getDefineByName("SPECULARCOLORMAP"),this.Define_SpecularColorMapTransform=n.Shader3D.getDefineByName("SPECULARCOLORMAP_TRANSFORM");let e=n.Shader3D.find(v.name);if(e)return;n.Shader3D.addInclude("glTFMetallicRoughness.glsl",ve);let t={u_AlphaTestValue:n.ShaderDataType.Float,u_BaseColorFactor:n.ShaderDataType.Vector4,u_BaseColorTexture:n.ShaderDataType.Texture2D,u_BaseColorMapTransform:n.ShaderDataType.Matrix3x3,u_Specular:n.ShaderDataType.Float,u_MetallicFactor:n.ShaderDataType.Float,u_RoughnessFactor:n.ShaderDataType.Float,u_MetallicRoughnessTexture:n.ShaderDataType.Texture2D,u_MetallicRoughnessMapTransform:n.ShaderDataType.Matrix3x3,u_NormalTexture:n.ShaderDataType.Texture2D,u_NormalMapTransform:n.ShaderDataType.Matrix3x3,u_NormalScale:n.ShaderDataType.Float,u_OcclusionTexture:n.ShaderDataType.Texture2D,u_OcclusionMapTransform:n.ShaderDataType.Matrix3x3,u_OcclusionStrength:n.ShaderDataType.Float,u_EmissionFactor:n.ShaderDataType.Vector3,u_EmissionTexture:n.ShaderDataType.Texture2D,u_EmissionMapTransform:n.ShaderDataType.Matrix3x3,u_EmissionStrength:n.ShaderDataType.Float,u_ClearCoatFactor:n.ShaderDataType.Float,u_ClearCoatTexture:n.ShaderDataType.Texture2D,u_ClearCoatMapTransform:n.ShaderDataType.Matrix3x3,u_ClearCoatRoughness:n.ShaderDataType.Float,u_ClearCoatRoughnessTexture:n.ShaderDataType.Texture2D,u_ClearCoatRoughnessMapTransform:n.ShaderDataType.Matrix3x3,u_ClearCoatNormalTexture:n.ShaderDataType.Texture2D,u_ClearCoatNormalMapTransform:n.ShaderDataType.Matrix3x3,u_ClearCoatNormalScale:n.ShaderDataType.Float,u_AnisotropyStrength:n.ShaderDataType.Float,u_AnisotropyRotation:n.ShaderDataType.Float,u_AnisotropyTexture:n.ShaderDataType.Texture2D,u_AnisotropyMapTransform:n.ShaderDataType.Matrix3x3,u_Ior:n.ShaderDataType.Float,u_IridescenceFactor:n.ShaderDataType.Float,u_IridescenceTexture:n.ShaderDataType.Texture2D,u_IridescenceMapTransform:n.ShaderDataType.Matrix3x3,u_IridescenceIor:n.ShaderDataType.Float,u_IridescenceThicknessMinimum:n.ShaderDataType.Float,u_IridescenceThicknessMaximum:n.ShaderDataType.Float,u_IridescenceThicknessTexture:n.ShaderDataType.Texture2D,u_IridescenceThicknessMapTransform:n.ShaderDataType.Matrix3x3,u_SheenColorFactor:n.ShaderDataType.Vector3,u_SheenColorTexture:n.ShaderDataType.Texture2D,u_SheenColorMapTransform:n.ShaderDataType.Matrix3x3,u_SheenRoughness:n.ShaderDataType.Float,u_SheenRoughnessTexture:n.ShaderDataType.Texture2D,u_SheenRoughnessMapTransform:n.ShaderDataType.Matrix3x3,u_TransmissionFactor:n.ShaderDataType.Float,u_TransmissionTexture:n.ShaderDataType.Texture2D,u_TransmissionMapTransform:n.ShaderDataType.Matrix3x3,u_VolumeThicknessFactor:n.ShaderDataType.Float,u_VolumeThicknessTexture:n.ShaderDataType.Texture2D,u_VoluemThicknessMapTransform:n.ShaderDataType.Matrix3x3,u_VolumeAttenuationDistance:n.ShaderDataType.Float,u_VolumeAttenuationColor:n.ShaderDataType.Vector3,u_SpecularFactor:n.ShaderDataType.Float,u_SpecularFactorTexture:n.ShaderDataType.Texture2D,u_SpecularFactorMapTransfrom:n.ShaderDataType.Matrix3x3,u_SpecularColorFactor:n.ShaderDataType.Vector3,u_SpecularColorTexture:n.ShaderDataType.Texture2D,u_SpecularColorMapTransform:n.ShaderDataType.Matrix3x3},r={u_AlphaTestValue:.5,u_BaseColorFactor:n.Vector4.ONE,u_BaseColorMapTransform:n.Matrix3x3.DEFAULT,u_Specular:.5,u_MetallicFactor:1,u_RoughnessFactor:1,u_MetallicRoughnessMapTransform:n.Matrix3x3.DEFAULT,u_NormalMapTransform:n.Matrix3x3.DEFAULT,u_NormalScale:1,u_OcclusionMapTransform:n.Matrix3x3.DEFAULT,u_OcclusionStrength:1,u_EmissionFactor:n.Vector3.ZERO,u_EmissionMapTransform:n.Matrix3x3.DEFAULT,u_EmissionStrength:1,u_SpecularFactor:1,u_SpecularFactorMapTransfrom:n.Matrix3x3.DEFAULT,u_SpecularColorFactor:n.Vector3.ONE,u_SpecularColorMapTransform:n.Matrix3x3.DEFAULT,u_Ior:1.5,u_ClearCoatFactor:0,u_ClearCoatMapTransform:n.Matrix3x3.DEFAULT,u_ClearCoatRoughness:0,u_ClearCoatRoughnessMapTransform:n.Matrix3x3.DEFAULT,u_ClearCoatNormalMapTransform:n.Matrix3x3.DEFAULT,u_ClearCoatNormalScale:1,u_AnisotropyStrength:0,u_AnisotropyRotation:0,u_AnisotropyMapTransform:n.Matrix3x3.DEFAULT,u_IridescenceFactor:0,u_IridescenceMapTransform:n.Matrix3x3.DEFAULT,u_IridescenceIor:1.33,u_IridescenceThicknessMinimum:100,u_IridescenceThicknessMaximum:400,u_IridescenceThicknessMapTransform:n.Matrix3x3.DEFAULT,u_SheenColorFactor:n.Vector3.ZERO,u_SheenColorMapTransform:n.Matrix3x3.DEFAULT,u_SheenRoughness:0,u_SheenRoughnessMapTransform:n.Matrix3x3.DEFAULT,u_TransmissionFactor:0,u_TransmissionMapTransform:n.Matrix3x3.DEFAULT};e=n.Shader3D.add("glTFPBR",!0,!0),e.shaderType=n.ShaderFeatureType.D3;let s=new n.SubShader(n.SubShader.DefaultAttributeMap,t,r);e.addSubShader(s),s.addShaderPass(Ee,Ne),s.addShaderPass(Ie,be,"ShadowCaster"),s.addShaderPass(ye,Pe,"DepthNormal")}}v.ShaderName="glTFPBR";const te=24;class V extends n.Prefab{static registerExtension(e,t){this._Extensions[e]=t}get data(){return this._data}constructor(){super(),this._buffers={},this._textures=[],this._materials=[],this._meshes={},this._extensions=new Map,this._pendingOps=[],this._scenes=[],this._nodes=[]}loadBinary(e,t){let r=this._data;if(r.buffers){let s=[];return r.buffers.forEach((a,u)=>{if(n.Base64Tool.isBase64String(a.uri)){let o=n.Base64Tool.decode(a.uri.replace(n.Base64Tool.reghead,""));this._buffers[u]=o}else{let o=u;s.push(n.ILaya.loader.fetch(n.URL.join(e,a.uri),"arraybuffer",t==null?void 0:t.createCallback(.2)).then(i=>{this._buffers[o]=i}))}}),Promise.all(s)}else return Promise.resolve()}loadTextureFromInfo(e,t,r,s){let a=this._data,u=e.index,o=a.textures[u],i=o.source,d=a.images[i],h=o.sampler,S=a.samplers?a.samplers[h]:void 0,p=this.getTextureConstructParams(d,S,t),_=this.getTexturePropertyParams(S);if(d.bufferView!=null){let l=a.bufferViews[d.bufferView],D=this._buffers[l.buffer],M=l.byteOffset||0,x=l.byteLength,A=D.slice(M,M+x);return this.loadTextureFromBuffer(A,d.mimeType,p,_,s).then(g=>(this._textures[u]=g,this.addDep(g),g))}else return this.loadTexture(n.URL.join(r,d.uri),p,_,s).then(l=>(this._textures[u]=l,this.addDep(l),l))}loadTextures(e,t){let r=this._data,s=r.materials,a=r.textures,u=[];if(s&&a)for(let o of r.materials){let i=o.pbrMetallicRoughness;if(i){if(i.baseColorTexture){let h=this.loadTextureFromInfo(i.baseColorTexture,!0,e,t);u.push(h)}if(i.metallicRoughnessTexture){let h=this.loadTextureFromInfo(i.metallicRoughnessTexture,!1,e,t);u.push(h)}}if(o.normalTexture){let h=this.loadTextureFromInfo(o.normalTexture,!1,e,t);u.push(h)}if(o.occlusionTexture){let h=this.loadTextureFromInfo(o.occlusionTexture,!1,e,t);u.push(h)}if(o.emissiveTexture){let h=this.loadTextureFromInfo(o.emissiveTexture,!0,e,t);u.push(h)}}return this._extensions.forEach(o=>{if(o.loadAdditionTextures){let i=o.loadAdditionTextures(e,t);u.push(i)}}),Promise.all(u)}importMaterials(){return Promise.resolve().then(()=>{let e=this._data;e.materials&&e.materials.forEach((t,r)=>{let s=this.createMaterial(t);this._materials[r++]=s,this.addDep(s)})})}importMeshes(){return Promise.resolve().then(()=>{let e=this._data;e.meshes&&e.nodes&&e.nodes.forEach(t=>{var r;if(t.mesh!=null){let s=this._data.meshes[t.mesh],a=(r=this._data.skins)===null||r===void 0?void 0:r[t.skin],u=t.mesh+(t.skin!=null?"_"+t.skin:""),o=this._meshes[u];o||(o=this.createMesh(s,a),this._meshes[u]=o,this.addDep(o))}})})}_parse(e,t,r){var s,a,u;if(!e.asset||e.asset.version!=="2.0")throw new Error("glTF version wrong!");this._data=e;let o=n.URL.getPath(t);this._idCounter={},(s=e.extensionsUsed)===null||s===void 0||s.forEach(d=>{let h=V._Extensions[d];h?this._extensions.set(d,h(this)):console.warn(`glTF: unsupported used extension: ${d}`)}),(a=e.extensionsRequired)===null||a===void 0||a.forEach(d=>{V._Extensions[d]||console.warn(`glTF: unsupported required extension: ${d}`)}),(u=e.nodes)===null||u===void 0||u.forEach(d=>{if(!d.name){let h=this.generateId("glTFNode");d.name=`node_${h}`}});let i=this.loadBinary(o,r);return i=i.then(()=>this.loadTextures(o,r)),i=i.then(()=>this.importMeshes()),i=i.then(()=>this.importMaterials()),i.then(()=>this._pendingOps.length>0?Promise.all(this._pendingOps).then(()=>{this._idCounter=null}):(this._idCounter=null,Promise.resolve()))}_parseglb(e,t,r){var s,a,u;let o=n.URL.getPath(t);this._idCounter={};let i=new n.Byte(e);if(i.readUint32()!=1179937895)throw new Error("glb fromat wrong!");if(i.readUint32()!=2)throw new Error("glb version wrong!");i.readUint32();let S=i.readUint32();if(i.readUint32()!=1313821514)throw new Error("glb json chunk data wrong!");let _=i.readArrayBuffer(S),D=new TextDecoder().decode(_),M=JSON.parse(D);this._data=M;let x=i.readUint32();if(i.readUint32()!=5130562)throw new Error("glb bin chunk data wrong!");let g=(s=M.buffers)===null||s===void 0?void 0:s[0];g.byteLength=g.byteLength?Math.min(g.byteLength,x):x,this._buffers[0]=i.readArrayBuffer(g.byteLength),(a=M.extensionsUsed)===null||a===void 0||a.forEach(m=>{let T=V._Extensions[m];T?this._extensions.set(m,T(this)):console.warn(`glTF: unsupported used extension: ${m}`)}),(u=M.extensionsRequired)===null||u===void 0||u.forEach(m=>{V._Extensions[m]||console.warn(`glTF: unsupported required extension: ${m}`)});let C=this.loadTextures(o,r);return C=C.then(()=>this.importMeshes()),C=C.then(()=>this.importMaterials()),C.then(()=>this._pendingOps.length>0?Promise.all(this._pendingOps).then(()=>{this._idCounter=null}):(this._idCounter=null,Promise.resolve()))}create(){let e=this._data;this._scenes.length=0,this._nodes.length=0,this._idCounter={},this.loadNodes(e.nodes),this.buildHierarchy(e.nodes),this.loadScenes(e.scenes),this.loadAnimations(e.animations);let t=e.scene!=null?e.scene:0,r=this._scenes[t];return this._scenes.length=0,this._nodes.length=0,this._idCounter=null,r}loadTextureFromBuffer(e,t,r,s,a){let u=n.Base64Tool.encode(e),o=`data:${t};base64,${u}`;return n.ILaya.loader.load({url:o,constructParams:r,propertyParams:s},n.Loader.TEXTURE2D,a==null?void 0:a.createCallback())}loadTexture(e,t,r,s){return n.ILaya.loader.load({url:e,constructParams:t,propertyParams:r},n.Loader.TEXTURE2D,s==null?void 0:s.createCallback())}generateId(e){let t=this._idCounter[e];return t==null?t=0:t++,this._idCounter[e]=t,t.toString()}getAccessorComponentsNum(e){switch(e){case"SCALAR":return 1;case"VEC2":return 2;case"VEC3":return 3;case"VEC4":return 4;case"MAT2":return 4;case"MAT3":return 9;case"MAT4":return 16;default:return 0}}getAttributeNum(e){switch(e){case"POSITION":return 3;case"NORMAL":return 3;case"COLOR":return 4;case"UV":return 2;case"UV1":return 2;case"BLENDWEIGHT":return 4;case"BLENDINDICES":return 4;case"TANGENT":return 4;default:return 0}}_getTypedArrayConstructor(e){switch(e){case 5120:return Int8Array;case 5121:return Uint8Array;case 5122:return Int16Array;case 5123:return Uint16Array;case 5125:return Uint32Array;case 5126:return Float32Array}}_getAccessorDateByteStride(e){switch(e){case 5120:return 1;case 5121:return 1;case 5122:return 2;case 5123:return 2;case 5125:return 4;case 5126:return 4}}getBufferFormBufferView(e,t,r,s,a){let u=this._buffers[e.buffer];const o=this._getTypedArrayConstructor(s);let i=this.getAccessorComponentsNum(r),d;if(e.byteStride){let h=e.byteStride,S=this._getAccessorDateByteStride(s),p=h/S,l=(t||0)/S,D=new o(u,e.byteOffset||0,e.byteLength/S);d=new o(a);let M=0;for(let x=0;x<a;x++){let A=x*p;for(let g=0;g<i;g++)d[M++]=D[A+l+g]}}else{let h=(e.byteOffset||0)+(t||0);d=new o(u,h,a)}return d}getBufferwithAccessorIndex(e){let t=this._data.accessors[e];if(!t)return null;let r=t.count,s=this.getAccessorComponentsNum(t.type),a=r*s,u,o=this._data.bufferViews[t.bufferView];if(o)u=this.getBufferFormBufferView(o,t.byteOffset,t.type,t.componentType,a);else{const i=this._getTypedArrayConstructor(t.componentType);u=new i(a).fill(0)}if(t.sparse){let i=t.sparse.count,d=t.sparse.indices,h=this._data.bufferViews[d.bufferView],S=this.getBufferFormBufferView(h,d.byteOffset,t.type,d.componentType,i),p=t.sparse.values,_=this._data.bufferViews[p.bufferView],l=this.getBufferFormBufferView(_,p.byteOffset,t.type,t.componentType,i*s);for(let D=0;D<i;D++){let M=S[D];for(let x=0;x<s;x++)u[M*s+x]=l[D*s+x]}}return u}getTextureMipmap(e){return e?e.minFilter!=9729&&e.minFilter!=9728:!0}getTextureFormat(e){return e.mimeType==="image/jpeg"?0:1}getTextureFilterMode(e){return e?e.magFilter===9728?0:this.getTextureMipmap(e)&&e.minFilter===9987?2:1:1}getTextureWrapMode(e){switch(e=e!=null?e:10497,e){case 10497:return n.WrapMode.Repeat;case 33071:return n.WrapMode.Clamp;case 33648:return n.WrapMode.Mirrored;default:return n.WrapMode.Repeat}}getTextureConstructParams(e,t,r){return[0,0,this.getTextureFormat(e),this.getTextureMipmap(t),!1,r]}getTexturePropertyParams(e){return e?{filterMode:this.getTextureFilterMode(e),wrapModeU:this.getTextureWrapMode(e.wrapS),wrapModeV:this.getTextureWrapMode(e.wrapT),anisoLevel:1,hdrEncodeFormat:n.HDREncodeFormat.NONE}:null}getTextureWithInfo(e){return e.texCoord&&console.warn("glTF Loader: non 0 uv channel unsupported."),this._textures[e.index]}getExtensionTextureInfo(e,t){let r=this._extensions.get(t);if(e.extensions&&e.extensions[t]&&r){if(r.loadExtensionTextureInfo)return r.loadExtensionTextureInfo(e)}else return null}applyMaterialRenderState(e,t){var r;switch(e.alphaMode||"OPAQUE"){case"OPAQUE":{t.materialRenderMode=n.MaterialRenderMode.RENDERMODE_OPAQUE;break}case"BLEND":{t.materialRenderMode=n.MaterialRenderMode.RENDERMODE_TRANSPARENT;break}case"MASK":{t.materialRenderMode=n.MaterialRenderMode.RENDERMODE_CUTOUT;break}}t.alphaTestValue=(r=e.alphaCutoff)!==null&&r!==void 0?r:.5,e.doubleSided&&(t.cull=n.RenderState.CULL_NONE)}setMaterialTextureProperty(e,t,r,s,a,u){let o=this.getTextureWithInfo(t);if(e.setTexture(r,o),s&&e.setDefine(s,!0),u){let i=this.getExtensionTextureInfo(t,"KHR_texture_transform");i&&(e.setDefine(u,!0),e.setMatrix3x3(a,i.transform))}}applyDefaultMaterialProperties(e,t){var r,s,a,u;let o=e.pbrMetallicRoughness;if(o){if(o.baseColorFactor){let h=t.getVector4("u_BaseColorFactor");h.fromArray(o.baseColorFactor),t.setVector4("u_BaseColorFactor",h)}o.baseColorTexture&&this.setMaterialTextureProperty(t,o.baseColorTexture,"u_BaseColorTexture",v.Define_BaseColorMap,"u_BaseColorMapTransform",v.Define_BaseColorMapTransform);let i=(r=o.metallicFactor)!==null&&r!==void 0?r:1;t.setFloat("u_MetallicFactor",i);let d=(s=o.roughnessFactor)!==null&&s!==void 0?s:1;t.setFloat("u_RoughnessFactor",d),o.metallicRoughnessTexture&&this.setMaterialTextureProperty(t,o.metallicRoughnessTexture,"u_MetallicRoughnessTexture",v.Define_MetallicRoughnessMap,"u_MetallicRoughnessMapTransform",v.Define_MetallicRoughnessMapTransform)}if(e.normalTexture){this.setMaterialTextureProperty(t,e.normalTexture,"u_NormalTexture",v.Define_NormalMap,"u_NormalMapTransform",v.Define_NormalMapTransform);let i=(a=e.normalTexture.scale)!==null&&a!==void 0?a:1;t.setFloat("u_NormalScale",i)}if(e.occlusionTexture){this.setMaterialTextureProperty(t,e.occlusionTexture,"u_OcclusionTexture",v.Define_OcclusionMap,"u_OcclusionMapTransform",v.Define_OcclusionMapTransform);let i=(u=e.occlusionTexture.strength)!==null&&u!==void 0?u:1;t.setFloat("u_OcclusionStrength",i)}if(e.emissiveFactor){let i=t.getVector3("u_EmissionFactor");i.fromArray(e.emissiveFactor),t.setVector3("u_EmissionFactor",i),t.setDefine(n.PBRShaderLib.DEFINE_EMISSION,!0)}e.emissiveTexture&&(t.setDefine(n.PBRShaderLib.DEFINE_EMISSION,!0),this.setMaterialTextureProperty(t,e.emissiveTexture,"u_EmissionTexture",v.Define_EmissionMap,"u_EmissionMapTransform",v.Define_EmissionMapTransform)),this.applyMaterialRenderState(e,t)}createDefaultMaterial(e){let t=new n.Material;return t.setShaderName(v.ShaderName),t.name=e.name?e.name:"",this.applyDefaultMaterialProperties(e,t),t}createMaterial(e){let t=null,r=[];for(const s in e.extensions){let a=this._extensions.get(s);a&&(a.createMaterial&&(t=a.createMaterial(e)),a.additionMaterialProperties&&r.push(a))}return t||(t=this.createDefaultMaterial(e)),r.forEach(s=>{s.additionMaterialProperties(e,t)}),t}pickMeshMaterials(e){let t=[];return e.primitives.forEach(r=>{if(r.material!=null){let s=this._materials[r.material];t.push(s)}else{let s=new n.PBRStandardMaterial;t.push(s),this._materials.push(s),r.material=this._materials.indexOf(s)}}),t}loadScenes(e){e&&e.forEach((t,r)=>{this._scenes[r]=this._loadScene(t)})}_loadScene(e){return this._createSceneNode(e)}_createSceneNode(e){let t=new n.Sprite3D(e.name||"Scene");return e.nodes.forEach(r=>{let s=this._nodes[r];t.addChild(s)}),t}applyTransform(e,t){if(e.matrix){let r=t.transform.localMatrix;r.elements.set(e.matrix),t.transform.localMatrix=r}else{let r=t.transform.localPosition,s=t.transform.localRotation,a=t.transform.localScale;e.translation&&r.fromArray(e.translation),e.rotation&&s.fromArray(e.rotation),e.scale&&a.fromArray(e.scale),t.transform.localPosition=r,t.transform.localRotation=s,t.transform.localScale=a}}buildHierarchy(e){e.forEach((t,r)=>{let s=this._nodes[r];t.children&&t.children.forEach(a=>{let u=this._nodes[a];s.addChild(u)})}),e.forEach((t,r)=>{let s=this._nodes[r];t.skin!=null&&this.fixSkinnedSprite(t,s)})}loadNodes(e){e&&e.forEach((t,r)=>{this._nodes[r]=this.loadNode(t)})}loadNode(e){return this.createSprite3D(e)}createSprite3D(e){let t;e.skin!=null?(t=this.createSkinnedMeshSprite3D(e),this.applyTransform(e,t)):e.mesh!=null?(t=this.createMeshSprite3D(e),this.applyTransform(e,t)):(t=new n.Sprite3D(e.name),this.applyTransform(e,t));let r=this.generateId("node");return t.name=e.name||`node_${r}`,t._extra.storeId="#"+r,t}createMeshSprite3D(e){let t=this._data.meshes[e.mesh],r=this._meshes[e.mesh],s=this.pickMeshMaterials(t),a=new n.Sprite3D(e.name),u=a.addComponent(n.MeshFilter),o=a.addComponent(n.MeshRenderer);return u.sharedMesh=r,o.sharedMaterials=s,o.receiveShadow=!0,o.castShadow=!0,t.weights&&t.weights.forEach((i,d)=>{let h=r.morphTargetData.getMorphChannelbyIndex(d);o.setMorphChannelWeight(h.name,i)}),a}createSkinnedMeshSprite3D(e){let t=this._data.meshes[e.mesh],r=this._meshes[e.mesh+"_"+e.skin],s=this.pickMeshMaterials(t),a=new n.Sprite3D(e.name),u=a.addComponent(n.MeshFilter),o=a.addComponent(n.SkinnedMeshRenderer);return u.sharedMesh=r,o.sharedMaterials=s,o.receiveShadow=!0,o.castShadow=!0,t.weights&&t.weights.forEach((i,d)=>{let h=r.morphTargetData.getMorphChannelbyIndex(d);o.setMorphChannelWeight(h.name,i)}),a}getArrributeBuffer(e,t,r,s){let a=this.getBufferwithAccessorIndex(e);if(!a)return null;s.push(t);let u=a;return r.set(t,u),u}getIndexBuffer(e,t){let r=this.getBufferwithAccessorIndex(e);if(r)return new Uint32Array(r).reverse();{let s=new Uint32Array(t);for(let a=0;a<t;a++)s[a]=t-1-a;return s}}calculateFlatNormal(e,t){let r=new Float32Array(e.length);for(let s=0;s<t.length;s+=3){let a=t[s],u=t[s+1],o=t[s+2],i=e[a*3],d=e[a*3+1],h=e[a*3+2],S=e[u*3],p=e[u*3+1],_=e[u*3+2],l=e[o*3],D=e[o*3+1],M=e[o*3+2],x=S-i,A=p-d,g=_-h,C=l-i,m=D-d,T=M-h,c=A*T-g*m,f=g*C-x*T,y=x*m-A*C,N=-1/Math.sqrt(c*c+f*f+y*y),R=c*N,E=f*N,P=y*N;r[a*3]=R,r[u*3]=R,r[o*3]=R,r[a*3+1]=E,r[u*3+1]=E,r[o*3+1]=E,r[a*3+2]=P,r[u*3+2]=P,r[o*3+2]=P}return r}parseMeshwithSubMeshData(e,t){let r=0,s=0,a;e.forEach(p=>{r+=p.vertexCount,s+=p.indices.length,a=a||p.vertexDecler});let u=n.VertexMesh.getVertexDeclaration(a,!1),i=u.vertexStride/4,d=new Float32Array(i*r),h,S=n.IndexFormat.UInt32;r<65536?(h=new Uint16Array(s),S=n.IndexFormat.UInt16):h=new Uint32Array(s),this.fillMeshBuffers(e,d,h,i),this.generateMesh(d,h,u,S,e,t)}fillMeshBuffers(e,t,r,s){let a=0,u=0,o=0;e.forEach(i=>{let d=a,h=i.vertexCount,S=i.indices;for(let c=0;c<S.length;c++)r[d+c]=S[c]+u;a+=S.length,u+=h;const p=(c,f,y=0)=>{let N=o+f;for(let R=0;R<h;R++)for(let E=0;E<y;E++)t[N+R*s+E]=c[R*y+E]};let _=0,l=i.attributeMap,D=l.get("POSITION");D&&(p(D,_,3),_+=3);let M=l.get("NORMAL");M&&(p(M,_,3),_+=3);let x=l.get("COLOR");x&&(p(x,_,4),_+=4);let A=l.get("UV");A&&(p(A,_,2),_+=2);let g=l.get("UV1");g&&(p(g,_,2),_+=2);let C=l.get("BLENDWEIGHT");C&&(p(C,_,4),_+=4);let m=l.get("BLENDINDICES");if(m){let c=new Uint8Array(m),f=new Float32Array(c.buffer);p(f,_,1),_+=1}let T=l.get("TANGENT");T&&(p(T,_,4),_+=4),o+=h*s})}splitSubMeshByBonesCount(e,t,r,s,a,u){let o=0,i=new Set,d=e.get("BLENDINDICES"),h=d.length/4,S=new Float32Array(d.length),p=new Array(h).fill(!1);for(let x=0,A=r.length;x<A;x+=3){let g=new Set;for(let m=x;m<x+3;m++){let c=r[m]*4;for(let f=0;f<4;f++)g.add(d[c+f])}let C=new Set([...i,...g]);if(C.size>te){let m=x-o;a.push(o),u.push(m);let T=Array.from(i);s.push(new Uint16Array(T)),o=x,i=new Set(g)}else i=C;if(x==A-3){let m=x-o+3;a.push(o),u.push(m),o=x;let T=Array.from(i);s.push(new Uint16Array(T))}}let _=s.length,l=new Map;e.forEach((x,A)=>{let g=new Array;l.set(A,g)});let D={};for(const x in t.targets){let A=D[x]=new Map;t.targets[x].forEach((C,m)=>{A.set(m,new Array)})}let M=h-1;for(let x=0;x<_;x++){let A=a[x],g=u[x],C=s[x],m=new Array(h).fill(!1),T=new Map;for(let c=0;c<g;c++){let f=r[c+A],y=4*f;for(let N=y;N<y+4;N++){let R=d[N],E=C.indexOf(R);E=E==-1?0:E,p[f]&&!m[f]?l.get("BLENDINDICES").push(E):p[f]&&m[f]||(S[N]=E)}if(!p[f]&&!m[f])m[f]=!0,T.set(f,f);else if(!p[f]&&m[f])r[c+A]=T.get(f);else if(p[f]&&!m[f]){m[f]=!0,M++,T.set(f,M),r[c+A]=M,l.forEach((N,R)=>{let E=this.getAttributeNum(R),P=e.get(R);if(R!=="BLENDINDICES")for(let F=0;F<E;F++)N.push(P[F+f*E])});for(const N in D){let R=D[N],E=t.targets[N];R.forEach((P,F)=>{let b=this.getAttributeNum(F),O=E.get(F);for(let w=0;w<b;w++)P.push(O[w+f*b])})}}else p[f]&&m[f]&&(r[c+A]=T.get(f))}m.forEach((c,f)=>{p[f]=c||p[f]})}l.forEach((x,A)=>{let g=e.get(A);A=="BLENDINDICES"&&(g=S);let C=g.length+x.length,m=new Float32Array(C);m.set(g,0),m.set(x,g.length),e.set(A,m)});for(const x in D){let A=D[x],g=t.targets[x];A.forEach((C,m)=>{let T=g.get(m),c=C.length+T.length,f=new Float32Array(c);f.set(T,0),f.set(C,T.length),g.set(m,f)})}d=null}generateMesh(e,t,r,s,a,u){let o=n.Laya3DRender.renderOBJCreate.createVertexBuffer3D(e.byteLength,n.BufferUsage.Static,!0);o.vertexDeclaration=r,o.setData(e.buffer);let i=n.Laya3DRender.renderOBJCreate.createIndexBuffer3D(s,t.length,n.BufferUsage.Static,!0);i.setData(t),u._indexFormat=s,u._indexBuffer=i,u._vertexBuffer=o,u._setBuffer(o,i),u._vertexCount=o._byteLength/r.vertexStride;let d=!1,h=new n.Vector3(Number.MAX_VALUE,Number.MAX_VALUE,Number.MAX_VALUE),S=new n.Vector3(-Number.MAX_VALUE,-Number.MAX_VALUE,-Number.MAX_VALUE),p=0,_=a.length,l=new Array(_);for(let M=0;M<_;M++){let x=a[M],A=new n.SubMesh(u);l[M]=A,A._vertexBuffer=o,A._indexBuffer=i;let g=p;p+=x.indices.length;let C=x.indices.length;A._setIndexRange(g,C,s),A._boneIndicesList=x.boneIndicesList,A._subIndexBufferStart=x.subIndexStartArray,A._subIndexBufferCount=x.subIndexCountArray;for(let m=0;m<A._subIndexBufferStart.length;m++)A._subIndexBufferStart[m]+=g;x.boundMax&&x.boundMin?(h.x=Math.min(x.boundMin[0],h.x),h.y=Math.min(x.boundMin[1],h.y),h.z=Math.min(x.boundMin[2],h.z),S.x=Math.max(x.boundMax[0],S.x),S.y=Math.max(x.boundMax[1],S.y),S.z=Math.max(x.boundMax[2],S.z)):d=!0}u._setSubMeshes(l),d?u.calculateBounds():(u.bounds.setMin(h),u.bounds.setMax(S));let D=o._byteLength+i._byteLength;u._setCPUMemory(D),u._setGPUMemory(D)}applyglTFSkinData(e,t,r){if(!r)return;let s=r.joints,a=new Float32Array(this.getBufferwithAccessorIndex(r.inverseBindMatrices)),u=s.length,o=e._boneNames=[];s.forEach(h=>{let S=this._data.nodes[h];o.push(S.name)}),e._inverseBindPoses=[],e._inverseBindPosesBuffer=a.buffer;for(let h=0;h<u;h++){let S=16*h,p=a.slice(S,S+16);e._inverseBindPoses[h]=new n.Matrix4x4(p[0],p[1],p[2],p[3],p[4],p[5],p[6],p[7],p[8],p[9],p[10],p[11],p[12],p[13],p[14],p[15],p)}let i=t.length,d=e._skinnedMatrixCaches;d.length=e._inverseBindPoses.length;for(let h=0;h<i;h++){let S=e.getSubMesh(h),p=S._subIndexBufferStart.length;for(let _=0;_<p;_++){let l=S._boneIndicesList[_];for(let D=0;D<l.length;D++){let M=l[D];d[M]||(d[M]=new n.skinnedMatrixCache(h,_,D))}}}for(let h=0;h<d.length;h++)d[h]||(d[h]=new n.skinnedMatrixCache(0,0,0))}applyMorphTarget(e,t){let r=!1,s=!1,a=!1;if(t.forEach(D=>{r=D.morphtargets.position||r,s=D.morphtargets.normal||s,a=D.morphtargets.tangent||a}),!(r||a||a))return;let u=e.vertexCount,o=new n.MorphTargetData;o.vertexCount=u;let i=[];r&&i.push("POSITION"),s&&i.push("NORMAL"),a&&i.push("TANGENT");let d=n.VertexMesh.getVertexDeclaration(i.toLocaleString()),h=d.vertexStride/4;o.vertexDec=d;let S=o.bounds,p=S.getMin(),_=S.getMax();p.set(Number.MAX_VALUE,Number.MAX_VALUE,Number.MAX_VALUE),_.set(-Number.MAX_VALUE,-Number.MAX_VALUE,-Number.MAX_VALUE);let l=0;for(let D=0;D<t.length;D++){let M=t[D];p.x=Math.min(p.x,M.morphtargets.boundMin[0]),p.y=Math.min(p.y,M.morphtargets.boundMin[1]),p.z=Math.min(p.z,M.morphtargets.boundMin[2]),_.x=Math.max(_.x,M.morphtargets.boundMax[0]),_.y=Math.max(_.y,M.morphtargets.boundMax[1]),_.z=Math.max(_.z,M.morphtargets.boundMax[2]);let x=M.morphtargets.targets;for(const A in x){let g=o.getMorphChannel(A);if(!g){g=new n.MorphTargetChannel,g.name=A;let T=new n.MorphTarget;T.name=A,T.data=new Float32Array(u*h).fill(0),g.addTarget(T),o.addMorphChannel(g)}let C=g.getTargetByIndex(0),m=x[A];for(let T=0;T<M.vertexCount;T++){let c=m.get("POSITION");if(c){let R=d.getVertexElementByUsage(n.VertexMesh.MESH_POSITION0).offset/4;C.data[(T+l)*h+R]=c[T*3],C.data[(T+l)*h+R+1]=c[T*3+1],C.data[(T+l)*h+R+2]=c[T*3+2]}let f=m.get("NORMAL");if(f){let R=d.getVertexElementByUsage(n.VertexMesh.MESH_NORMAL0).offset/4;C.data[(T+l)*h+R]=f[T*3],C.data[(T+l)*h+R+1]=f[T*3+1],C.data[(T+l)*h+R+2]=f[T*3+2]}let y=m.get("TANGENT");if(y){let R=d.getVertexElementByUsage(n.VertexMesh.MESH_TANGENT0).offset/4;C.data[(T+l)*h+R]=y[T*3],C.data[(T+l)*h+R+1]=y[T*3+1],C.data[(T+l)*h+R+2]=y[T*3+2],C.data[(T+l)*h+R+3]=M.attributeMap.get("TANGENT")[T*4+3]}}}l+=M.vertexCount}S.setMin(p),S.setMax(_),e.morphTargetData=o,o.initData()}createMesh(e,t){let r=new n.Mesh,s=e.primitives,a=e.weights,u=t?t.joints.length:0,o=[];return s.forEach(i=>{var d;let h=i.mode;if(h==null&&(h=4),h!=4){console.warn("glTF Loader: only support gl.TRIANGLES.");debugger}let S=[],p=new Map,_=i.attributes,l=this.getArrributeBuffer(_.POSITION,"POSITION",p,S),D=l.length/3,M=this.getIndexBuffer(i.indices,D),x=this._data.accessors[_.POSITION],A=this.getArrributeBuffer(_.NORMAL,"NORMAL",p,S);A||(A=this.calculateFlatNormal(l,M),S.push("NORMAL"),p.set("NORMAL",A)),this.getArrributeBuffer(_.COLOR_0,"COLOR",p,S),this.getArrributeBuffer(_.TEXCOORD_0,"UV",p,S),this.getArrributeBuffer(_.TEXCOORD_1,"UV1",p,S),this.getArrributeBuffer(_.WEIGHTS_0,"BLENDWEIGHT",p,S),this.getArrributeBuffer(_.JOINTS_0,"BLENDINDICES",p,S);let g;if(g=this.getArrributeBuffer(_.TANGENT,"TANGENT",p,S),g)for(let R=0;R<g.length;R+=4)g[R+3]*=-1;let C=i.targets,m={weights:a,position:!1,normal:!1,tangent:!1,targets:{},boundMin:[Number.MAX_VALUE,Number.MAX_VALUE,Number.MAX_VALUE],boundMax:[-Number.MAX_VALUE,-Number.MAX_VALUE,-Number.MAX_VALUE]};if(C){let R,E=((d=e.extras)===null||d===void 0?void 0:d.targetNames)||[];R=m.targets,C.forEach((P,F)=>{let b=E[F]||`target_${F}`,O=new Map;R[b]=O;let w=this.getBufferwithAccessorIndex(P.POSITION),U=this.getBufferwithAccessorIndex(P.NORMAL),B=this.getBufferwithAccessorIndex(P.TANGENT);if(w&&(O.set("POSITION",w),m.position=!0,l)){let j=l.length/3;for(let X=0;X<j;X++){let G=X*3,z=l[G]+w[G],W=l[G+1]+w[G+1],k=l[G+2]+w[G+2];m.boundMin[0]=Math.min(z,m.boundMin[0]),m.boundMin[1]=Math.min(W,m.boundMin[1]),m.boundMin[2]=Math.min(k,m.boundMin[2]),m.boundMax[0]=Math.max(z,m.boundMax[0]),m.boundMax[1]=Math.max(W,m.boundMax[1]),m.boundMax[2]=Math.max(k,m.boundMax[2])}}U&&(O.set("NORMAL",U),m.normal=!0),B&&(O.set("TANGENT",B),m.tangent=!0)})}let T=new Array,c=[],f=[];if(t)if(u>te)this.splitSubMeshByBonesCount(p,m,M,T,c,f),D=p.get("POSITION").length/3;else{c[0]=0,f[0]=M.length,T[0]=new Uint16Array(u);for(let R=0;R<u;R++)T[0][R]=R}else c[0]=0,f[0]=M.length;let y=S.toString(),N=new Fe;o.push(N),N.attributeMap=p,N.boundMax=x.max,N.boundMin=x.min,N.morphtargets=m,N.indices=M,N.vertexCount=D,N.vertexDecler=y,N.boneIndicesList=T,N.subIndexStartArray=c,N.subIndexCountArray=f}),this.parseMeshwithSubMeshData(o,r),this.applyglTFSkinData(r,o,t),this.applyMorphTarget(r,o),r}calSkinnedSpriteLocalBounds(e){let t=e.getComponent(n.SkinnedMeshRenderer),r=e.getComponent(n.MeshFilter).sharedMesh,a=t.rootBone.transform.worldMatrix,u=new n.Matrix4x4;a.invert(u);let o=r.getIndices(),i=[],d=[],h=[];r.getPositions(i),r.getBoneIndices(d),r.getBoneWeights(h);let S=[];r._subMeshes.forEach((C,m)=>{C._boneIndicesList.forEach((c,f)=>{let y=C._subIndexBufferStart[f],R=C._subIndexBufferCount[f]+y;for(let E=y;E<R;E++){let P=o[E],F=d[P],b=c[F.x],O=c[F.y],w=c[F.z],U=c[F.w];S[P]=new n.Vector4(b,O,w,U)}})});let p=r._inverseBindPoses,_=t.bones,l=[],D=new n.Matrix4x4;_.forEach((C,m)=>{l[m]=new n.Matrix4x4,n.Matrix4x4.multiply(u,C.transform.worldMatrix,D),n.Matrix4x4.multiply(D,p[m],l[m])});let M=new n.Matrix4x4,x=new n.Vector3,A=new n.Vector3(Number.MAX_VALUE,Number.MAX_VALUE,Number.MAX_VALUE),g=new n.Vector3(-Number.MAX_VALUE,-Number.MAX_VALUE,-Number.MAX_VALUE);for(let C=0;C<i.length;C++){let m=i[C],T=S[C],c=h[C];if(T&&c){for(let f=0;f<16;f++)M.elements[f]=l[T.x].elements[f]*c.x,M.elements[f]+=l[T.y].elements[f]*c.y,M.elements[f]+=l[T.z].elements[f]*c.z,M.elements[f]+=l[T.w].elements[f]*c.w;n.Vector3.transformV3ToV3(m,M,x),n.Vector3.min(A,x,A),n.Vector3.max(g,x,g)}}i=null,d=h=S=null,o=null,l=null,t.localBounds.setMin(A),t.localBounds.setMax(g),t.localBounds=t.localBounds}fixSkinnedSprite(e,t){let r=this._data.skins[e.skin],s=t.getComponent(n.SkinnedMeshRenderer);r.joints.forEach(a=>{let u=this._nodes[a];s.bones.push(u)}),r.skeleton==null&&(r.skeleton=r.joints[0]),s.rootBone=this._nodes[r.skeleton],s.bones=s.bones,this.calSkinnedSpriteLocalBounds(t)}getAnimationRoot(e){const t=(a,u)=>{if(!a)return!1;if(a.indexOf(u)==-1)for(let o=0;o<a.length;o++){let i=this._data.nodes[a[o]];if(t(i.children,u))return!0}return!0};let s=e[0].target.node;for(let a=0;a<this._data.scenes.length;a++){let u=this._data.scenes[a];if(t(u.nodes,s))return this._scenes[a]}return null}getAnimationPath(e,t){let r=[];if(e==t)return r;let s=t;for(;s.parent!=e;)s=s.parent,r.push(s.name);return r=r.reverse(),r.push(t.name),r}loadAnimations(e){e&&e.forEach((t,r)=>{this.loadAnimation(t)})}loadAnimation(e){return this.createAnimator(e)}createAnimator(e){let t=e.channels;e.samplers;let r=this.getAnimationRoot(t);if(!r)return null;let s=r.getComponent(n.Animator);if(!s){s=r.addComponent(n.Animator);let d=new n.AnimatorControllerLayer("AnimatorLayer");s.addControllerLayer(d),d.defaultWeight=1}let a=this.createAnimatorClip(e,r),u=s.getControllerLayer(),o=a.name;u.getAnimatorState(o)&&(o=a.name=`${o}_${this.generateId(o)}`);let i=new n.AnimatorState;return i.name=o,i.clip=a,u.addState(i),u.defaultState=i,u.playOnWake=!0,s}createAnimatorClip(e,t){let r=new n.AnimationClip,s=0,a=e.channels,u=e.samplers,o=[];a.forEach((p,_)=>{var l;let D=p.target,M=u[p.sampler],x=D.path,A=this.getBufferwithAccessorIndex(M.input),g=this.getBufferwithAccessorIndex(M.output),C=new Float32Array(A),m=new Float32Array(g),T=this._nodes[D.node],c=this.getAnimationPath(t,T);if(x=="weights"){let f=(l=T.getComponent(n.MeshFilter))===null||l===void 0?void 0:l.sharedMesh;if(f&&f.morphTargetData){let y=T.getComponent(n.SkinnedMeshRenderer)?"SkinnedMeshRenderer":"MeshRenderer",N=f.morphTargetData,R=N.channelCount;if(m.length/C.length==R)for(let E=0;E<R;E++){let F=N.getMorphChannelbyIndex(E).name,b={};o.push(b),b.paths=c,b.interpolation=M.interpolation,b.timeArray=C,b.valueArray=new Float32Array(C.length);for(let O=0;O<C.length;O++)b.valueArray[O]=m[O*R+E];b.propertyOwner=y,b.propertise=[],b.propertise.push("morphTargetValues"),b.propertise.push(F),b.propertyLength=b.propertise.length,b.type=0,b.callbackFunc="_changeMorphTargetValue",b.callbackParams=[F],b.propertyChangePath="morphTargetValues",b.duration=b.timeArray[b.timeArray.length-1],s=Math.max(s,b.duration)}}}else{let f={};o.push(f),f.timeArray=C,f.valueArray=m;let y=M.interpolation;switch(f.interpolation=y,f.paths=c,x){case"translation":f.propertyOwner="transform",f.propertyLength=1,f.propertise=[],f.propertise.push("localPosition"),f.type=1;break;case"rotation":f.propertyOwner="transform",f.propertyLength=1,f.propertise=[],f.propertise.push("localRotation"),f.type=2;break;case"scale":f.propertyOwner="transform",f.propertyLength=1,f.propertise=[],f.propertise.push("localScale"),f.type=3;break}f.duration=f.timeArray[f.timeArray.length-1],s=Math.max(s,f.duration)}}),r.name=e.name?e.name:`Animation_${this.generateId("Animation")}`,r._duration=s,r.islooping=!0,r._frameRate=30;let i=o.length,d=r._nodes;d.count=i;let h=r._nodesMap={},S=r._nodesDic={};for(let p=0;p<i;p++){let _=new n.KeyframeNode,l=o[p];d.setNodeByIndex(p,_),_._indexInList=p;let D=_.type=l.type,M=l.paths.length;_._setOwnerPathCount(M);let x=l.paths;for(let c=0;c<M;c++)_._setOwnerPathByIndex(c,x[c]);let A=_._joinOwnerPath("/"),g=h[A];g||(h[A]=g=[]),g.push(_),_.propertyOwner=l.propertyOwner;let C=l.propertyLength;_._setPropertyCount(C);for(let c=0;c<C;c++)_._setPropertyByIndex(c,l.propertise[c]);let m=A+"."+_.propertyOwner+"."+_._joinProperty(".");S[m]=m,_.fullPath=m,_.callbackFunData=l.callbackFunc,_.callParams=l.callbackParams,_.propertyChangePath=l.propertyChangePath;let T=l.timeArray.length;for(let c=0;c<T;c++)switch(D){case 0:let f=new n.FloatKeyframe;switch(_._setKeyframeByIndex(c,f),f.time=l.timeArray[c],l.interpolation){case"CUBICSPLINE":f.value=l.valueArray[3*c+1],f.inTangent=l.valueArray[3*c+0],f.outTangent=l.valueArray[3*c+2];break;case"STEP":f.value=l.valueArray[c],f.inTangent=1/0,f.outTangent=1/0;break;case"LINEAR":default:{f.value=l.valueArray[c];let B=c==0?c:c-1,j=l.timeArray[B],X=l.valueArray[B],G=B==c?1:f.time-j;f.inTangent=(f.value-X)/G;let z=c==T-1?c:c+1,W=l.timeArray[z],k=l.valueArray[z],H=z==c?1:W-f.time;f.outTangent=(k-f.value)/H,B==c&&(f.inTangent=f.outTangent),z==c&&(f.outTangent=f.inTangent)}break}break;case 1:case 3:case 4:let y=new n.Vector3Keyframe;_._setKeyframeByIndex(c,y);let N=y.time=l.timeArray[c],R=y.inTangent,E=y.outTangent,P=y.value;switch(l.interpolation){case"CUBICSPLINE":P.setValue(l.valueArray[9*c+3],l.valueArray[9*c+4],l.valueArray[9*c+5]),R.setValue(l.valueArray[9*c+0],l.valueArray[9*c+1],l.valueArray[9*c+2]),E.setValue(l.valueArray[9*c+6],l.valueArray[9*c+7],l.valueArray[9*c+8]);break;case"STEP":P.setValue(l.valueArray[3*c],l.valueArray[3*c+1],l.valueArray[3*c+2]),R.setValue(1/0,1/0,1/0),E.setValue(1/0,1/0,1/0);break;case"LINEAR":default:{P.setValue(l.valueArray[3*c],l.valueArray[3*c+1],l.valueArray[3*c+2]);let B=c==0?c:c-1,j=l.timeArray[B],X=l.valueArray[3*B],G=l.valueArray[3*B+1],z=l.valueArray[3*B+2],W=B==c?1:N-j;R.x=(P.x-X)/W,R.y=(P.y-G)/W,R.z=(P.z-z)/W;let k=c==T-1?c:c+1,H=l.timeArray[k],ee=l.valueArray[3*k],Y=l.valueArray[3*k+1],Z=l.valueArray[3*k+2],$=k==c?1:H-N;E.x=(ee-P.x)/$,E.y=(Y-P.y)/$,E.z=(Z-P.z)/$,B==c&&E.cloneTo(R),k==c&&R.cloneTo(E)}break}break;case 2:let F=new n.QuaternionKeyframe;_._setKeyframeByIndex(c,F);let b=F.time=l.timeArray[c],O=F.inTangent,w=F.outTangent,U=F.value;switch(l.interpolation){case"CUBICSPLINE":U.set(l.valueArray[12*c+4],l.valueArray[12*c+5],l.valueArray[12*c+6],l.valueArray[12*c+7]),O.setValue(l.valueArray[12*c+0],l.valueArray[12*c+1],l.valueArray[12*c+2],l.valueArray[12*c+3]),w.setValue(l.valueArray[12*c+8],l.valueArray[12*c+9],l.valueArray[12*c+10],l.valueArray[12*c+11]);break;case"STEP":U.set(l.valueArray[4*c+0],l.valueArray[4*c+1],l.valueArray[4*c+2],l.valueArray[4*c+3]),O.setValue(1/0,1/0,1/0,1/0),w.setValue(1/0,1/0,1/0,1/0);break;case"LINEAR":default:{U.set(l.valueArray[4*c+0],l.valueArray[4*c+1],l.valueArray[4*c+2],l.valueArray[4*c+3]);let B=c==0?c:c-1,j=l.timeArray[B],X=l.valueArray[4*B],G=l.valueArray[4*B+1],z=l.valueArray[4*B+2],W=l.valueArray[4*B+3],k=B==c?1:b-j;O.x=(U.x-X)/k,O.y=(U.y-G)/k,O.z=(U.z-z)/k,O.w=(U.w-W)/k;let H=c==T-1?c:c+1,ee=l.timeArray[H],Y=l.valueArray[4*H],Z=l.valueArray[4*H+1],$=l.valueArray[4*H+2],Q=l.valueArray[4*H+3];U.x*Y+U.y*Z+U.z*$+U.w*Q<0&&(Y*=-1,Z*=-1,$*=-1,Q*=-1,l.valueArray[4*H]=Y,l.valueArray[4*H+1]=Z,l.valueArray[4*H+2]=$,l.valueArray[4*H+3]=Q);let L=H==c?1:ee-b;w.x=(Y-U.x)/L,w.y=(Z-U.y)/L,w.z=($-U.z)/L,w.w=(Q-U.w)/L,B==c&&w.cloneTo(O),H==c&&O.cloneTo(w)}break}break}}return o=null,r}}V._Extensions={};class Fe{constructor(){}}n.Laya.addInitCallback(()=>v.init());const re="KHR_materials_anisotropy";class ne{constructor(e){this.name=re,this._resource=e}loadAdditionTextures(e,t){let r=this._resource.data.materials,s=this._resource.data.textures;if(r&&s){let a=[];return r.forEach(u=>{var o;let i=(o=u.extensions)===null||o===void 0?void 0:o.KHR_materials_anisotropy;if(i&&i.anisotropyTexture){let d=this._resource.loadTextureFromInfo(i.anisotropyTexture,!1,e,t);a.push(d)}}),Promise.all(a)}else return Promise.resolve()}additionMaterialProperties(e,t){var r,s;let a=e.extensions.KHR_materials_anisotropy,u=(r=a.anisotropyStrength)!==null&&r!==void 0?r:0,o=(s=a.anisotropyRotation)!==null&&s!==void 0?s:0;if(t.setDefine(n.PBRShaderLib.DEFINE_ANISOTROPY,!0),t.setFloat("u_AnisotropyStrength",u),t.setFloat("u_AnisotropyRotation",o),a.anisotropyTexture){let i=this._resource.getTextureWithInfo(a.anisotropyTexture);t.setTexture("u_AnisotropyTexture",i),t.setDefine(v.Define_AnisotropyMap,!0)}}}V.registerExtension(re,I=>new ne(I));const se="KHR_materials_clearcoat";class ae{constructor(e){this.name=se,this._resource=e}loadAdditionTextures(e,t){let r=this._resource.data.materials,s=this._resource.data.textures;if(r&&s){let a=[];return r.forEach(u=>{var o;let i=(o=u.extensions)===null||o===void 0?void 0:o.KHR_materials_clearcoat;if(i){if(i.clearcoatTexture){let d=this._resource.loadTextureFromInfo(i.clearcoatTexture,!1,e,t);a.push(d)}if(i.clearcoatRoughnessTexture){let d=this._resource.loadTextureFromInfo(i.clearcoatRoughnessTexture,!1,e,t);a.push(d)}if(i.clearcoatNormalTexture){let d=this._resource.loadTextureFromInfo(i.clearcoatNormalTexture,!1,e,t);a.push(d)}}}),Promise.all(a)}else return Promise.resolve()}additionMaterialProperties(e,t){var r,s,a;let u=e.extensions.KHR_materials_clearcoat,o=(r=u.clearcoatFactor)!==null&&r!==void 0?r:0,i=(s=u.clearcoatRoughnessFactor)!==null&&s!==void 0?s:0;if(t.setDefine(n.PBRShaderLib.DEFINE_CLEARCOAT,!0),t.setFloat("u_ClearCoatFactor",o),u.clearcoatTexture&&this._resource.setMaterialTextureProperty(t,u.clearcoatTexture,"u_ClearCoatTexture",v.Define_ClearCoatMap,"u_ClearCoatMapTransform",v.Define_ClearCoatMapTransform),t.setFloat("u_ClearCoatRoughness",i),u.clearcoatRoughnessTexture&&this._resource.setMaterialTextureProperty(t,u.clearcoatRoughnessTexture,"u_ClearCoatRoughnessTexture",v.Define_ClearCoatRoughnessMap,"u_ClearCoatRoughnessMapTransform",v.Define_ClearCoatRoughnessMapTransform),u.clearcoatNormalTexture){t.setDefine(n.PBRShaderLib.DEFINE_CLEARCOAT_NORMAL,!0),this._resource.setMaterialTextureProperty(t,u.clearcoatNormalTexture,"u_ClearCoatNormalTexture",null,"u_ClearCoatNormalMapTransform",v.Define_ClearCoatNormalMapTransform);let d=(a=u.clearcoatNormalTexture.scale)!==null&&a!==void 0?a:1;t.setFloat("u_ClearCoatNormalScale",d)}}}V.registerExtension(se,I=>new ae(I));const oe="KHR_materials_emissive_strength";class ie{constructor(e){this.name=oe,this._resource=e}additionMaterialProperties(e,t){var r;let a=(r=e.extensions.KHR_materials_emissive_strength.emissiveStrength)!==null&&r!==void 0?r:1;t.setFloat("u_EmissionStrength",a)}}V.registerExtension(oe,I=>new ie(I));const le="KHR_materials_ior";class ue{constructor(e){this.name=le,this._resource=e}additionMaterialProperties(e,t){var r;let a=(r=e.extensions.KHR_materials_ior.ior)!==null&&r!==void 0?r:1.5;t.setDefine(n.PBRShaderLib.DEFINE_IOR,!0),t.setFloat("u_Ior",a)}}V.registerExtension(le,I=>new ue(I));const ce="KHR_materials_iridescence";class fe{constructor(e){this.name=ce,this._resource=e}loadAdditionTextures(e,t){let r=this._resource.data.materials,s=this._resource.data.textures;if(r&&s){let a=[];return r.forEach(u=>{var o;let i=(o=u.extensions)===null||o===void 0?void 0:o.KHR_materials_iridescence;if(i){if(i.iridescenceTexture){let d=this._resource.loadTextureFromInfo(i.iridescenceTexture,!1,e,t);a.push(d)}if(i.iridescenceThicknessTexture){let d=this._resource.loadTextureFromInfo(i.iridescenceThicknessTexture,!1,e,t);a.push(d)}}}),Promise.all(a)}else return Promise.resolve()}additionMaterialProperties(e,t){var r,s,a,u;let o=e.extensions.KHR_materials_iridescence,i=(r=o.iridescenceFactor)!==null&&r!==void 0?r:0,d=(s=o.iridescenceIor)!==null&&s!==void 0?s:1.3,h=(a=o.iridescenceThicknessMinimum)!==null&&a!==void 0?a:100,S=(u=o.iridescenceThicknessMaximum)!==null&&u!==void 0?u:400;t.setDefine(n.PBRShaderLib.DEFINE_IRIDESCENCE,!0),t.setFloat("u_IridescenceFactor",i),t.setFloat("u_IridescenceIor",d),t.setFloat("u_IridescenceThicknessMinimum",h),t.setFloat("u_IridescenceThicknessMaximum",S),o.iridescenceTexture&&this._resource.setMaterialTextureProperty(t,o.iridescenceTexture,"u_IridescenceTexture",v.Define_IridescenceMap,"u_IridescenceMapTransform",v.Define_IridescenceMapTransform),o.iridescenceThicknessTexture&&this._resource.setMaterialTextureProperty(t,o.iridescenceThicknessTexture,"u_IridescenceThicknessTexture",v.Define_IridescenceThicknessMap,"u_IridescenceThicknessMapTransform",v.Define_IridescenceThicknessMapTransform)}}V.registerExtension(ce,I=>new fe(I));const he="KHR_materials_sheen";class de{constructor(e){this.name=he,this._resource=e}loadAdditionTextures(e,t){let r=this._resource.data.materials,s=this._resource.data.textures;if(r&&s){let a=[];return r.forEach(u=>{var o;let i=(o=u.extensions)===null||o===void 0?void 0:o.KHR_materials_sheen;if(i){if(i.sheenColorTexture){let h=this._resource.loadTextureFromInfo(i.sheenColorTexture,!1,e,t);a.push(h)}if(i.sheenRoughnessTexture){let h=this._resource.loadTextureFromInfo(i.sheenRoughnessTexture,!1,e,t);a.push(h)}}}),Promise.all(a)}else return Promise.resolve()}additionMaterialProperties(e,t){var r;let s=e.extensions.KHR_materials_sheen;t.setDefine(n.PBRShaderLib.DEFINE_SHEEN,!0);let a=new n.Vector3(0,0,0);s.sheenColorFactor&&a.fromArray(s.sheenColorFactor);let u=(r=s.sheenRoughnessFactor)!==null&&r!==void 0?r:0;t.setVector3("u_SheenColorFactor",a),t.setFloat("u_SheenRoughness",u),s.sheenColorTexture&&this._resource.setMaterialTextureProperty(t,s.sheenColorTexture,"u_SheenColorTexture",v.Define_SheenColorMap,"u_SheenColorMapTransform",v.Define_SheenColorMapTransform),s.sheenRoughnessTexture&&this._resource.setMaterialTextureProperty(t,s.sheenRoughnessTexture,"u_SheenRoughnessTexture",v.Define_SheenRoughnessMap,"u_SheenRoughnessMapTransform",v.Define_SheenRoughnessMapTransform)}}V.registerExtension(he,I=>new de(I));const pe="KHR_materials_specular";class me{constructor(e){this.name=pe,this._resource=e}loadAdditionTextures(e,t){let r=[],s=this._resource.data.materials,a=this._resource.data.textures;return s&&a&&s.forEach(u=>{var o;let i=(o=u.extensions)===null||o===void 0?void 0:o.KHR_materials_specular;if(i){if(i.specularTexture){let h=this._resource.loadTextureFromInfo(i.specularTexture,!1,e,t);r.push(h)}if(i.specularColorTexture){let h=this._resource.loadTextureFromInfo(i.specularColorTexture,!0,e,t);r.push(h)}}}),Promise.all(r)}additionMaterialProperties(e,t){var r;let s=e.extensions.KHR_materials_specular,a=(r=s.specularFactor)!==null&&r!==void 0?r:1,u=new n.Vector3(1,1,1);s.specularColorFactor&&u.fromArray(s.specularColorFactor),t.setDefine(n.Shader3D.getDefineByName("SPECULAR"),!0),t.setFloat("u_SpecularFactor",a),t.setVector3("u_SpecularColorFactor",u),s.specularTexture&&this._resource.setMaterialTextureProperty(t,s.specularTexture,"u_SpecularFactorTexture",v.Define_SpecularFactorMap,"u_SpecularFactorMapTransfrom",v.Define_SpecularFactorMapTransform),s.specularColorTexture&&this._resource.setMaterialTextureProperty(t,s.specularColorTexture,"u_SpecularColorTexture",v.Define_SpecularColorMap,"u_SpecularColorMapTransform",v.Define_SpecularColorMapTransform)}}V.registerExtension(pe,I=>new me(I));const _e="KHR_materials_transmission";class xe{constructor(e){this.name=_e,this._resource=e}loadAdditionTextures(e,t){let r=this._resource.data.materials,s=this._resource.data.textures;if(r&&s){let a=[];return r.forEach(u=>{var o;let i=(o=u.extensions)===null||o===void 0?void 0:o.KHR_materials_transmission;if(i&&i.transmissionTexture){let h=this._resource.loadTextureFromInfo(i.transmissionTexture,!1,e,t);a.push(h)}}),Promise.all(a)}else return Promise.resolve()}additionMaterialProperties(e,t){var r;let s=e.extensions.KHR_materials_transmission,a=(r=s.transmissionFactor)!==null&&r!==void 0?r:0;t.materialRenderMode=n.MaterialRenderMode.RENDERMODE_CUSTOME,t.renderQueue=3e3,t.setDefine(n.PBRShaderLib.DEFINE_TRANSMISSION,!0),t.setFloat("u_TransmissionFactor",a),s.transmissionTexture&&this._resource.setMaterialTextureProperty(t,s.transmissionTexture,"u_TransmissionTexture",v.Define_TransmissionMap,"u_TransmissionMapTransform",v.Define_TransmissionMapTransform)}}V.registerExtension(_e,I=>new xe(I));const Te="KHR_materials_unlit";class Se{constructor(e){this.name=Te,this._resource=e}createMaterial(e){let t=new n.UnlitMaterial,r=e.pbrMetallicRoughness;if(r){if(r.baseColorFactor){let s=t.albedoColor;s.fromArray(r.baseColorFactor),s.toGamma(s),t.albedoColor=s}r.baseColorTexture&&(t.albedoTexture=this._resource.getTextureWithInfo(r.baseColorTexture))}return this._resource.applyMaterialRenderState(e,t),t}}V.registerExtension(Te,I=>new Se(I));const ge="KHR_materials_volume";class Me{constructor(e){this.name=ge,this._resource=e}loadAdditionTextures(e,t){let r=this._resource.data.materials,s=this._resource.data.textures;if(r&&s){let a=[];return r.forEach(u=>{var o;let i=(o=u.extensions)===null||o===void 0?void 0:o.KHR_materials_volume;if(i&&i.thicknessTexture){let h=this._resource.loadTextureFromInfo(i.thicknessTexture,!1,e,t);a.push(h)}}),Promise.all(a)}else return Promise.resolve()}additionMaterialProperties(e,t){var r,s;let a=e.extensions.KHR_materials_volume;t.setDefine(n.PBRShaderLib.DEFINE_THICKNESS,!0);let u=(r=a.thicknessFactor)!==null&&r!==void 0?r:0,o=(s=a.attenuationDistance)!==null&&s!==void 0?s:65504;t.setFloat("u_VolumeThicknessFactor",u),t.setFloat("u_VolumeAttenuationDistance",o);let i=new n.Vector3(1,1,1);a.attenuationColor&&i.fromArray(a.attenuationColor),t.setVector3("u_VolumeAttenuationColor",i),a.thicknessTexture&&this._resource.setMaterialTextureProperty(t,a.thicknessTexture,"u_VolumeThicknessTexture",v.Define_VolumeThicknessMap,"u_VoluemThicknessMapTransform",v.Define_VolumeThicknessMapTransform)}}V.registerExtension(ge,I=>new Me(I));const Ce="KHR_texture_transform",Ae=new n.Matrix3x3,Re=new n.Matrix3x3,q=new n.Vector2,J=new n.Vector2;class De{constructor(e){this.name=Ce,this._resource=e}createTransform(e){var t;q.setValue(0,0),e.offset&&q.fromArray(e.offset),n.Matrix3x3.createFromTranslation(q,Ae);let r=(t=e.rotation)!==null&&t!==void 0?t:0;n.Matrix3x3.createFromRotation(-r,Re),J.setValue(1,1),e.scale&&J.fromArray(e.scale);let s=new n.Matrix3x3;return n.Matrix3x3.multiply(Ae,Re,s),s.scale(J,s),s}loadExtensionTextureInfo(e){var t;let r=(t=e.extensions)===null||t===void 0?void 0:t.KHR_texture_transform,s=this.createTransform(r),a=r.texCoord;return{transform:s,texCoord:a}}}V.registerExtension(Ce,I=>new De(I));class Oe{load(e){return e.loader.fetch(e.url,"json",e.progress.createCallback(.5),e.options).then(t=>{let r=new V;return r._parse(t,e.url,e.progress).then(()=>r.onLoad())})}}n.Loader.registerLoader(["gltf"],Oe);class Be{load(e){return e.loader.fetch(e.url,"arraybuffer",e.progress.createCallback(.5),e.options).then(t=>{let r=new V;return r._parseglb(t,e.url,e.progress).then(()=>r.onLoad())})}}n.Loader.registerLoader(["glb"],Be),K.KHR_materials_anisotropy=ne,K.KHR_materials_clearcoat=ae,K.KHR_materials_emissive_strength=ie,K.KHR_materials_ior=ue,K.KHR_materials_iridescence=fe,K.KHR_materials_sheen=de,K.KHR_materials_specular=me,K.KHR_materials_transmission=xe,K.KHR_materials_unlit=Se,K.KHR_materials_volume=Me,K.KHR_texture_transform=De,K.glTFResource=V,K.glTFShader=v})(window.Laya=window.Laya||{},Laya);
