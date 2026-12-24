import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Rigid vehicle parts move together: batch equal materials without changing shape.
export function batchStaticParts(group){
 const batches=new Map();group.updateMatrixWorld(true);
 for(const mesh of [...group.children]){if(!mesh.isMesh||Array.isArray(mesh.material))continue;const key=mesh.material.uuid+':'+mesh.castShadow;const entry=batches.get(key)??{meshes:[],geometries:[],material:mesh.material,shadow:mesh.castShadow};entry.meshes.push(mesh);entry.geometries.push(mesh.geometry.clone().applyMatrix4(mesh.matrix));batches.set(key,entry);}
 for(const entry of batches.values()){if(entry.meshes.length<2){entry.geometries.forEach(g=>g.dispose());continue;}const geometry=mergeGeometries(entry.geometries,false);entry.geometries.forEach(g=>g.dispose());if(!geometry)continue;const mesh=new T.Mesh(geometry,entry.material);mesh.castShadow=entry.shadow;mesh.receiveShadow=true;entry.meshes.forEach(m=>group.remove(m));group.add(mesh);}
 return group;
}
