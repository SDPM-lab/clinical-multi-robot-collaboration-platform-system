import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root=dirname(fileURLToPath(import.meta.url));
const frontend=process.argv[2] ? resolve(process.argv[2]) : resolve(root,"../../../frontend");
const filmVersion=Number(process.argv[3]||1);
const filmV2=filmVersion>=2;
const output=resolve(root,filmVersion>1?`../../public/robot-status-authentic-ui-v${filmVersion}`:"../../public/robot-status-authentic-ui");
const fromFrontend=createRequire(resolve(frontend,"package.json"));
const {build}=await import(pathToFileURL(fromFrontend.resolve("vite")));
const {default:vue}=await import(pathToFileURL(fromFrontend.resolve("@vitejs/plugin-vue")));
const cameraHook={
  name:"film-viewport-control",
  enforce:"pre",
  transform(source,id) {
    if(!id.endsWith("/components/robot-status/RobotViewport.vue")) return;
    const hook=`
let filmCameraDelta;
onMounted(() => host.value.addEventListener('film-camera', ({ detail }) => {
  if (!controls || !assembly) return;
  filmCameraDelta ??= camera.position.clone().sub(controls.target);
  const orbit = filmCameraDelta.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), detail.angle);
  camera.position.copy(controls.target).addScaledVector(orbit, detail.distance);
  camera.far = Math.max(100, orbit.length() * detail.distance + 10);
  camera.updateProjectionMatrix();
  controls.update();
  // Projected silhouette column of the robot for this camera (used to land the card thumbnail
  // on the model for the match cut). Works while the stage is still transparent.
  camera.updateMatrixWorld(); // project() reads matrixWorldInverse, normally refreshed only by render()
  const box = assembly.assembledBounds; // the site's own assembled-robot bounds (a THREE.Box3)
  const mid = box.getCenter(new THREE.Vector3());
  const top = new THREE.Vector3(mid.x, box.max.y, mid.z).project(camera);
  const bottom = new THREE.Vector3(mid.x, box.min.y, mid.z).project(camera);
  const centre = mid.clone().project(camera);
  const rect = renderer.domElement.getBoundingClientRect();
  window.__filmRobot = {
    cx: rect.left + (centre.x + 1) / 2 * rect.width,
    top: rect.top + (1 - top.y) / 2 * rect.height,
    bottom: rect.top + (1 - bottom.y) / 2 * rect.height,
  };
  if (detail.visible) renderer.render(scene, camera);
}));
`;
    if(!source.includes("defineExpose(")) throw new Error("RobotViewport film hook could not be mounted");
    return source.replace("renderer.render(scene, camera)", "if (!window.robotStatusFilm) renderer.render(scene, camera)").replace("defineExpose(",hook+"\ndefineExpose(");
  },
};
await build({
  root,configFile:false,base:"./",publicDir:false,plugins:[cameraHook,vue()],
  define:{__ROBOT_FILM_V2__:JSON.stringify(filmV2),__ROBOT_FILM_V3__:JSON.stringify(filmVersion===3)},
  resolve:{alias:[
    {find:/^@\/services\/taskApi\.js$/,replacement:resolve(root,"demo-source.js")},
    {find:"@",replacement:resolve(frontend,"src")},
    {find:/^vue$/,replacement:resolve(frontend,"node_modules/vue/dist/vue.runtime.esm-bundler.js")},
  ]},
  build:{outDir:output,emptyOutDir:true},
});
for (const file of ["models/draco/AGIBOT_A2D.glb","draco/draco_decoder.wasm","draco/draco_wasm_wrapper.js"]) {
  await mkdir(dirname(resolve(output,file)),{recursive:true});
  await copyFile(resolve(frontend,"public",file),resolve(output,file));
}
