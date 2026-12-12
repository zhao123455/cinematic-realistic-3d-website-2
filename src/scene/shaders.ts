// The relief channels store smooth geometry, fine occlusion and a breathing mask.
export const worldVertex = /* glsl */ `
  uniform sampler2D relief;
  uniform sampler2D previousRelief;
  uniform float transition;
  uniform float clock;
  uniform float movement;
  uniform float lens;
  uniform vec4 scarf;
  uniform sampler2D clouds;
  uniform float world;
  uniform vec4 eye;
  uniform vec2 gaze;
  uniform vec2 breeze;
  varying vec2 vUv;
  varying vec4 vLight;
  varying vec4 vVeil;

  float irisDistance(vec2 point, vec4 shape) {
    vec2 d = point - shape.xy;
    float a = shape.z;
    vec2 p = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
    p /= vec2(34., 17.) * shape.w;
    return dot(p, p);
  }

  // Low-frequency lighting is interpolated across the mesh, not recomputed on 8M pixels.
  void illuminate(vec2 point, vec3 depth) {
    vec2 wind = vec2(clock * .0074, -clock * .0018);
    vec3 flow = texture2D(clouds, uv * vec2(1.14, .83) - wind).rgb;
    vec3 vapor = texture2D(clouds, uv * vec2(.76, .93) + .105 * flow.rg + wind * 1.5).rgb;
    float distant = 1. - smoothstep(.015, .36, depth.g + depth.b * .24);
    float sky = distant * smoothstep(.35, .77, uv.y);
    vUv = uv + movement * (flow.rg - .5) * sky * .005 * (1. - depth.b);

    float iris = irisDistance(point, eye);
    if (world == 2.) {
      iris = min(iris, irisDistance(point, vec4(834., 286., .43, .77)));
    }
    vUv += movement * gaze * vec2(-.0015, .0023) * exp(-iris * 1.7);
    float pulse = .5 + .28 * sin(clock * 1.2) + .22 * sin(clock * 2.07 + .5);
    float halo = .21 * exp(-iris * .38) + .08 * exp(-iris * .061);
    float energy = world == 0. ? 1. : .6;
    vLight.x = halo * (.64 + pulse * .79) * energy;
    vLight.y = 1. + exp(-iris * 1.2) * .24 * energy;
    vLight.z = 1. + (vapor.g - .44) * .18 * (distant + sky);
    vLight.w = depth.b * (.10 * pulse + .18 * (vapor.b - .5));

    float smoke = smoothstep(.37, .94, vapor.r * .48 + flow.b * .31 + flow.g * .31);
    float altitude = 1. - smoothstep(.03, .41, abs(uv.y - .24));
    vVeil.x = ((distant * .19 + .037) * altitude + sky * .095) * smoke;
    vVeil.y = sky * .052 * pulse * smoothstep(.18, .53, uv.x);
    float field = .48 * (1. - uv.x) + .34 * flow.g + .18 * vapor.r;
    vVeil.z = smoothstep(field - .38, field + .38, transition * 1.76 - .38);
    vVeil.w = 1. - .5 * vVeil.z * (1. - vVeil.z);
  }

  void main() {
    vec3 depth = texture2D(relief, uv).rgb;
    if (transition < 1.) {
      depth = mix(texture2D(previousRelief, uv).rgb, depth, smoothstep(.06, .94, transition));
    }
    vec2 p = position.xy;
    vec2 pixel = vec2(p.x + 800., 450. - p.y);
    illuminate(pixel, depth);
    float breath = sin(clock * .84 + uv.x * 1.5) + .27 * sin(clock * 1.7);
    float mane = smoothstep(.53, .93, uv.x) * sin(clock * 1.9 + uv.y * 27. + uv.x * 14.);
    p += movement * depth.b * vec2(2.35 * breath + mane, 4.15 * breath + 1.7 * mane);

    vec2 cloth = scarf.xy - pixel;
    float along = cloth.x / scarf.z;
    float falloff = smoothstep(.03, .95, along) * (1. - smoothstep(1., 1.6, along));
    falloff *= 1. - smoothstep(7., 36., abs(cloth.y + along * scarf.w));
    p.y += movement * falloff * (4.2 * sin(along * 7. - clock * 5.3) + 1.55 * sin(along * 13. - clock * 7.));
    p.x += movement * falloff * 1.35 * cos(along * 8. - clock * 4.2);

    // Unproject the plate onto the relief, preserving the original straight-on view.
    float z = (depth.r - .31) * 540.;
    vec3 model = vec3(p * (1. - z / lens), z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(model, 1.);

    vec2 cursor = gl_Position.xy / gl_Position.w - gaze * vec2(1., -1.);
    float sheen = min(.35, length(breeze) * .83) * exp(-6. * dot(cursor, cursor));
    vLight.w += depth.b * sheen;
    vLight.z += depth.b * sheen * .36;
  }
`

