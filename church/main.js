import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

var uniforms = {
    uTime: { value: 0 },
    uAmplitude: { value: 0.2 },
    uSpeed: { value: 1.0 },
    uColorIntensity: { value: 0.5 }
};

var vertexShader = `
uniform float uTime;
uniform float uAmplitude;
uniform float uSpeed;
varying float vElevation;

void main() {
    vec3 pos = position;
    float wave = sin(pos.x * 3.0 + uTime * uSpeed) * cos(pos.y * 2.0 + uTime * 0.7 * uSpeed) * uAmplitude;
    pos.z += wave;
    vElevation = wave;
    vec4 modelPos = modelMatrix * vec4(pos, 1.0);
    vec4 viewPos = viewMatrix * modelPos;
    gl_Position = projectionMatrix * viewPos;
}
`;

var fragmentShader = `
uniform float uColorIntensity;
uniform vec3 uColor;
varying float vElevation;

void main() {
    float intensity = 0.5 + vElevation * 5.0 * uColorIntensity;
    vec3 color = vec3(0.1, 0.3, 0.8) * intensity;
    color += vec3(0.2, 0.6, 1.0) * (1.0 - intensity) * 0.3;
    gl_FragColor = vec4(color, 1.0);
}
`;

var textureShader = `
uniform sampler2D uTexture;
uniform float uTime;
varying vec2 vUv;

void main() {
    vec2 uv = vUv;
    uv.x += sin(uTime) * 0.05;
    vec4 texColor = texture2D(uTexture, uv);
    gl_FragColor = texColor;
}
`;

function renderScene(settings) {
  // 1. Scene instellen
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(settings.sceneBackground); // Donkergrijze achtergrond om het model goed te zien
  
  // 2. Camera instellen
  const camera = new THREE.PerspectiveCamera(
    750,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  camera.position.set(0, 1.0, 4);
  
  // 3. Renderer instellen met de juiste kleurruimte (sRGB)
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace; // Zorgt dat PBR/GLTF materialen de juiste kleuren hebben
  document.body.appendChild(renderer.domElement);
  
  // 4. OrbitControls toevoegen om rond het model te kunnen draaien/zoomen
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
   
  var material = new THREE.ShaderMaterial(
  {
    uniforms: uniforms,
    vertexShader: vertexShader,
    fragmentShader: fragmentShader,
    side: THREE.DoubleSide,
    wireframe: false
  });

  var geometry = new THREE.PlaneGeometry(50, 50, 500, 500);
  geometry.rotateX(-Math.PI / 2);
  var mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  // 7. Venster schalen afhandelen
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  
  var clock = new THREE.Clock();
  if (document.getElementById("amplitude")) {
    document.getElementById("amplitude").addEventListener("input", function() {
      uniforms.uAmplitude.value = parseFloat(this.value);
      document.getElementById("ampVal").textContent = this.value;
    });
  }
  if (document.getElementById("speed")) {
    document.getElementById("speed").addEventListener("input", function() {
        uniforms.uSpeed.value = parseFloat(this.value);
        document.getElementById("spdVal").textContent = this.value;
    });
  }
  if (document.getElementById("colorIntensity")) {
    document.getElementById("colorIntensity").addEventListener("input", function() {
        uniforms.uColorIntensity.value = parseFloat(this.value);
        document.getElementById("colVal").textContent = this.value;
    });
  }
  const loader = new GLTFLoader();
  settings.models.forEach(modelInfo => loadModel(modelInfo));
  createLights();
  const sunLight = createSunlight();
  var orbitStart = new Date().getTime();
  var orbitEnd = null;
  
  animate();
  
  function loadModel(modelInfo) {
    loader.load(
      modelInfo.path,
      (gltf) => {
        const model = gltf.scene;
        model.scale.x = model.scale.x * modelInfo.scale;
        model.scale.y = model.scale.y * modelInfo.scale;
        model.scale.z = model.scale.z * modelInfo.scale;
        
        let box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        model.position.sub(center);
        model.position.x += modelInfo.position.x;
        model.position.y += modelInfo.position.y;
        model.position.z += modelInfo.position.z;
        
        scene.add(model);
       // console.log('Model succesvol geladen!', model);
        return;
      },
      (xhr) => {
        // Voortgang in console
        if (xhr.lengthComputable) {
          const percentComplete = (xhr.loaded / xhr.total) * 100;
          console.log(`Laden ${modelInfo.path}: ${Math.round(percentComplete)}%`);
        }
      },
      (error) => {
        console.error('Er is een fout opgetreden bij het laden van het model:', error);
      }
    );
  }

  function createSunlight() {
    var sunLight = new THREE.DirectionalLight(0xffd0d0, settings.sunStrength);
    sunLight.position.set(settings.sunDistance / 5, settings.sunDistance, settings.sunDistance);
    scene.add(sunLight);
    
    return sunLight;
  }
  
  function createLights() {
    // 6. Belichting toevoegen (Essentieel voor GLTF / MeshStandardMaterial)
    // Omgevingslicht voor algemene helderheid
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
    scene.add(ambientLight);
    
    // Hemellicht voor zachte schaduwen/nuance
    /*const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 2.0);
    hemiLight.position.set(0, 60, 0);
    scene.add(hemiLight);*/
    
    // Richtingslicht voor diepte en highlights
    
    const dirLightRedBack = new THREE.DirectionalLight(settings.shadowColor, 1.5);
    dirLightRedBack.position.set(0, 0, -0.2);
    scene.add(dirLightRedBack);
    
    const dirLightRedFront = new THREE.DirectionalLight(settings.shadowColor, 1.5);
    dirLightRedFront.position.set(0, 0, 0.2);
    scene.add(dirLightRedFront);
  }
  
  // 8. Animatieloop
  var lightRad = 0;
  var lightRadStep = Math.PI / (720 * (settings.dayLengthInSeconds / 24));
  
  
  function animate() {
    requestAnimationFrame(animate);
    
    sunLight.position.x = -Math.cos(lightRad) * (settings.sunDistance / 5);
    sunLight.position.y = Math.sin(lightRad) * (settings.sunDistance * 10);
    sunLight.position.z = Math.cos(lightRad) * settings.sunDistance;
    lightRad += lightRadStep;
    if (!orbitEnd && lightRad >= 2 * Math.PI) {
      orbitEnd = new Date().getTime();
      let orbitDuration = (orbitEnd - orbitStart) / 1000;
      //console.log("Orbit s,e,d", orbitStart, orbitEnd, orbitDuration)
    }
    
    uniforms.uTime.value = clock.getElapsedTime();
  
    controls.update(); // Noodzakelijk als enableDamping = true
    
    renderer.render(scene, camera);
  }
}
  
const sceneSettings = {
  models: [
    {
      path: 'public/treehouse.glb',
      position: {
        x: 0,
        y: 0.29,
        z: -0.65
      },
      scale: 0.5,
    },
    {
      path: 'public/church.glb',
      position: {
        x: 0,
        y: 0.2,
        z: 0
      },
      scale: 1
    },
    {
      path: 'public/kerstboom.glb',
      position: {
        x: 0,
        y: 1,
        z: 1
      },
      scale: 1
    }
  ],
  sceneBackground: 0x202020,
  shadowColor: 0xff80f0,
  sunStrength: 55,
  sunDistance: 50,
  dayLengthInSeconds: 12
}

renderScene(sceneSettings);