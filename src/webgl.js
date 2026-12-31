// Modern Nintendo Switch-style WebGL 3D engine (Sky Dome + Rim Lighting + Specular + Smooth Geometry + 128px Textures)
(function () {
  const S64 = (window.Salchicha64 = window.Salchicha64 || {});

  // --- 4x4 Matrix Math ---
  const Mat4 = {
    create() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    identity(out) {
      out.fill(0);
      out[0] = out[5] = out[10] = out[15] = 1;
      return out;
    },
    copy(out, a) {
      out.set(a);
      return out;
    },
    multiply(out, a, b) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

      let b0, b1, b2, b3;
      b0 = b[0]; b1 = b[1]; b2 = b[2]; b3 = b[3];
      out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

      b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
      out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

      b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
      out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

      b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
      out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      return out;
    },
    perspective(out, fovy, aspect, near, far) {
      const f = 1.0 / Math.tan(fovy / 2);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) / (near - far);
      out[11] = -1;
      out[14] = (2 * far * near) / (near - far);
      return out;
    },
    lookAt(out, eye, center, up) {
      let zx = eye[0] - center[0];
      let zy = eye[1] - center[1];
      let zz = eye[2] - center[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;

      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;

      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      out[15] = 1;
      return out;
    },
    translate(out, a, x, y, z) {
      if (out !== a) out.set(a);
      out[12] = a[0] * x + a[4] * y + a[8] * z + a[12];
      out[13] = a[1] * x + a[5] * y + a[9] * z + a[13];
      out[14] = a[2] * x + a[6] * y + a[10] * z + a[14];
      out[15] = a[3] * x + a[7] * y + a[11] * z + a[15];
      return out;
    },
    scale(out, a, x, y, z) {
      out[0] = a[0] * x; out[1] = a[1] * x; out[2] = a[2] * x; out[3] = a[3] * x;
      out[4] = a[4] * y; out[5] = a[5] * y; out[6] = a[6] * y; out[7] = a[7] * y;
      out[8] = a[8] * z; out[9] = a[9] * z; out[10] = a[10] * z; out[11] = a[11] * z;
      out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
      return out;
    },
    rotateY(out, a, rad) {
      const s = Math.sin(rad), c = Math.cos(rad);
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      if (out !== a) out.set(a);
      out[0] = a00 * c - a20 * s;
      out[1] = a01 * c - a21 * s;
      out[2] = a02 * c - a22 * s;
      out[3] = a03 * c - a23 * s;
      out[8] = a00 * s + a20 * c;
      out[9] = a01 * s + a21 * c;
      out[10] = a02 * s + a22 * c;
      out[11] = a03 * s + a23 * c;
      return out;
    },
    rotateX(out, a, rad) {
      const s = Math.sin(rad), c = Math.cos(rad);
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      if (out !== a) out.set(a);
      out[4] = a10 * c + a20 * s;
      out[5] = a11 * c + a21 * s;
      out[6] = a12 * c + a22 * s;
      out[7] = a13 * c + a23 * s;
      out[8] = a20 * c - a10 * s;
      out[9] = a21 * c - a11 * s;
      out[10] = a22 * c - a12 * s;
      out[11] = a23 * c - a13 * s;
      return out;
    },
    rotateZ(out, a, rad) {
      const s = Math.sin(rad), c = Math.cos(rad);
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      if (out !== a) out.set(a);
      out[0] = a00 * c + a10 * s;
      out[1] = a01 * c + a11 * s;
      out[2] = a02 * c + a12 * s;
      out[3] = a03 * c + a13 * s;
      out[4] = a10 * c - a00 * s;
      out[5] = a11 * c - a01 * s;
      out[6] = a12 * c - a02 * s;
      out[7] = a13 * c - a03 * s;
      return out;
    }
  };

  S64.Mat4 = Mat4;

  // --- Full-screen gradient Sky Shader (with glowing sun disc & stars!) ---
  const SKY_VERT = `
    attribute vec2 aPos;
    varying vec2 vUV;
    void main() {
      vUV = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.9999, 1.0);
    }
  `;

  const SKY_FRAG = `
    precision mediump float;
    varying vec2 vUV;
    uniform vec3 uTopColor;
    uniform vec3 uMidColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uSunColor;
    uniform vec2 uSunPos;
    uniform float uSunSize;
    uniform float uStarAmount;
    uniform float uTime;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      float h = clamp(vUV.y, 0.0, 1.0);
      vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.45, h));
      col = mix(col, uTopColor, smoothstep(0.38, 1.0, h));

      // Glowing atmospheric sun halo + crisp disc
      vec2 d = vUV - uSunPos;
      d.x *= 1.35;
      float dist = length(d);
      float halo = exp(-dist * 5.2) * 0.48;
      float core = smoothstep(uSunSize, uSunSize * 0.55, dist);
      col += uSunColor * halo;
      col = mix(col, vec3(1.0, 0.99, 0.94), core * 0.95);

      // Gentle twilight stars for Stage 3
      if (uStarAmount > 0.01 && h > 0.35) {
        vec2 grid = floor(vUV * vec2(90.0, 52.0));
        float rnd = hash(grid);
        if (rnd > 0.985) {
          float tw = 0.5 + 0.5 * sin(uTime * 2.5 + rnd * 120.0);
          col += vec3(1.0, 0.96, 0.88) * tw * uStarAmount * smoothstep(0.35, 0.72, h);
        }
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // --- Modern Switch Cel/Soft-Lit Shader with Specular + Fresnel Rim + Atmospheric Fog ---
  const VERT_SRC = `
    attribute vec3 aPos;
    attribute vec3 aNormal;
    attribute vec2 aUV;

    uniform mat4 uModel;
    uniform mat4 uViewProj;
    uniform vec2 uUVScale;
    uniform vec2 uUVOffset;

    varying vec3 vNormal;
    varying vec2 vUV;
    varying float vDist;
    varying vec3 vWorldPos;

    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNormal);
      vUV = aUV * uUVScale + uUVOffset;
      vec4 clip = uViewProj * wp;
      vDist = clip.w;
      gl_Position = clip;
    }
  `;

  const FRAG_SRC = `
    precision mediump float;

    varying vec3 vNormal;
    varying vec2 vUV;
    varying float vDist;
    varying vec3 vWorldPos;

    uniform sampler2D uTex;
    uniform vec4 uColor;
    uniform vec3 uEyePos;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyColor;
    uniform vec3 uGroundColor;
    uniform vec3 uFogColor;
    uniform float uFogStart;
    uniform float uFogEnd;
    uniform float uEmissive;
    uniform float uSpec;
    uniform float uRim;

    void main() {
      vec4 tex = texture2D(uTex, vUV);
      vec3 base = tex.rgb * uColor.rgb;
      float alpha = tex.a * uColor.a;
      if (alpha < 0.05) discard;

      vec3 n = normalize(vNormal);
      vec3 viewDir = normalize(uEyePos - vWorldPos);

      // Soft wrapped diffuse (classic Switch / Mario Odyssey friendly warmth!)
      float ndl = dot(n, uSunDir);
      float wrap = clamp((ndl + 0.35) / 1.35, 0.0, 1.0);
      float softBand = mix(wrap, smoothstep(0.08, 0.68, wrap), 0.35);

      float hemi = n.y * 0.5 + 0.5;
      vec3 ambient = mix(uGroundColor, uSkyColor, hemi);

      vec3 lit = base * (ambient * 0.66 + uSunColor * softBand * 0.72);

      // Crisp Blinn-Phong specular highlight
      if (uSpec > 0.001) {
        vec3 halfVec = normalize(uSunDir + viewDir);
        float sp = pow(max(dot(n, halfVec), 0.0), 26.0) * uSpec;
        lit += uSunColor * sp;
      }

      // Luminous Fresnel rim lighting (makes Perla & props pop cleanly!)
      if (uRim > 0.001) {
        float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 2.8);
        lit += mix(uSkyColor, vec3(1.0), 0.35) * fres * uRim;
      }

      // Gentle emissive boost for glowing bones, checkpoints, boost pads, lava
      lit = mix(lit, base * 1.18, uEmissive);

      // Warm aerial perspective fog blending smoothly into horizon
      float fogFactor = clamp((vDist - uFogStart) / (uFogEnd - uFogStart), 0.0, 1.0);
      fogFactor = fogFactor * fogFactor * (3.0 - 2.0 * fogFactor);
      vec3 finalColor = mix(lit, uFogColor, fogFactor * 0.88);
      gl_FragColor = vec4(finalColor, alpha);
    }
  `;

  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(s));
    }
    return s;
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
      this.gl = gl;
      if (!gl) {
        this.ok = false;
        return;
      }
      this.ok = true;

      // Sky program
      const skyProg = gl.createProgram();
      gl.attachShader(skyProg, compileShader(gl, gl.VERTEX_SHADER, SKY_VERT));
      gl.attachShader(skyProg, compileShader(gl, gl.FRAGMENT_SHADER, SKY_FRAG));
      gl.linkProgram(skyProg);
      this.skyProg = skyProg;
      this.skyLoc = {
        aPos: gl.getAttribLocation(skyProg, 'aPos'),
        uTopColor: gl.getUniformLocation(skyProg, 'uTopColor'),
        uMidColor: gl.getUniformLocation(skyProg, 'uMidColor'),
        uHorizonColor: gl.getUniformLocation(skyProg, 'uHorizonColor'),
        uSunColor: gl.getUniformLocation(skyProg, 'uSunColor'),
        uSunPos: gl.getUniformLocation(skyProg, 'uSunPos'),
        uSunSize: gl.getUniformLocation(skyProg, 'uSunSize'),
        uStarAmount: gl.getUniformLocation(skyProg, 'uStarAmount'),
        uTime: gl.getUniformLocation(skyProg, 'uTime')
      };
      this.skyQuad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        -1, -1, 1, -1, -1, 1,
        -1, 1, 1, -1, 1, 1
      ]), gl.STATIC_DRAW);

      // Main 3D program
      const prog = gl.createProgram();
      gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, VERT_SRC));
      gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC));
      gl.linkProgram(prog);
      gl.useProgram(prog);
      this.prog = prog;

      this.loc = {
        aPos: gl.getAttribLocation(prog, 'aPos'),
        aNormal: gl.getAttribLocation(prog, 'aNormal'),
        aUV: gl.getAttribLocation(prog, 'aUV'),
        uModel: gl.getUniformLocation(prog, 'uModel'),
        uViewProj: gl.getUniformLocation(prog, 'uViewProj'),
        uUVScale: gl.getUniformLocation(prog, 'uUVScale'),
        uUVOffset: gl.getUniformLocation(prog, 'uUVOffset'),
        uTex: gl.getUniformLocation(prog, 'uTex'),
        uColor: gl.getUniformLocation(prog, 'uColor'),
        uEyePos: gl.getUniformLocation(prog, 'uEyePos'),
        uSunDir: gl.getUniformLocation(prog, 'uSunDir'),
        uSunColor: gl.getUniformLocation(prog, 'uSunColor'),
        uSkyColor: gl.getUniformLocation(prog, 'uSkyColor'),
        uGroundColor: gl.getUniformLocation(prog, 'uGroundColor'),
        uFogColor: gl.getUniformLocation(prog, 'uFogColor'),
        uFogStart: gl.getUniformLocation(prog, 'uFogStart'),
        uFogEnd: gl.getUniformLocation(prog, 'uFogEnd'),
        uEmissive: gl.getUniformLocation(prog, 'uEmissive'),
        uSpec: gl.getUniformLocation(prog, 'uSpec'),
        uRim: gl.getUniformLocation(prog, 'uRim')
      };

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      const sd = [0.42, 0.84, 0.38];
      const sl = Math.hypot(sd[0], sd[1], sd[2]);
      gl.uniform3f(this.loc.uSunDir, sd[0] / sl, sd[1] / sl, sd[2] / sl);

      this.textures = this.buildTextures();
      this.meshes = this.buildMeshes();
      this.proj = Mat4.create();
      this.view = Mat4.create();
      this.viewProj = Mat4.create();

      this.skyParams = {
        top: [0.16, 0.56, 0.96],
        mid: [0.44, 0.80, 1.0],
        horizon: [0.80, 0.95, 1.0],
        sunColor: [1.0, 0.96, 0.84],
        sunPos: [0.76, 0.78],
        sunSize: 0.065,
        stars: 0.0
      };
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.gl.viewport(0, 0, w, h);
      return w / h;
    }

    setAtmosphere(atmo, stageId = 0) {
      const gl = this.gl;
      gl.useProgram(this.prog);
      const fog = atmo.fog;
      gl.clearColor(fog[0], fog[1], fog[2], 1.0);
      gl.uniform3fv(this.loc.uFogColor, fog);
      gl.uniform3fv(this.loc.uSkyColor, atmo.skyLight);
      gl.uniform3fv(this.loc.uGroundColor, atmo.groundLight);
      gl.uniform3fv(this.loc.uSunColor, atmo.sunColor);
      gl.uniform1f(this.loc.uFogStart, atmo.fogStart);
      gl.uniform1f(this.loc.uFogEnd, atmo.fogEnd);

      // Rich Switch-style sky gradients per stage
      if (stageId === 0) {
        this.skyParams = {
          top: [0.12, 0.52, 0.96],
          mid: [0.42, 0.79, 0.99],
          horizon: [0.84, 0.96, 1.0],
          sunColor: [1.0, 0.95, 0.80],
          sunPos: [0.76, 0.76],
          sunSize: 0.072,
          stars: 0.0
        };
      } else if (stageId === 1) {
        this.skyParams = {
          top: [0.58, 0.24, 0.56],
          mid: [0.96, 0.50, 0.36],
          horizon: [1.0, 0.83, 0.56],
          sunColor: [1.0, 0.86, 0.52],
          sunPos: [0.50, 0.56],
          sunSize: 0.11,
          stars: 0.15
        };
      } else {
        this.skyParams = {
          top: [0.16, 0.18, 0.48],
          mid: [0.44, 0.36, 0.76],
          horizon: [0.96, 0.68, 0.84],
          sunColor: [1.0, 0.88, 0.95],
          sunPos: [0.72, 0.68],
          sunSize: 0.068,
          stars: 0.95
        };
      }
    }

    drawSky(timeSec) {
      const gl = this.gl;
      const sp = this.skyParams;
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.useProgram(this.skyProg);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuad);
      gl.enableVertexAttribArray(this.skyLoc.aPos);
      gl.vertexAttribPointer(this.skyLoc.aPos, 2, gl.FLOAT, false, 0, 0);

      gl.uniform3fv(this.skyLoc.uTopColor, sp.top);
      gl.uniform3fv(this.skyLoc.uMidColor, sp.mid);
      gl.uniform3fv(this.skyLoc.uHorizonColor, sp.horizon);
      gl.uniform3fv(this.skyLoc.uSunColor, sp.sunColor);
      gl.uniform2fv(this.skyLoc.uSunPos, sp.sunPos);
      gl.uniform1f(this.skyLoc.uSunSize, sp.sunSize);
      gl.uniform1f(this.skyLoc.uStarAmount, sp.stars);
      gl.uniform1f(this.skyLoc.uTime, timeSec);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(this.prog);
    }

    beginFrame(eye, target, fovDeg = 54, timeSec = 0) {
      const gl = this.gl;
      const aspect = this.resize();
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.drawSky(timeSec);

      Mat4.perspective(this.proj, (fovDeg * Math.PI) / 180, aspect, 0.3, 260);
      Mat4.lookAt(this.view, eye, target, [0, 1, 0]);
      Mat4.multiply(this.viewProj, this.proj, this.view);
      gl.uniformMatrix4fv(this.loc.uViewProj, false, this.viewProj);
      gl.uniform3f(this.loc.uEyePos, eye[0], eye[1], eye[2]);
    }

    drawMesh(mesh, modelMatrix, color, texName = 'white', emissive = 0, uvScale = [1, 1], uvOffset = [0, 0], spec = 0.14, rim = 0.22) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
      gl.enableVertexAttribArray(this.loc.aPos);
      gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normal);
      gl.enableVertexAttribArray(this.loc.aNormal);
      gl.vertexAttribPointer(this.loc.aNormal, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uv);
      gl.enableVertexAttribArray(this.loc.aUV);
      gl.vertexAttribPointer(this.loc.aUV, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[texName] || this.textures.white);
      gl.uniform1i(this.loc.uTex, 0);

      gl.uniformMatrix4fv(this.loc.uModel, false, modelMatrix);
      gl.uniform4f(
        this.loc.uColor,
        color[0],
        color[1],
        color[2],
        color.length > 3 ? color[3] : 1.0
      );
      gl.uniform2f(this.loc.uUVScale, uvScale[0], uvScale[1]);
      gl.uniform2f(this.loc.uUVOffset, uvOffset[0], uvOffset[1]);
      gl.uniform1f(this.loc.uEmissive, emissive);
      gl.uniform1f(this.loc.uSpec, spec);
      gl.uniform1f(this.loc.uRim, rim);

      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    createTextureFromCanvas(c, wrap = true) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
      return tex;
    }

    buildTextures() {
      const make = (size, drawFn, wrap = true) => {
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        drawFn(ctx, size);
        return this.createTextureFromCanvas(c, wrap);
      };

      return {
        white: make(8, (ctx, s) => {
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, s, s);
        }),
        grass: make(128, (ctx, s) => {
          // Lush Switch-style meadow turf with soft lawn stripes, clover & tiny daisies!
          ctx.fillStyle = '#5ed152';
          ctx.fillRect(0, 0, s, s);
          ctx.fillStyle = '#4ec244';
          ctx.fillRect(0, 0, s / 2, s / 2);
          ctx.fillRect(s / 2, s / 2, s / 2, s / 2);
          // Soft organic blade tufts
          for (let i = 0; i < 65; i++) {
            const x = (i * 37) % s;
            const y = (i * 71) % s;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(135,236,104,0.45)' : 'rgba(54,154,48,0.35)';
            ctx.beginPath();
            ctx.ellipse(x, y, 5, 2.5, (i % 5) * 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
          // Tiny white & butter-yellow daisies
          const flowers = [[24, 30, '#fff9c4'], [92, 86, '#ffffff'], [40, 98, '#ffd54f'], [104, 24, '#ffffff']];
          flowers.forEach(([fx, fy, col]) => {
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.arc(fx, fy, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffca28';
            ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
          });
        }),
        stone: make(128, (ctx, s) => {
          ctx.fillStyle = '#dfd0b8';
          ctx.fillRect(0, 0, s, s);
          const tiles = [[0, 0, '#e8dcc8'], [64, 0, '#d8c5a8'], [0, 64, '#d8c5a8'], [64, 64, '#e8dcc8']];
          tiles.forEach(([x, y, c]) => {
            ctx.fillStyle = c;
            ctx.fillRect(x + 4, y + 4, 56, 56);
            ctx.strokeStyle = 'rgba(255,255,255,0.45)';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 5, y + 5, 54, 54);
            ctx.strokeStyle = 'rgba(120,92,62,0.32)';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 2, y + 2, 60, 60);
          });
        }),
        canyon: make(128, (ctx, s) => {
          // Warm Switch-style terracotta & Swiss cheese plateau
          const g = ctx.createLinearGradient(0, 0, s, s);
          g.addColorStop(0, '#ffbe6b');
          g.addColorStop(1, '#ef9648');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, s, s);
          ctx.fillStyle = 'rgba(255, 226, 150, 0.35)';
          ctx.fillRect(0, 0, s / 2, s / 2);
          ctx.fillRect(s / 2, s / 2, s / 2, s / 2);
          const holes = [[28, 34, 10], [92, 82, 12], [86, 28, 7], [38, 96, 8]];
          holes.forEach(([x, y, r]) => {
            ctx.fillStyle = '#c86c25';
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#a85216';
            ctx.beginPath(); ctx.arc(x + 2, y + 2, r * 0.72, 0, Math.PI * 2); ctx.fill();
          });
        }),
        cloud: make(128, (ctx, s) => {
          // Pearlescent sky marble tile with gold trim
          ctx.fillStyle = '#f5f8ff';
          ctx.fillRect(0, 0, s, s);
          ctx.fillStyle = '#e5edff';
          ctx.fillRect(0, 0, 64, 64);
          ctx.fillRect(64, 64, 64, 64);
          ctx.strokeStyle = 'rgba(255, 214, 140, 0.55)';
          ctx.lineWidth = 3;
          ctx.strokeRect(4, 4, 56, 56);
          ctx.strokeRect(68, 68, 56, 56);
          ctx.strokeStyle = 'rgba(180, 198, 255, 0.55)';
          ctx.strokeRect(68, 4, 56, 56);
          ctx.strokeRect(4, 68, 56, 56);
        }),
        wood: make(128, (ctx, s) => {
          ctx.fillStyle = '#c9854a';
          ctx.fillRect(0, 0, s, s);
          for (let y = 0; y < s; y += 32) {
            ctx.fillStyle = y % 64 === 0 ? '#bd783e' : '#d18e54';
            ctx.fillRect(0, y, s, 28);
            ctx.fillStyle = 'rgba(255,235,205,0.22)';
            ctx.fillRect(0, y + 2, s, 4);
            ctx.fillStyle = '#7e4820';
            ctx.fillRect(0, y + 28, s, 4);
          }
        }),
        hazard: make(128, (ctx, s) => {
          ctx.fillStyle = '#ff4b55';
          ctx.fillRect(0, 0, s, s);
          ctx.fillStyle = '#ffdf4d';
          for (let i = -s; i < s * 2; i += 40) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i + 20, 0);
            ctx.lineTo(i - s + 20, s);
            ctx.lineTo(i - s, s);
            ctx.closePath();
            ctx.fill();
          }
        }),
        boost: make(128, (ctx, s) => {
          const g = ctx.createLinearGradient(0, 0, 0, s);
          g.addColorStop(0, '#00c6ff');
          g.addColorStop(1, '#0072ff');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, s, s);
          ctx.strokeStyle = '#ffffff';
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.moveTo(20, 88); ctx.lineTo(64, 34); ctx.lineTo(108, 88);
          ctx.stroke();
          ctx.strokeStyle = '#ffe566';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(34, 108); ctx.lineTo(64, 72); ctx.lineTo(94, 108);
          ctx.stroke();
        }),
        lava: make(128, (ctx, s) => {
          ctx.fillStyle = '#ff521b';
          ctx.fillRect(0, 0, s, s);
          const blobs = [[30, 38, 28], [94, 92, 32], [96, 26, 22], [28, 100, 22]];
          blobs.forEach(([x, y, r]) => {
            const g = ctx.createRadialGradient(x, y, 2, x, y, r);
            g.addColorStop(0, '#fff27a');
            g.addColorStop(0.55, '#ff9f1c');
            g.addColorStop(1, 'rgba(255,82,27,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
          });
        }),
        water: make(128, (ctx, s) => {
          ctx.fillStyle = '#2596ff';
          ctx.fillRect(0, 0, s, s);
          // Soft translucent Switch-style water caustics!
          ctx.strokeStyle = 'rgba(170,235,255,0.45)';
          ctx.lineWidth = 5;
          for (let i = 0; i < 6; i++) {
            const y = i * 24 + 8;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.bezierCurveTo(32, y - 10, 96, y + 10, s, y);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.30)';
          ctx.beginPath(); ctx.ellipse(28, 26, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(90, 74, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
        }),
        goal: make(128, (ctx, s) => {
          const step = 32;
          for (let y = 0; y < s; y += step) {
            for (let x = 0; x < s; x += step) {
              ctx.fillStyle = ((x + y) / step) % 2 === 0 ? '#ffffff' : '#263238';
              ctx.fillRect(x, y, step, step);
            }
          }
          ctx.strokeStyle = 'rgba(255,213,79,0.5)';
          ctx.lineWidth = 4;
          ctx.strokeRect(2, 2, s - 4, s - 4);
        }),
        shadow: make(64, (ctx, s) => {
          const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
          g.addColorStop(0, 'rgba(15,28,52,0.50)');
          g.addColorStop(0.6, 'rgba(15,28,52,0.26)');
          g.addColorStop(1, 'rgba(15,28,52,0.0)');
          ctx.clearRect(0, 0, s, s);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, s, s);
        }, false),
        fleece: make(128, (ctx, s) => {
          // Ultra-cozy fluffy uniform coral-peach sherpa texture (no banding!)
          ctx.fillStyle = '#f4af98';
          ctx.fillRect(0, 0, s, s);
          for (let i = 0; i < 620; i++) {
            const x = ((i * 73) ^ (i * 19)) % s;
            const y = ((i * 41) ^ (i * 29)) % s;
            const r = 3 + (i % 4);
            ctx.fillStyle = i % 3 === 0 ? '#ffc9b5' : (i % 3 === 1 ? '#e9987f' : '#f8bea9');
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
          }
        })
      };
    }

    uploadMesh(posArr, normArr, uvArr) {
      const gl = this.gl;
      const makeBuf = (arr) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
        return b;
      };
      return {
        pos: makeBuf(posArr),
        normal: makeBuf(normArr),
        uv: makeBuf(uvArr),
        count: posArr.length / 3
      };
    }

    buildMeshes() {
      // Smoother higher-poly meshes for modern Nintendo Switch polish!
      return {
        box: this.makeBox(),
        plane: this.makePlane(),
        cylinder: this.makeCylinder(20),
        sphere: this.makeSphere(18, 12),
        cone: this.makeCone(18)
      };
    }

    makeBox() {
      const p = [], n = [], u = [];
      const pushFace = (verts, norm) => {
        const [a, b, c, d] = verts;
        const tri = [a, b, c, a, c, d];
        const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
        tri.forEach((v, i) => {
          p.push(v[0], v[1], v[2]);
          n.push(norm[0], norm[1], norm[2]);
          u.push(uv[i][0], uv[i][1]);
        });
      };
      const h = 0.5;
      pushFace([[-h, h, h], [h, h, h], [h, h, -h], [-h, h, -h]], [0, 1, 0]);
      pushFace([[-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h]], [0, -1, 0]);
      pushFace([[-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]], [0, 0, 1]);
      pushFace([[h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h]], [0, 0, -1]);
      pushFace([[h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h]], [1, 0, 0]);
      pushFace([[-h, -h, -h], [-h, -h, h], [-h, h, h], [-h, h, -h]], [-1, 0, 0]);
      return this.uploadMesh(p, n, u);
    }

    makePlane() {
      const h = 0.5;
      const p = [-h, 0, h, h, 0, h, h, 0, -h, -h, 0, h, h, 0, -h, -h, 0, -h];
      const n = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
      const u = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
      return this.uploadMesh(p, n, u);
    }

    makeCylinder(seg) {
      const p = [], n = [], u = [];
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2;
        const a1 = ((i + 1) / seg) * Math.PI * 2;
        const x0 = Math.cos(a0) * 0.5, z0 = Math.sin(a0) * 0.5;
        const x1 = Math.cos(a1) * 0.5, z1 = Math.sin(a1) * 0.5;
        const nx0 = Math.cos(a0), nz0 = Math.sin(a0);
        const nx1 = Math.cos(a1), nz1 = Math.sin(a1);

        p.push(x0, -0.5, z0, x0, 0.5, z0, x1, 0.5, z1);
        n.push(nx0, 0, nz0, nx0, 0, nz0, nx1, 0, nz1);
        u.push(i / seg, 0, i / seg, 1, (i + 1) / seg, 1);

        p.push(x0, -0.5, z0, x1, 0.5, z1, x1, -0.5, z1);
        n.push(nx0, 0, nz0, nx1, 0, nz1, nx1, 0, nz1);
        u.push(i / seg, 0, (i + 1) / seg, 1, (i + 1) / seg, 0);

        p.push(0, 0.5, 0, x1, 0.5, z1, x0, 0.5, z0);
        n.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        u.push(0.5, 0.5, 0.5 + x1, 0.5 + z1, 0.5 + x0, 0.5 + z0);

        p.push(0, -0.5, 0, x0, -0.5, z0, x1, -0.5, z1);
        n.push(0, -1, 0, 0, -1, 0, 0, -1, 0);
        u.push(0.5, 0.5, 0.5 + x0, 0.5 + z0, 0.5 + x1, 0.5 + z1);
      }
      return this.uploadMesh(p, n, u);
    }

    makeCone(seg) {
      const p = [], n = [], u = [];
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2;
        const a1 = ((i + 1) / seg) * Math.PI * 2;
        const x0 = Math.cos(a0) * 0.5, z0 = Math.sin(a0) * 0.5;
        const x1 = Math.cos(a1) * 0.5, z1 = Math.sin(a1) * 0.5;
        const am = (a0 + a1) * 0.5;
        const nx = Math.cos(am) * 0.85, ny = 0.45, nz = Math.sin(am) * 0.85;
        p.push(0, 0.5, 0, x1, -0.5, z1, x0, -0.5, z0);
        n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
        u.push(0.5, 1, 1, 0, 0, 0);

        p.push(0, -0.5, 0, x0, -0.5, z0, x1, -0.5, z1);
        n.push(0, -1, 0, 0, -1, 0, 0, -1, 0);
        u.push(0.5, 0.5, 0.5 + x0, 0.5 + z0, 0.5 + x1, 0.5 + z1);
      }
      return this.uploadMesh(p, n, u);
    }

    makeSphere(slices, stacks) {
      const p = [], n = [], u = [];
      const pt = (i, j) => {
        const phi = (j / stacks) * Math.PI;
        const th = (i / slices) * Math.PI * 2;
        const x = Math.sin(phi) * Math.cos(th);
        const y = Math.cos(phi);
        const z = Math.sin(phi) * Math.sin(th);
        return [x * 0.5, y * 0.5, z * 0.5, x, y, z, i / slices, j / stacks];
      };
      for (let j = 0; j < stacks; j++) {
        for (let i = 0; i < slices; i++) {
          const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
          [a, b, c, a, c, d].forEach(v => {
            p.push(v[0], v[1], v[2]);
            n.push(v[3], v[4], v[5]);
            u.push(v[6], v[7]);
          });
        }
      }
      return this.uploadMesh(p, n, u);
    }
  }

  S64.Renderer = Renderer;
})();