export const worldFragment = /* glsl */ `
  uniform sampler2D picture;
  uniform sampler2D previous;
  uniform float transition;
  uniform vec3 glow;
  uniform vec3 mist;
  varying vec2 vUv;
  varying vec4 vLight;
  varying vec4 vVeil;

  void main() {
    vec3 col = texture2D(picture, vUv).rgb;
    float luminance = dot(col, vec3(.24, .68, .08));
    col = (col + glow * vLight.x * (.67 + luminance)) * vLight.y;
    col = mix(col, mist, vVeil.x * (1. - luminance)) * vLight.z;
    col += mist * (vVeil.y + smoothstep(.22, .8, luminance) * vLight.w);
    if (transition < 1.) {
      col = mix(texture2D(previous, vUv).rgb, col, vVeil.z) * vVeil.w;
    }
    gl_FragColor = vec4(col, 1.);
  }
`

export const particleVertex = /* glsl */ `
  uniform float clock;
  uniform float world;
  uniform float lens;
  uniform float density;
  uniform vec2 gaze;
  uniform vec2 breeze;
  varying vec4 vParticle;

  void main() {
    bool winter = world == 2.;
    bool rain = world == 3.;
    vec3 pick = position;
    float noise = fract(pick.x * 319.55 + pick.z * 83.);
    float closeUp = pick.z * pick.z * pick.z;
    float speed = mix(.035, .095, noise) * (1. + closeUp);
    if (winter) speed *= .72;
    if (rain) speed *= 6.;
    float age = fract(pick.y + clock * speed);
    float x = (pick.x - .5) * 2010.;
    float y = (age - .5) * 1130.;
    float z = mix(-120., 1000., pick.z);
    float angle = (winter ? -.52 : .52) + (noise - .5) * .73;
    if (rain) angle = -.18;
    if (winter || rain) y *= -1.;
    float gust = sin(clock * 1.4 + age * 7. + pick.z * 31.);
    x += y * angle + (rain ? 0. : gust * (11. + 28. * noise));
    y += rain ? 0. : 9. * cos(clock * 2. + pick.x * 8.);
    vec3 p = vec3(vec2(x, y) * (1. - z / lens), z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
    vec2 cursor = gl_Position.xy / gl_Position.w - gaze * vec2(1., -1.);
    float wake = exp(-5. * dot(cursor, cursor)) * (.08 + .32 * closeUp);
    gl_Position.xy += gl_Position.w * wake * breeze * vec2(1., -1.);
    float peak = pow(noise, 6.);
    float width = (5. + peak * 17. + 13. * closeUp) * density;
    gl_PointSize = max(2., width * (rain ? 1.58 : 1.));
    float fade = smoothstep(.01, .21, age) * (1. - smoothstep(.67, 1., age));
    if (!winter && !rain) fade *= 1. - smoothstep(.21, .89, age) * .89;
    float flicker = .65 + .35 * sin(clock * 4.7 * (.35 + noise) + pick.x * 110.);
    float a = fade * flicker * (.27 + .82 * noise);
    vParticle = vec4(a, angle, closeUp, noise);
  }
`

export const particleFragment = /* glsl */ `
  uniform float world;
  varying vec4 vParticle;

  void main() {
    vec2 p = gl_PointCoord - .5;
    float a = vParticle.y;
    p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
    float r = dot(p,p);
    float bokeh = smoothstep(.65, 1., vParticle.z);
    float opacity = vParticle.x;
    vec3 color;
    if (world == 2.) {
      color = vec3(.78, .89, 1.);
      opacity *= exp(-r * (38. - 24. * bokeh)) * .76;
    } else if (world == 3.) {
      color = vec3(.67, .92, .85);
      opacity *= exp(-p.x * p.x * 760. - p.y * p.y * 9.) * .34;
    } else {
      float heat = exp(-dot(p * vec2(2.9, 1.), p * vec2(2.9, 1.)) * (64. - bokeh * 43.));
      vec3 corona = vec3(1., .25, .025) * exp(-r * 21.) * .54;
      color = corona + vec3(1.9, .92, .28) * heat;
      opacity *= 1.55 - .46 * bokeh;
    }
    gl_FragColor = vec4(color, opacity);
  }
`