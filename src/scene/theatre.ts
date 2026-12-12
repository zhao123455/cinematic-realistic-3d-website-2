import {
  AdditiveBlending, BufferAttribute, BufferGeometry, MathUtils, Mesh, PerspectiveCamera,
  LinearFilter, LinearMipmapNearestFilter, PlaneGeometry, Points, RepeatWrapping, Scene, ShaderMaterial, Texture, TextureLoader,
  Vector3, Vector4, WebGLRenderer,
} from 'three'
import { worlds } from '../worlds'
import { CameraRig, pixelRatio, type StageInput } from './framing'
import { particleFragment, particleVertex, worldFragment, worldVertex } from './shaders'

interface Plate {
  index: number
  key: string
  image: Texture
  relief: Texture
}

const LENS = 1450

function makeWeather() {
  const geometry = new BufferGeometry()
  const data = new Float32Array(1100 * 3)
  for (let i = 0; i < data.length; i++) data[i] = MathUtils.seededRandom(8421 + i)
  geometry.setAttribute('position', new BufferAttribute(data, 3))
  return geometry
}

function release(plate: Plate | null) {
  plate?.image.dispose()
  plate?.relief.dispose()
}

export function createTheatre(canvas: HTMLCanvasElement, read: () => StageInput) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
  if (!context) return

  const renderer = new WebGLRenderer({ canvas, context, antialias: false })
  const camera = new PerspectiveCamera(38, 16 / 9, 5, 3600)
  const scene = new Scene()
  const loader = new TextureLoader()
  const clouds = loader.load('/worlds/clouds.webp')
  clouds.wrapS = clouds.wrapT = RepeatWrapping
  const rig = new CameraRig()
  const common = {
    world: { value: 0 },
    clock: { value: 0 },
    lens: { value: LENS },
    gaze: { value: rig.pointer },
    breeze: { value: rig.breeze },
  }
  const uniforms = {
    ...common,
    picture: { value: null as Texture | null },
    previous: { value: null as Texture | null },
    relief: { value: null as Texture | null },
    previousRelief: { value: null as Texture | null },
    transition: { value: 1 },
    movement: { value: 1 },
    clouds: { value: clouds },
    eye: { value: new Vector4() },
    scarf: { value: new Vector4() },
    glow: { value: new Vector3() },
    mist: { value: new Vector3() },
  }
  const surface = new Mesh(new PlaneGeometry(1600, 900, 160, 90), new ShaderMaterial({
    uniforms,
    vertexShader: worldVertex,
    fragmentShader: worldFragment,
    depthTest: false,
    depthWrite: false,
  }))
  const dust = new Points(makeWeather(), new ShaderMaterial({
    uniforms: { ...common, density: { value: 1 } },
    vertexShader: particleVertex,
    fragmentShader: particleFragment,
    transparent: true,
    blending: AdditiveBlending,
    depthTest: false,
    depthWrite: false,
  }))
  dust.frustumCulled = surface.frustumCulled = false
  scene.add(surface, dust)

  let width = 0, height = 0, ratio = 0
  let current: Plate | null = null
  let old: Plate | null = null
  let request = ''
  let blend = 1
  let raf = 0, last = 0, lastShot: number | null = null
  let disposed = false, dirty = true

  function resize() {
    width = Math.max(canvas.clientWidth, 1)
    height = Math.max(canvas.clientHeight, 1)
    ratio = pixelRatio(width, height)
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    dirty = true
  }

  function setPlate(plate: Plate) {
    if (disposed || plate.key !== request) {
      release(plate)
      return
    }
    release(old)
    old = current
    current = plate
    current.relief.generateMipmaps = false
    current.relief.minFilter = LinearFilter
    const mipmaps = current.image.image.width > Math.max(width, height * 1.77) * ratio * 1.8
    current.image.generateMipmaps = mipmaps
    current.image.minFilter = mipmaps ? LinearMipmapNearestFilter : LinearFilter
    blend = old && old.index !== current.index && !rig.still ? 0 : 1
    uniforms.picture.value = current.image
    uniforms.relief.value = current.relief
    uniforms.previous.value = (old || current).image
    uniforms.previousRelief.value = (old || current).relief
    const data = worlds[current.index]
    uniforms.world.value = current.index
    uniforms.eye.value.fromArray(data.eye)
    uniforms.scarf.value.fromArray(data.scarf)
    uniforms.glow.value.fromArray(data.glow)
    uniforms.mist.value.fromArray(data.mist)
    dust.geometry.setDrawRange(0, [370, 840, 800, 1100][current.index])
    dirty = true
  }

  function fetchPlate(index: number, cinema: boolean) {
    const high = renderer.capabilities.maxTextureSize >= 4096 && (Math.max(width, height * 1.77) * ratio >= 1550 || cinema)
    const id = worlds[index].id
    const key = `${id}${high ? '-4k' : ''}`
    if (key === request) return
    request = key
    if (current?.key === key) return
    const load = (file: string) => loader.loadAsync(`/worlds/${file}.webp`)
    Promise.all([
      load(key).catch(() => load(id)),
      load(`${id}-relief`),
    ]).then(([image, relief]) => setPlate({ image, relief, index, key })).catch(() => {
      if (request === key) canvas.classList.remove('ready')
    })
  }

  function positionCamera(input: StageInput, dt: number) {
    const { orbitX, orbitY, viewW, viewH, focusX, focusY, motion, t } = rig.frame(width / height, input, dt)
    uniforms.clock.value = t
    uniforms.movement.value = motion ? 1 : 0
    camera.fov = 2 * Math.atan(viewH / (2 * LENS)) * 180 / Math.PI
    camera.position.set(orbitX, orbitY, LENS)
    // Off-axis projection keeps the focal plane still as the eye moves past it.
    camera.setViewOffset(viewW, viewH, focusX - orbitX, orbitY - focusY, viewW, viewH)
    dust.material.uniforms.density.value = Math.min(height * ratio / viewH, 3.8)
  }

  function draw(now: number) {
    raf = requestAnimationFrame(draw)
    const input = read()
    fetchPlate(input.index, input.shot !== null)
    if (!current || !clouds.image || document.hidden || context?.isContextLost()) return
    const dt = Math.min(.24, (now - last) / 1000)
    last = now
    const paused = input.paused && lastShot === input.shot && rig.filmMix > .995
    const still = rig.still && input.shot === null && rig.filmMix < .002
    if (!dirty && !old && (input.covered || paused || still)) return
    lastShot = input.shot
    dirty = false
    positionCamera(input, dt)
    blend = Math.min(1, blend + dt / .94)
    if (blend === 1 && old) {
      uniforms.previous.value = current.image
      uniforms.previousRelief.value = current.relief
      release(old)
      old = null
    }
    uniforms.transition.value = blend
    renderer.render(scene, camera)
    if (!canvas.classList.contains('ready')) canvas.classList.add('ready')
  }

  const contextLost = () => canvas.classList.remove('ready')
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  raf = requestAnimationFrame(draw)
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', resize)

  return () => {
    disposed = true
    cancelAnimationFrame(raf)
    rig.dispose()
    canvas.removeEventListener('webglcontextlost', contextLost)
    canvas.removeEventListener('webglcontextrestored', resize)
    observer.disconnect()
    release(current)
    release(old)
    clouds.dispose()
    surface.material.dispose()
    surface.geometry.dispose()
    dust.material.dispose()
    dust.geometry.dispose()
    renderer.dispose()
  }
}