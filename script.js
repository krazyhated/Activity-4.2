import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as dat from 'lil-gui'

/**
 * Base
 */
// Debug
const gui = new dat.GUI()
const debugObject = {}

// Canvas
const canvas = document.querySelector('canvas.webgl')

// Scene
const scene = new THREE.Scene()

/**
 * Test sphere (placeholder)
 */
/*
const testSphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 32),
  new THREE.MeshStandardMaterial()
)
scene.add(testSphere)
*/
/**
 * Loaders
 */
const gltfLoader = new GLTFLoader()
const cubeTextureLoader = new THREE.CubeTextureLoader()

/**
 * Environment map
 */
const environmentMap = cubeTextureLoader.load([
  '/textures/environmentMaps/0/px.jpg',
  '/textures/environmentMaps/0/nx.jpg',
  '/textures/environmentMaps/0/py.jpg',
  '/textures/environmentMaps/0/ny.jpg',
  '/textures/environmentMaps/0/pz.jpg',
  '/textures/environmentMaps/0/nz.jpg'
])

environmentMap.encoding = THREE.sRGBEncoding
scene.background = environmentMap
scene.environment = environmentMap // this helps PBR materials use the env map by default

// debug control for env map intensity (applied manually to materials later)
debugObject.envMapIntensity = 1
gui.add(debugObject, 'envMapIntensity').min(0).max(10).step(0.001).name('envMapIntensity')

/**
 * Lights
 */
const directionalLight = new THREE.DirectionalLight('#ffffff', 3)
directionalLight.position.set(0.25, 3, -2.25)
directionalLight.castShadow = true
directionalLight.shadow.camera.far = 15
directionalLight.shadow.mapSize.set(1024, 1024)
directionalLight.shadow.normalBias = 0.05 // helps avoid shadow acne
scene.add(directionalLight)

// GUI for the directional light
gui.add(directionalLight, 'intensity').min(0).max(10).step(0.001).name('lightIntensity')
gui.add(directionalLight.position, 'x').min(-5).max(5).step(0.001).name('lightX')
gui.add(directionalLight.position, 'y').min(-5).max(5).step(0.001).name('lightY')
gui.add(directionalLight.position, 'z').min(-5).max(5).step(0.001).name('lightZ')

/**
 * Sizes
 */
const sizes = {
  width: window.innerWidth,
  height: window.innerHeight
}

window.addEventListener('resize', () => {
  // Update sizes
  sizes.width = window.innerWidth
  sizes.height = window.innerHeight

  // Update camera
  camera.aspect = sizes.width / sizes.height
  camera.updateProjectionMatrix()

  // Update renderer
  renderer.setSize(sizes.width, sizes.height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
})

/**
 * Camera
 */
// Base camera
const camera = new THREE.PerspectiveCamera(75, sizes.width / sizes.height, 0.1, 100)
camera.position.set(4, 1, -4)
scene.add(camera)

// Controls
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true

/**
 * Renderer
 */
const renderer = new THREE.WebGLRenderer({
  canvas: canvas,
  antialias: true
})
renderer.setSize(sizes.width, sizes.height)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

// Realistic light handling & color management
renderer.physicallyCorrectLights = true
renderer.outputEncoding = THREE.sRGBEncoding

// Tone mapping defaults & GUI
renderer.toneMapping = THREE.ReinhardToneMapping
renderer.toneMappingExposure = 3
gui.add(renderer, 'toneMapping', {
  No: THREE.NoToneMapping,
  Linear: THREE.LinearToneMapping,
  Reinhard: THREE.ReinhardToneMapping,
  Cineon: THREE.CineonToneMapping,
  ACESFilmic: THREE.ACESFilmicToneMapping
}).name('toneMapping')
gui.add(renderer, 'toneMappingExposure').min(0).max(10).step(0.001).name('exposure')

// Shadows
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap

/**
 * Utility: update materials (apply environment map intensity, enable shadows)
 */
const updateAllMaterials = () => {
  scene.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
      // Apply environment map intensity (the scene.environment already gives env lighting, but
      // many models still benefit from setting envMap and envMapIntensity manually)
      child.material.envMap = environmentMap
      child.material.envMapIntensity = debugObject.envMapIntensity

      // Ensure proper encoding for visible textures (GLTFLoader usually sets textures properly)
      if (child.material.map) {
        child.material.map.encoding = THREE.sRGBEncoding
      }

      // Enable shadows on mesh
      child.castShadow = true
      child.receiveShadow = true

      // Some materials require update call to apply envMap/envMapIntensity changes
      child.material.needsUpdate = true
    }
  })
}

/**
 * Models
 */
gltfLoader.load(
  '/models/FlightHelmet/glTF/FlightHelmet.gltf',
  (gltf) => {
    // Remove test sphere now that the model will be used
    scene.remove(testSphere)

    // Scale / position / rotation per PDF
    gltf.scene.scale.set(10, 10, 10)
    gltf.scene.position.set(0, -4, 0)
    gltf.scene.rotation.y = Math.PI * 0.5

    scene.add(gltf.scene)

    // Add GUI to rotate model around Y
    gui.add(gltf.scene.rotation, 'y').min(-Math.PI).max(Math.PI).step(0.001).name('modelRotationY')

    // Apply env map, shadows, etc.
    updateAllMaterials()
  },
  undefined,
  (error) => {
    console.error('An error happened while loading the FlightHelmet:', error)
  }
)

/**
 * Animate
 */
const tick = () => {
  // Update controls
  controls.update()

  // Render
  renderer.render(scene, camera)

  // Call tick again on the next frame
  window.requestAnimationFrame(tick)
}

tick()

/**
 * Keep envMapIntensity reactive (update materials when changed)
 */
gui.__controllers.forEach(controller => {
  // listen for changes on envMapIntensity specifically and update materials
  if (controller.property === 'envMapIntensity') {
    controller.onChange(() => updateAllMaterials())
  }
})

// 
const envController = gui.__controllers.find(c => c.property === 'envMapIntensity')
if (envController) envController.onChange(() => updateAllMaterials())


const toneController = gui.__controllers.find(c => c.property === 'toneMapping')
if (toneController) toneController.onChange(() => updateAllMaterials())
