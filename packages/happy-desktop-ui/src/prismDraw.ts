// The same rounded shell and convex lacquer caps as the offline model. Two
// instanced meshes share one light rig and the actual positions of all blocks.
type Vec = [number, number, number];
const { PI, sin, cos } = Math;
const palette = [
    0xff305e, 0xff761d, 0xffcf29, 0x13d795, 0x02c5f4, 0x325eff, 0x8940ff, 0xef3bb4, 0x111426,
].map((v) => [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255] as Vec);
const axes: Vec[] = [
    [0, 0, 1],
    [1, 0, 0],
    [0, 0, -1],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
];
const blocks: Vec[] = [];
for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++) if (!y || x * z) blocks.push([x, y, z]);

function geometry(core: boolean) {
    const vertices: number[] = [],
        indices: number[] = [];
    const segments = 5,
        count = 4 * (segments + 1);
    function ring(width: number, radius: number, z: number, slope: number) {
        const start = vertices.length / 6;
        for (let j = 0; j < 4; j++)
            for (let i = 0; i <= segments; i++) {
                const a = ((j + i / segments) * PI) / 2,
                    m = ((j + 0.5) * PI) / 2;
                vertices.push(
                    (width - radius) * Math.sign(cos(m)) + cos(a) * radius,
                    (width - radius) * Math.sign(sin(m)) + sin(a) * radius,
                    z,
                    cos(a) * cos(slope),
                    sin(a) * cos(slope),
                    sin(slope),
                );
            }
        if (start)
            for (let i = 0; i < count; i++) {
                const a = start + i,
                    b = start + ((i + 1) % count);
                indices.push(a - count, b - count, b, a - count, b, a);
            }
    }
    const width = core ? 0.476 : 0.441,
        radius = core ? 0.105 : 0.106;
    for (let i = 0; i <= segments; i++) {
        const a = -PI / 2 + (i * PI) / 2 / segments,
            b = core ? 0.104 : 0.014;
        ring(
            width - b * (1 - cos(a)),
            radius - b * (1 - cos(a)),
            (core ? -width + b : 0.456) + b * sin(a),
            a,
        );
    }
    for (let i = 0; i <= segments; i++) {
        const a = ((core ? PI / 2 : PI / 2 - 0.06) * i) / segments,
            b = core ? 0.104 : 0.027;
        ring(
            width - b * (1 - cos(a)),
            radius - b * (1 - cos(a)),
            (core ? width - b : 0.461) + b * sin(a),
            a,
        );
    }
    if (!core)
        for (const t of [0.8, 0.55, 0.3, 0.12])
            ring(0.416 * t, 0.081 * t, 0.488 + 0.008 * (1 - t * t), PI / 2 - 0.06 * t);
    const last = vertices.length / 6;
    vertices.push(0, 0, vertices[2]!, 0, 0, -1, 0, 0, core ? width : 0.496, 0, 0, 1);
    for (let j = 0; j < count; j++)
        indices.push(
            last,
            (j + 1) % count,
            j,
            last + 1,
            last - count + j,
            last - count + ((j + 1) % count),
        );
    return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in mat3 basis;
layout(location=5) in vec3 center;
layout(location=6) in vec3 color;
out vec3 p,n,base;
void main(){p=basis*position+center;n=basis*normal;base=color;gl_Position=vec4(p.xy/2.68,-p.z/4.,1.);}`;
const fragment = `#version 300 es
precision highp float;
in vec3 p,n,base;
uniform vec3 centers[17];
out vec4 result;
float sat(float t){return clamp(t,0.,1.);}
float g(float a,float b){return exp(-a*a-b*b);}
void main(){
 vec3 N=normalize(n); float occlusion=0.;
 for(int i=0;i<17;i++){
 vec3 ray=centers[i]-p;
 float d=max(.13,dot(ray,ray));
 occlusion+=max(0.,dot(N,ray)+.16)*max(0.,1.-d*.2)*.33/(d*sqrt(d));
 }
 float ao=1./(1.+1.36*occlusion);
 float diffuse=.695+.4*sat(dot(N,vec3(-.42,.64,.69)))+.08*N.y+.03*p.y-.013*p.x;
 vec3 R=reflect(vec3(0,0,-1),N)-p*.077;
 float key=g((R.x+.47)*1.55,(R.y-.72)*5.)*sat(R.z*4.+.85);
 float soft=g((R.x+.4)*1.45,(R.y-.62)*1.85)*sat(R.z*3.+.5);
 float strip=g((R.x-.84)*7.,(R.y-.22)*1.5);
 float rim=g((R.y-.64)*6.,(R.z+.63)*3.)+g((R.x+.87)*6.,(R.z+.3)*3.);
 float fill=g((R.y+.86)*6.,(R.x-.08)*1.4);
 vec3 light=vec3(1,.97,.96)*(key*.38+soft*.14)+vec3(.58,.85,1)*strip*.4+vec3(.77,.76,1)*rim*.88+vec3(.62,.53,1)*fill*.27+vec3(.28,.32,.5)*(1.-N.z)*(1.-N.z);
 result=vec4(base*diffuse*ao+light*ao*ao*(length(base)<.3?.45:1.)*(1.-base*.44),1.);
}`;

const smooth = (x: number) => {
    const u = Math.min(1, Math.max(0, x));
    return u * u * u * (10 + u * (-15 + 6 * u));
};
function wind(t: number, half: boolean) {
    if (half) {
        if (t < 0.08) return -0.011 * smooth(t / 0.08);
        if (t > 0.86) return 1 + 0.0145 * (1 - smooth((t - 0.86) / 0.14));
        const u = (t - 0.08) / 0.78,
            b = 0.28,
            ease = (v: number) => (v - (sin((PI * v) / b) * b) / PI) / 2;
        return (
            -0.011 +
            (1.0255 * (u < b ? ease(u) : u <= 1 - b ? u - b / 2 : 1 - b - ease(1 - u))) / (1 - b)
        );
    }
    if (t < 0.13) return -0.022 * smooth(t / 0.13);
    if (t < 0.79) {
        const u = (t - 0.13) / 0.66;
        return -0.022 + 1.051 * (u - sin(2 * PI * u) / (2 * PI));
    }
    return 1 + 0.029 * (1 - smooth((t - 0.79) / 0.21));
}
function turn([x, y, z]: Vec, a: number, vertical: boolean): Vec {
    const c = cos(a),
        s = sin(a);
    return vertical ? [x, y * c - z * s, y * s + z * c] : [x * c + z * s, y, -x * s + z * c];
}
function pigment(page: number, [x, y, z]: Vec, [nx, ny, nz]: Vec): Vec {
    if (nz > 0.99 && z > 0.99) {
        const slot = Math.abs(x) < 0.01 ? 6 : (x < 0 ? 0 : 3) + 1 - Math.round(y);
        return palette[(page >> (slot * 3)) & 7]!;
    }
    return palette[(Math.round(x * 2 + y * 3 - z + nx * 2 + ny * 3 + nz) + 24) % 8]!;
}
const moves = "UeDRlUeDLrUeDRlUeDLr";
const durations = Array.from(moves, (m) => ("RL".includes(m.toUpperCase()) ? 2500 : 1900));
const period = durations.reduce((sum, d) => sum + d, 0);

export function prismPainter(gl: WebGL2RenderingContext, pages: readonly number[]) {
    const program = gl.createProgram();
    for (const [type, src] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return undefined;
    }
    const centers = gl.getUniformLocation(program, "centers[0]");
    const positions = new Float32Array(51);
    const buffers: WebGLBuffer[] = [];
    function buffer(target: number) {
        const b = gl.createBuffer();
        buffers.push(b);
        gl.bindBuffer(target, b);
        return b;
    }
    const batches = [true, false].map((core) => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const mesh = geometry(core);
        buffer(gl.ARRAY_BUFFER);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
        for (let i = 0; i < 2; i++) {
            gl.enableVertexAttribArray(i);
            gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
        }
        buffer(gl.ELEMENT_ARRAY_BUFFER);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
        const instances = buffer(gl.ARRAY_BUFFER),
            data = new Float32Array(15 * 17 * (core ? 1 : 6));
        gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
        for (let i = 0; i < 5; i++) {
            gl.enableVertexAttribArray(i + 2);
            gl.vertexAttribPointer(i + 2, 3, gl.FLOAT, false, 60, i * 12);
            gl.vertexAttribDivisor(i + 2, 1);
        }
        return { vao, instances, data, size: mesh.indices.length };
    });
    const draw = (elapsed: number, motion: number | undefined, reduced = false) => {
        const phase = reduced ? 0 : (2 * PI * elapsed) / period;
        let timer = (motion ?? 0) % period,
            index = 0;
        while (timer >= durations[index]!) {
            timer -= durations[index]!;
            index++;
        }
        const intro = elapsed < 1200 && !reduced;
        const t = reduced ? 0 : intro ? elapsed / 1200 : timer / durations[index]!,
            move = intro ? "u" : moves[index]!,
            kind = move.toUpperCase();
        const vertical = kind === "L" || kind === "R";
        const layer = kind === "U" || kind === "R" ? 1 : kind === "E" ? 0 : -1;
        const sign = kind === move ? 1 : -1,
            end = sign * PI * (vertical ? 1 : 0.5),
            angle = end * wind(t, vertical);
        const slack = sin(PI * t) ** 2,
            torque = sign * slack * sin(2 * PI * t);
        const roll = ((-2.8 * cos(3 * phase - 0.3) + 1.5 * sign * (layer || 1) * slack) * PI) / 180;
        const pitch = ((6.8 + 2.6 * sin(3 * phase + 0.8) - 2.6 * torque) * PI) / 180;
        const yaw = ((-8.8 + 2.1 * sin(5 * phase)) * PI) / 180;
        const camera = (v: Vec): Vec => {
            const [x, y, z] = turn(turn(v, yaw, false), pitch, true);
            return [x * cos(roll) - y * sin(roll), x * sin(roll) + y * cos(roll), z];
        };
        const gap = 1.042 + 0.023 * sin(6 * phase - 0.95) + 0.042 * slack;
        const lift = 0.194 * sin(6 * phase - 0.3) + 0.052 * sin(5 * phase + 0.14);
        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i]!,
                moving = block[vertical ? 0 : 1] === layer;
            const a = moving ? angle : 0,
                b = moving ? end : 0;
            const [x, y, z] = turn(block, a, vertical),
                next = turn(block, b, vertical);
            const drift = layer ? (moving ? 0.16 : -0.034) * layer * slack : 0.13 * y * slack;
            const position = camera([
                x * gap + (vertical ? drift : 0) + 0.015 * sin(5 * phase - y * 0.4),
                y * gap +
                    (vertical ? 0 : drift) +
                    0.048 * sin(6 * phase - 1.1 - 0.62 * x - 0.19 * z),
                z * gap,
            ]);
            position[0] += 0.068 * sin(3 * phase + 0.35);
            position[1] += lift + 0.072;
            positions.set(position, i * 3);
            for (let j = -1; j < 6; j++) {
                const n = axes[Math.max(0, j)]!,
                    u: Vec = [n[2] + Math.abs(n[1]), 0, -n[0]],
                    v: Vec = [0, 1 - Math.abs(n[1]), -n[1]];
                const data = batches[j < 0 ? 0 : 1]!.data,
                    offset = 15 * (j < 0 ? i : i * 6 + j);
                data.set(camera(turn(u, a, vertical)), offset);
                data.set(camera(turn(v, a, vertical)), offset + 3);
                data.set(camera(turn(n, a, vertical)), offset + 6);
                data.set(position, offset + 9);
                if (j < 0) {
                    data.set(palette[8]!, offset + 12);
                    continue;
                }
                const startColor = pigment(intro ? 0o3654210 : pages[index % 4]!, block, n),
                    endColor = pigment(
                        pages[intro ? 0 : (index + 1) % 4]!,
                        next,
                        turn(n, b, vertical),
                    );
                const mix = smooth((t - 0.33 - 0.03 * y) / 0.27);
                for (let k = 0; k < 3; k++)
                    data[offset + 12 + k] = startColor[k]! * (1 - mix) + endColor[k]! * mix;
            }
        }
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
        gl.useProgram(program);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform3fv(centers, positions);
        for (const batch of batches) {
            gl.bindVertexArray(batch.vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, batch.instances);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch.data);
            gl.drawElementsInstanced(
                gl.TRIANGLES,
                batch.size,
                gl.UNSIGNED_SHORT,
                0,
                batch.data.length / 15,
            );
        }
    };
    return {
        draw,
        dispose() {
            for (const b of buffers) gl.deleteBuffer(b);
            for (const b of batches) gl.deleteVertexArray(b.vao);
            gl.deleteProgram(program);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        },
    };
}
