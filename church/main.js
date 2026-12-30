import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const waterGeometry = new THREE.PlaneGeometry(15, 15, 512, 512);

const uniforms = {
  uTime: { value: 0 },
  uBigWavesElevation: { value: 0.1 },
  uBigWavesFrequency: { value: new THREE.Vector2(4, 1.5) },
  uBigWavesSpeed: { value: 0.75 },
  uSmallWavesElevation: { value: 0.1 },
  uSmallWavesFrequency: { value: 3 },
  uSmallWavesSpeed: { value: 0.2 },
  uSmallIterations: { value: 4.0 },
  uDepthColor: { value: new THREE.Color('#011627') },
  uSurfaceColor: { value: new THREE.Color('#2081d2') },
  uColorOffset: { value: 0.25 },
  uColorMultiplier: { value: 2.5 },
  uOpacity: { value: 0.95 },
  uShininess: { value: 50 },
  uFresnelPower: { value: 3 },
  uLightPosition: { value: new THREE.Vector3(5.0, 8.0, 5.0) }
};

const vertexShader = `
        uniform float uTime;
        uniform float uBigWavesElevation;
        uniform vec2 uBigWavesFrequency;
        uniform float uBigWavesSpeed;
        uniform float uSmallWavesElevation;
        uniform float uSmallWavesFrequency;
        uniform float uSmallWavesSpeed;
        uniform float uSmallIterations;

        varying float vElevation;
        varying vec3 vNormal;
        varying vec3 vViewPosition;
        varying vec3 vWorldPosition;

        vec4 permute(vec4 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
        vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
        vec3 fade(vec3 t) { return t*t*t*(t*(t*6.0-15.0)+10.0); }

        float cnoise(vec3 P) {
            vec3 Pi0 = floor(P); 
            vec3 Pi1 = Pi0 + vec3(1.0); 
            Pi0 = mod(Pi0, 289.0);
            Pi1 = mod(Pi1, 289.0);
            vec3 Pf0 = fract(P); 
            vec3 Pf1 = Pf0 - vec3(1.0); 
            vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);
            vec4 iy = vec4(Pi0.yy, Pi1.yy);
            vec4 iz0 = Pi0.zzzz;
            vec4 iz1 = Pi1.zzzz;
            vec4 ixy = permute(permute(ix) + iy);
            vec4 ixy0 = permute(ixy + iz0);
            vec4 ixy1 = permute(ixy + iz1);
            vec4 gx0 = ixy0 / 7.0;
            vec4 gy0 = fract(floor(gx0) / 7.0) - 0.5;
            gx0 = fract(gx0);
            vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0);
            vec4 sz0 = step(gz0, vec4(0.0));
            gx0 -= sz0 * (step(0.0, gx0) - 0.5);
            gy0 -= sz0 * (step(0.0, gy0) - 0.5);
            vec4 gx1 = ixy1 / 7.0;
            vec4 gy1 = fract(floor(gx1) / 7.0) - 0.5;
            gx1 = fract(gx1);
            vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1);
            vec4 sz1 = step(gz1, vec4(0.0));
            gx1 -= sz1 * (step(0.0, gx1) - 0.5);
            gy1 -= sz1 * (step(0.0, gy1) - 0.5);
            vec3 g000 = vec3(gx0.x,gy0.x,gz0.x);
            vec3 g100 = vec3(gx0.y,gy0.y,gz0.y);
            vec3 g010 = vec3(gx0.z,gy0.z,gz0.z);
            vec3 g110 = vec3(gx0.w,gy0.w,gz0.w);
            vec3 g001 = vec3(gx1.x,gy1.x,gz1.x);
            vec3 g101 = vec3(gx1.y,gy1.y,gz1.y);
            vec3 g011 = vec3(gx1.z,gy1.z,gz1.z);
            vec3 g111 = vec3(gx1.w,gy1.w,gz1.w);
            vec4 norm0 = taylorInvSqrt(vec4(dot(g000, g000), dot(g100, g100), dot(g010, g010), dot(g110, g110)));
            g000 *= norm0.x; g100 *= norm0.y; g010 *= norm0.z; g110 *= norm0.w;
            vec4 norm1 = taylorInvSqrt(vec4(dot(g001, g001), dot(g101, g101), dot(g011, g011), dot(g111, g111)));
            g001 *= norm1.x; g101 *= norm1.y; g011 *= norm1.z; g111 *= norm1.w;
            float n000 = dot(g000, Pf0);
            float n100 = dot(g100, vec3(Pf1.x, Pf0.yz));
            float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));
            float n110 = dot(g110, vec3(Pf1.xy, Pf0.z));
            float n001 = dot(g001, vec3(Pf0.xy, Pf1.z));
            float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));
            float n011 = dot(g011, vec3(Pf0.x, Pf1.yz));
            float n111 = dot(g111, Pf1);
            vec3 s = fade(Pf0);
            vec4 nx = mix(vec4(n000, n010, n001, n011), vec4(n100, n110, n101, n111), s.x);
            vec2 ny = mix(nx.xz, nx.yw, s.y);
            return 2.2 * mix(ny.x, ny.y, s.z);
        }

        float getElevation(vec2 pos) {
            float elevation = sin(pos.x * uBigWavesFrequency.x + uTime * uBigWavesSpeed) *
                              sin(pos.y * uBigWavesFrequency.y + uTime * uBigWavesSpeed) *
                              uBigWavesElevation;
            for(float i = 1.0; i <= uSmallIterations; i++) {
                elevation -= abs(cnoise(vec3(pos * uSmallWavesFrequency * i, uTime * uSmallWavesSpeed)) * uSmallWavesElevation / i);
            }
            return elevation;
        }

        void main() {
            vec4 modelPosition = modelMatrix * vec4(position, 1.0);
            float elevation = getElevation(modelPosition.xz);
            modelPosition.y += elevation;
            
            float shift = 0.05;
            float eX = getElevation(modelPosition.xz + vec2(shift, 0.0));
            float eZ = getElevation(modelPosition.xz + vec2(0.0, shift));
            vec3 v1 = vec3(shift, eX - elevation, 0.0);
            vec3 v2 = vec3(0.0, eZ - elevation, shift);
            vNormal = normalize(cross(v2, v1));

            vec4 viewPosition = viewMatrix * modelPosition;
            gl_Position = projectionMatrix * viewPosition;
            vElevation = elevation;
            vViewPosition = -viewPosition.xyz;
            vWorldPosition = modelPosition.xyz;
        }
`;

