import Iter from "./iter.js"
import PeriodicTable from "./periodicTable.json" with { type: 'json' }; // PeriodicTable[atomicNumber - 1].property // Element Radius Available: 1 ~ 94
// import { GPU } from 'gpu.js';


// const gpu = new GPU();

// MATRIX

function isMatrix(arr) {
    return Array.isArray(arr[0]);
}

function add(a, b) {
    return isMatrix(a)
        ? a.map((row, i) => row.map((val, j) => val + b[i][j]))
        : a.map((val, i) => val + b[i]);
}

function subtract(a, b) {
    return isMatrix(a)
        ? a.map((row, i) => row.map((val, j) => val - b[i][j]))
        : a.map((val, i) => val - b[i]);
}

function divide(a, b) {
    return isMatrix(a)
        ? a.map((row, i) => row.map((val, j) => val / b[i][j]))
        : a.map((val, i) => val / b[i]);
}

function multiply(a, b) {
    return isMatrix(a)
        ? a.map((row, i) => row.map((val, j) => val * b[i][j]))
        : a.map((val, i) => val * b[i]);
}

function scale(a, s) {
    return isMatrix(a)
        ? a.map(row => row.map(val => val * s))
        : a.map(val => val * s);
}


function magnitude(v) { // 1D VECTOR
    return Math.sqrt(v.reduce((sum, val) => sum + val * val, 0));
}

function mvMul(m, v) { // MATRIX VECTOR
    return m.map(row => row.reduce((sum, val, i) => sum + val * v[i], 0));
}

function mmMul(a, b) {
    const result = Array(a.length).fill(0).map(() => Array(b[0].length).fill(0));
    for (let i = 0; i < a.length; i++) {
      for (let j = 0; j < b[0].length; j++) {
        for (let k = 0; k < b.length; k++) {
          result[i][j] += a[i][k] * b[k][j];
        }
      }
    }
    return result;
}
  


// CAMERA [0, 0, 0]

// CANVAS
const canvas = document.getElementById('canvas');
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;
const ctx = canvas.getContext('2d');
const centerX = canvas.width / 2;
const centerY = canvas.height / 2;
ctx.translate(centerX, centerY);

const fps = 60;

// APP
const d = 1000
const f = 10000 // far
const n = 100 //near
const A = (f + n) / (f - n)
const B = (-2 * f * n) / (f - n)
// const e = 1.60218e-19; C
// const k = 8.988e9; kg m M^2 / c^2 s^2
// const u = 1.6735575e-27 kg
// const p = 10e-12 
// mass u
// charge e
// distance pm
// second ps
// 1frame ps
// 1 unit: 1 picometer(pm)
// s 10e-15s
const k = 8.998e9 * ((10e12) * (10e12) * (10e12)) / (1.67355e-27) * ((1.6022e-19) * (1.6022e-19)) * ((1e-15) * (9e-15))

const pMatrix = [ // perspective matrix
    [d, 0, 0, 0, 0],
    [0, d, 0, 0, 0],
    [0, 0, A, 0, B],
    [0, 0, 0, d, 0],
    [0, 0, 1, 0, 0]
];

class Space {
    constructor(position, bound, damping) {
        this.position = position;
        this.rotation = [0, 0, 0]
        this.chargeLimit = 10e12; // the maximum distance the coulombic force gets calculated [1m]
        this.damping = damping// values 0 ~ 1
        this.bound = bound; // bound radius [1nm]
        this.elements = [];
        this.minZ = (A * (this.position[2] - this.bound) + B) / (this.position[2] - this.bound);
        this.maxZ = (A * (this.position[2] + this.bound) + B) / (this.position[2] + this.bound);

    }

    computeZ() {
        this.minZ = (A * (this.position[2] - this.bound) + B) / (this.position[2] - this.bound);
        this.maxZ = (A * (this.position[2] + this.bound) + B) / (this.position[2] + this.bound);
    }

    // Fabricate n atoms(atomicNumber) with a charge of (charge)
    spawn(atomicNumber, charge, n) {
        for (let i=0; i<n; i++) {
            const phi = Math.random() * Math.PI;
            const theta = Math.random() * 2 * Math.PI;
            const rho = Math.cbrt(Math.random()) * this.bound;
            const position = [rho * Math.sin(phi) * Math.cos(theta), rho * Math.sin(phi) * Math.sin(theta), rho * Math.cos(phi)];
            let particle = new Atom(position, atomicNumber);
            if (charge < 0) {
                particle.popE(Math.abs(charge));
            } else if (charge > 0) {
                particle.pushE(Math.abs(charge));
            }
            this.elements.push(particle);
        }
    }