const fragmentShader = `
        uniform vec3 uDepthColor;
        uniform vec3 uSurfaceColor;
        uniform float uColorOffset;
        uniform float uColorMultiplier;
        uniform float uOpacity;
        uniform float uShininess;
        uniform float uFresnelPower;
        uniform vec3 uLightPosition;
        varying float vElevation;
        varying vec3 vNormal;
        varying vec3 vViewPosition;
        varying vec3 vWorldPosition;

        void main() {
            vec3 normal = normalize(vNormal);
            vec3 viewDir = normalize(vViewPosition);
            vec3 lightDir = normalize(uLightPosition - vWorldPosition);
            vec3 halfDir = normalize(lightDir + viewDir);

            float mixStrength = (vElevation + uColorOffset) * uColorMultiplier;
            vec3 waterColor = mix(uDepthColor, uSurfaceColor, clamp(mixStrength, 0.0, 1.0));

            float specular = pow(max(dot(normal, halfDir), 0.0), uShininess);
            float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), uFresnelPower);
            
            vec3 finalColor = mix(waterColor, vec3(0.8, 0.9, 1.0), fresnel * 0.4);
            finalColor += specular * 0.6;

            gl_FragColor = vec4(finalColor, uOpacity);
        }
`;

const waterMaterial = new THREE.ShaderMaterial({
  vertexShader: vertexShader,
  fragmentShader: fragmentShader,
  uniforms: uniforms,
  transparent: true,
  side: THREE.DoubleSide
});

const waterMesh = new THREE.Mesh(waterGeometry, waterMaterial);
waterMesh.rotation.x = -Math.PI * 0.5;





function renderScene(settings) {
  // 1. Scene instellen
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(settings.sceneBackground); // Donkergrijze achtergrond om het model goed te zien
  scene.add(waterMesh);
  
  // 2. Camera instellen
  const camera = new THREE.PerspectiveCamera(
    750,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  camera.position.set(0, 1.0, -4);
  
  // 3. Renderer instellen met de juiste kleurruimte (sRGB)
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace; // Zorgt dat PBR/GLTF materialen de juiste kleuren hebben
  document.body.appendChild(renderer.domElement);
  
  // 4. OrbitControls toevoegen om rond het model te kunnen draaien/zoomen
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
   
  // 7. Venster schalen afhandelen
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  
  var clock = new THREE.Clock();
  if (document.getElementById("elevation")) {
    document.getElementById("elevation").addEventListener("input", function() {
      uniforms.uBigWavesElevation.value = parseFloat(this.value);
      document.getElementById("elevationVal").textContent = this.value;
    });
  }
  if (document.getElementById("speed")) {
    document.getElementById("speed").addEventListener("input", function() {
        uniforms.uBigWavesSpeed.value = parseFloat(this.value);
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
        z: 0.6
      },
      scale: 0.5,
    },
    {
      path: 'public/church.glb',
      position: {
        x: 0,
        y: 0.28,
        z: 0
      },
      scale: 1
    },
    {
      path: 'public/kerstboom.glb',
      position: {
        x: -0.2,
        y: 1.6,
        z: 0.0
      },
      scale: 2
    }
  ],
  sceneBackground: 0x202020,
  shadowColor: 0xff80f0,
  sunStrength: 55,
  sunDistance: 50,
  dayLengthInSeconds: 12
}

renderScene(sceneSettings);