    // Implements physics
    physics() {
        var iter = new Iter(this.elements);

        for (var [p1, p2] of iter.combinations(2)) {
            let r = magnitude(subtract(p2.position, p1.position)); // Distance
            // Collision
            if (r < p1.radius + p2.radius) {
                let m = p1.radius + p2.radius - r;
                let r1 = p1.mass / (p1.mass + p2.mass);
                let r2 = p2.mass / (p1.mass + p2.mass);
                let d1 = scale(subtract(p1.position, p2.position), (m * r2 / r));
                let d2 = scale(subtract(p2.position, p1.position), (m * r1 / r));
                p1.position = add(p1.position, d1);
                p2.position = add(p2.position, d2);
            }

            // Charges
            if (r > 0 && r < this.chargeLimit) {
                let cF = -k * ((p1.charge) * (p2.charge)) / ((r) * (r)); // Coulombic force
                let ma1 = cF / (p1.mass); // Magnitude of acceleration
                let ma2 = cF / (p2.mass);
                let da1 = scale(subtract(p2.position, p1.position), (ma1 / r)); // Normalizing direction vector into delta acceleration
                let da2 = scale(subtract(p1.position, p2.position), (ma2 / r));
                p1.accel = add(p1.accel, da1);
                p2.accel = add(p2.accel, da2);
            }
        }
    };

    moveElements() {
        for (var particle of space.elements) {
            // VERTLET INTEGRATION
            let temp = [...particle.position]; 
            let velocity = subtract(particle.position, particle._position);
            velocity = scale(velocity, 1 - this.damping);
            particle.position = add(add(particle.position, velocity), scale(particle.accel, dt * dt));

            // Boundary
            const distance = magnitude(particle.position);
            if (distance > this.bound) {
                const s = this.bound / distance;
                particle.position = scale(particle.position, s);
                particle._position = particle.position;

            }

            particle._position = temp;
            particle.accel = [0, 0, 0];
            particle.compute(this.position, this.rotation[0], this.rotation[1], this.rotation[2]);
            

        };


        space.elements.sort((a, b) => b.data[2] - a.data[2]);


        for (var particle of space.elements) {
            particle.draw(this.minZ, this.maxZ);
        }
    }
}

// ATOM
class Atom {
    constructor(position, atomicNumber, charge) {
        let index = atomicNumber - 1;
        this.position = position; // [x, y, z]
        const phi = Math.random() * Math.PI;
        const theta = Math.random() * 2 * Math.PI;
        const rho = Math.cbrt(Math.random()) * 0;
        const velocity = [rho * Math.sin(phi) * Math.cos(theta), rho * Math.sin(phi) * Math.sin(theta), rho * Math.cos(phi)];
        this._position = add([...this.position], velocity) // [x, y, z]
        this.radius = PeriodicTable[index].radius['empirical'] || PeriodicTable[index].radius['calculated']; // r
        this.accel = [0, 0, 0];// [ax, ay, az];
        this.mass = PeriodicTable[index].atomic_mass;
        this.charge = charge;
        this.element = PeriodicTable[index];
        this.electrons = atomicNumber;
        this.atomicNumber = atomicNumber;
        this.data = null; // screen position after matrix computation
        this.valenceE = this.element.valence_electrons;
    }

    compute(spacePos, rx, ry, rz) {
        const rxMatrix = [
            [1, 0, 0],
            [0, Math.cos(rx), -Math.sin(rx)],
            [0, Math.sin(rx), Math.cos(rx)],
        ];
        
        const ryMatrix = [
            [Math.cos(ry), 0, Math.sin(ry)],
            [0, 1, 0],
            [-Math.sin(ry), 0, Math.cos(ry)],
        ];
        
        const rzMatrix = [
            [Math.cos(rz), -Math.sin(rz), 0],
            [Math.sin(rz), Math.cos(rz), 0],
            [0, 0, 1],
        ];

        let position = mvMul(mmMul(rxMatrix, mmMul(ryMatrix, rzMatrix)), (this.position))
        let vector = (add(position, spacePos).concat([this.radius, 1], 0));

        vector = mvMul(pMatrix, vector);
        vector = scale(vector, 1 / vector[4]);
        this.data = vector
    }

    // shaded
    // draw(minZ, maxZ) {
    //     let v = 255 - ((this.data[2] - minZ) / (maxZ - minZ) * 150);

    //     // Radius
    //     ctx.beginPath();
    //     ctx.fillStyle = `rgba(${v}, ${255 - v}, ${255 - v}, 1)`;
    //     ctx.arc(this.data[0], this.data[1], Math.abs(this.data[3]), 0, 2 * Math.PI);
    //     ctx.fill();
    //     ctx.stroke();

    //     // Electrons
    //     for (let i = 0; i < this.electrons; i++) {
    //         const theta = Math.random() * 2 * Math.PI;
    //         const rho = Math.random() * this.data[3];
    //         ctx.beginPath();
    //         ctx.arc(this.data[0] + rho * Math.sin(theta), this.data[1] + rho * Math.cos(theta), 1, 0, 2 * Math.PI);
    //         ctx.stroke();
    //     }

    //     // Nucleus
    //     ctx.fillStyle = 'black'
    //     ctx.font = `${this.data[3] / 2}px Serif`;
    //     ctx.textBaseline = 'middle';
    //     ctx.textAlign = 'center';
    //     ctx.fillText(this.element.symbol.trim(), this.data[0], this.data[1]);
    // }

    draw(minZ, maxZ) {
        let color;

        if (this.charge > 0) {
            color = 'red';      // cation
        } else if (this.charge < 0) {
            color = 'blue';     // anion
        } else {
            color = 'gray';     // neutral
        }

        // Draw particle
        ctx.beginPath();
        ctx.fillStyle = color;
        ctx.arc(this.data[0], this.data[1], Math.abs(this.data[3]), 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();

        // Optional: electrons
        for (let i = 0; i < this.electrons; i++) {
            const theta = Math.random() * 2 * Math.PI;
            const rho = Math.random() * this.data[3];
            ctx.beginPath();
            ctx.arc(this.data[0] + rho * Math.sin(theta), this.data[1] + rho * Math.cos(theta), 1, 0, 2 * Math.PI);
            ctx.stroke();
        }

        // Nucleus
        ctx.fillStyle = 'black';
        ctx.font = `${this.data[3] / 2}px Serif`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText(this.element.symbol.trim(), this.data[0], this.data[1]);
    }


    popE(n) {
        for (let i = 0; i < n; i++) {
            this.electrons = this.electrons - 1;
        }
        this.charge = this.atomicNumber - this.electrons;
    }

    pushE(n) {
        for (let i = 0; i < n; i++) {
            this.electrons = this.electrons + 1;
        }
        this.charge = this.atomicNumber - this.electrons;
    }
}



const space = new Space([0, 0, 10000], 2e3, 0.01)

// NaCl
space.spawn(11, 1, 100);
space.spawn(17, -1, 100);

// CaF2
// space.spawn(20, 2, 25);
// space.spawn(9, -1, 50);

// KBr
// space.spawn(19, 1, 50);
// space.spawn(35, -1, 50);

// CsCl
// space.spawn(55, 1, 50);
// space.spawn(17, -1, 50);

// Al2O3
// space.spawn(13, 3, 20);
// space.spawn(8, -2, 30);

// ZnS 
// space.spawn(30, 2, 10);
// space.spawn(16, -2,10);

// Fe2Cu3
// space.spawn(26, 3, 10);
// space.spawn(8, -2, 10);

document.addEventListener('keydown', (e) => {
    const sensitivityR = 0.1;
    const sensitivityZ = 100;

    switch (e.key) {
        case 'ArrowUp':
            space.rotation[0] -= sensitivityR;
            break;
        case 'ArrowDown':
            space.rotation[0] += sensitivityR; 
            break;
        case 'ArrowLeft':
            space.rotation[1] += sensitivityR; 
            break;
        case 'ArrowRight':
            space.rotation[1] -= sensitivityR;
            break;
        case 'i':
            space.position[2] -= sensitivityZ;
            space.computeZ();
            break;
        case 'o':
            space.position[2] += sensitivityZ;
            space.computeZ();
            break;
        
    }
});

let _t = performance.now();
let dt = 0;
let t = null;

// Main loop
function main() {
    t = performance.now();
    dt = (t - _t) / 1000;
    _t = t;
    ctx.clearRect(-canvas.width/2, -canvas.height/2, canvas.width, canvas.height);

    space.physics();
    space.moveElements();

    setTimeout(() => {
        requestAnimationFrame(main);
    }, 1000 / fps);
};

main();