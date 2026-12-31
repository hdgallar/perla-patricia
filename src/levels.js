// 3 handcrafted Nintendo 64-style obstacle stages for Salchicha 64
// Jump reach math:
//   Single jump: ~8.5 units horizontal, ~2.8 units height
//   Double jump: ~15.5 units horizontal, ~5.2 units height
//   Dash bonus:  ~5.0 extra horizontal reach
// Dog travels primarily along -Z toward the Golden Sausage Trophy!
(function () {
  const S64 = (window.Salchicha64 = window.Salchicha64 || {});

  function plat(x, y, z, w, h, d, tex, color, opts) {
    return Object.assign({ x, y, z, w, h, d, tex, color }, opts || {});
  }

  function bouncePad(x, y, z, r = 1.45, power = 21.5) {
    return { x, y, z, r, power };
  }

  function boostPad(x, y, z, w, d, dirX, dirZ, speed = 22) {
    return { x, y, z, w, d, dirX, dirZ, speed };
  }

  function spinner(x, y, z, radius, speed, armThickness = 0.65, yHeight = 0.9) {
    return { x, y, z, radius, speed, armThickness, yHeight, angle: 0 };
  }

  function bumper(x, y, z, radius = 1.15, phase = 0, moveX = 0, moveZ = 0, speed = 0) {
    return { x, baseX: x, y, z, baseZ: z, radius, phase, moveX, moveZ, speed };
  }

  function checkpoint(x, y, z) {
    return { x, y, z, activated: false };
  }

  function bone(x, y, z) {
    return { x, y, z, collected: false };
  }

  function tree(x, y, z, scale = 1) {
    return { x, y, z, scale };
  }

  S64.STAGES = [
    // =========================================================
    // ETAPA 1: PRADERA DEL HUESO (Sunny N64 Meadow Hills)
    // =========================================================
    {
      id: 0,
      name: 'Pradera del Hueso',
      atmosphere: {
        fog: [0.46, 0.77, 0.98],
        skyLight: [0.85, 0.94, 1.0],
        groundLight: [0.42, 0.50, 0.34],
        sunColor: [1.0, 0.97, 0.85],
        fogStart: 42,
        fogEnd: 138
      },
      seaTex: 'water',
      seaY: -7.5,
      seaColor: [1, 1, 1, 0.9],
      spawn: [0, 1.8, 0],
      goal: { x: 0, y: 5.5, z: -120 },
      platforms: [
        // Start meadow island
        plat(0, -1, 0, 11, 2, 11, 'grass', [1, 1, 1], { sideTex: 'stone', sideColor: [0.82, 0.67, 0.48] }),
        // Stepping stones
        plat(0, -0.4, -10.5, 5.5, 1.6, 5, 'grass', [1, 1, 1], { sideTex: 'stone', sideColor: [0.8, 0.65, 0.46] }),
        plat(3.2, 0.4, -19, 5.2, 1.6, 5, 'grass', [1, 1, 1], { sideTex: 'stone', sideColor: [0.8, 0.65, 0.46] }),
        plat(-2.2, 1.2, -27.5, 5.5, 1.6, 5, 'grass', [1, 1, 1], { sideTex: 'stone', sideColor: [0.8, 0.65, 0.46] }),

        // Wide spinner arena + Checkpoint 1
        plat(0, 1.2, -41, 13, 2, 14, 'stone', [1, 0.97, 0.9]),

        // Moving wooden bridge platform 1 & 2
        plat(-2.5, 1.5, -53, 4.8, 1.0, 4.8, 'wood', [1, 0.95, 0.86], {
          moveX: 4.5, moveSpeed: 1.45, movePhase: 0
        }),
        plat(2.5, 2.0, -61.5, 4.8, 1.0, 4.8, 'wood', [1, 0.95, 0.86], {
          moveX: -4.5, moveSpeed: 1.65, movePhase: 1.5
        }),

        // Bounce mushroom island + Checkpoint 2
        plat(0, 1.8, -71, 9.5, 2, 9, 'grass', [1, 1, 1], { sideTex: 'stone', sideColor: [0.8, 0.65, 0.46] }),

        // Elevated sunny plateau after bounce pad
        plat(0, 5.2, -83, 10, 2, 10, 'grass', [1, 1, 1], { sideTex: 'stone', sideColor: [0.8, 0.65, 0.46] }),

        // Twin boost ramp sprint!
        plat(0, 5.2, -98.5, 6.2, 1.5, 12, 'wood', [1, 0.96, 0.88]),

        // Checkered finish plaza!
        plat(0, 4.5, -118, 12, 2, 14, 'goal', [1, 1, 1], { sideTex: 'stone', sideColor: [0.95, 0.88, 0.65] })
      ],
      spinners: [
        spinner(0, 2.2, -41, 5.8, 1.65, 0.65, 0.72),
        spinner(0, 6.2, -83, 4.6, -2.0, 0.6, 0.72)
      ],
      bumpers: [
        bumper(-2.2, 6.7, -96.5, 1.1, 0, 0, 0, 0),
        bumper(2.2, 6.7, -96.5, 1.1, 0, 0, 0, 0)
      ],
      bouncePads: [
        bouncePad(0, 2.8, -72.5, 1.65, 21.5)
      ],
      boostPads: [
        boostPad(0, 6.0, -93.2, 3.6, 2.8, 0, -1, 22)
      ],
      checkpoints: [
        checkpoint(0, 2.2, -35.5),
        checkpoint(0, 2.8, -68.5)
      ],
      bones: [
        bone(0, 1.5, -10.5),
        bone(3.2, 2.4, -19),
        bone(-2.2, 3.2, -27.5),
        bone(-4, 3.5, -41),
        bone(4, 3.5, -41),
        bone(0, 3.2, -53),
        bone(0, 3.8, -61.5),
        bone(0, 7.6, -76.5),
        bone(0, 7.8, -83),
        bone(0, 7.4, -96.5),
        bone(-2.5, 6.8, -114),
        bone(2.5, 6.8, -114)
      ],
      trees: [
        tree(-4.1, 0, 3.5, 1.05),
        tree(4.0, 0, 3.2, 0.9),
        tree(-5.0, 2.2, -36, 0.9),
        tree(5.0, 2.2, -46, 1.1),
        tree(-3.6, 2.8, -73, 0.85),
        tree(3.8, 2.8, -69, 0.95),
        tree(-4.2, 5.5, -122, 1.2),
        tree(4.2, 5.5, -122, 1.2)
      ]
    },

    // =========================================================
    // ETAPA 2: CAÑÓN DEL QUESO (Sunset Canyon & Lava Ruins)
    // =========================================================
    {
      id: 1,
      name: 'Cañón del Queso',
      atmosphere: {
        fog: [0.96, 0.56, 0.34],
        skyLight: [1.0, 0.82, 0.62],
        groundLight: [0.55, 0.28, 0.18],
        sunColor: [1.0, 0.88, 0.68],
        fogStart: 36,
        fogEnd: 126
      },
      seaTex: 'lava',
      seaY: -6.5,
      seaColor: [1, 1, 1, 1],
      spawn: [0, 1.8, 0],
      goal: { x: 0, y: 6.2, z: -129 },
      platforms: [
        plat(0, -1, 0, 10, 2, 10, 'canyon', [1, 1, 1]),
        // Boost runway right at the start!
        plat(0, -1, -12.5, 5.5, 2, 10, 'stone', [1, 0.92, 0.8]),
        // Left-right zigzag cheese slabs
        plat(-4.5, -0.2, -23.5, 5.2, 1.5, 5.2, 'canyon', [1, 1, 1]),
        plat(4.0, 0.5, -31.5, 5.2, 1.5, 5.2, 'canyon', [1, 1, 1]),
        // Checkpoint 1 + double hazard arena
        plat(0, 0.8, -44, 12, 2, 14, 'canyon', [1, 0.96, 0.88]),
        // Elevator moving vertically!
        plat(0, 1.0, -56.5, 5.4, 1.2, 5.4, 'wood', [1, 0.92, 0.78], {
          moveY: 2.8, moveSpeed: 1.7, movePhase: 0
        }),
        // High canyon bridge with rolling bumpers
        plat(0, 3.6, -71, 6.2, 1.8, 17, 'stone', [1, 0.9, 0.78]),
        // Checkpoint 2 island
        plat(0, 3.6, -86, 9.5, 2, 8.5, 'canyon', [1, 1, 1]),
        // Fast sliding cheese platforms
        plat(0, 3.8, -97.5, 4.6, 1.2, 4.6, 'canyon', [1, 1, 0.9], {
          moveX: 5.0, moveSpeed: 2.15, movePhase: 0
        }),
        plat(0, 4.4, -106.5, 4.6, 1.2, 4.6, 'canyon', [1, 1, 0.9], {
          moveX: -5.0, moveSpeed: 2.25, movePhase: 1.2
        }),
        // Boost jump gap to finish
        plat(0, 5.2, -116, 6.2, 1.4, 6.2, 'wood', [1, 0.94, 0.8]),
        // Finish plaza
        plat(0, 5.2, -128.5, 11.5, 2, 12, 'goal', [1, 1, 1], { sideTex: 'canyon', sideColor: [1, 0.9, 0.7] })
      ],
      spinners: [
        spinner(-2.8, 1.8, -44, 4.2, 2.2, 0.65, 0.72),
        spinner(2.8, 1.8, -44, 4.2, -2.2, 0.65, 0.72)
      ],
      bumpers: [
        bumper(0, 5.3, -66.5, 1.25, 0, 2.5, 0, 2.6),
        bumper(0, 5.3, -72.0, 1.25, 2.0, 2.5, 0, 2.8),
        bumper(0, 5.3, -77.5, 1.25, 4.0, 2.5, 0, 3.0)
      ],
      bouncePads: [
        bouncePad(-3.2, 4.6, -86, 1.5, 20.5)
      ],
      boostPads: [
        boostPad(0, 0.05, -10.5, 3.6, 3.0, 0, -1, 24),
        boostPad(0, 5.95, -115.5, 3.8, 2.8, 0, -1, 24)
      ],
      checkpoints: [
        checkpoint(0, 1.8, -38.5),
        checkpoint(0, 4.6, -84.5)
      ],
      bones: [
        bone(0, 1.6, -12.5),
        bone(-4.5, 2.0, -23.5),
        bone(4.0, 2.8, -31.5),
        bone(0, 3.2, -44),
        bone(0, 5.5, -56.5),
        bone(-1.8, 5.9, -68),
        bone(1.8, 5.9, -74),
        bone(-3.2, 8.2, -86),
        bone(0, 6.2, -97.5),
        bone(0, 6.8, -106.5),
        bone(0, 7.6, -116),
        bone(-2.5, 7.5, -126),
        bone(2.5, 7.5, -126)
      ],
      trees: [
        tree(-3.8, 0, 3.5, 0.9),
        tree(3.8, 0, 3.5, 0.9)
      ]
    },

    // =========================================================
    // ETAPA 3: CASTILLO NUBOSO (Twilight Skytop Finale)
    // =========================================================
    {
      id: 2,
      name: 'Castillo Nuboso',
      atmosphere: {
        fog: [0.35, 0.36, 0.68],
        skyLight: [0.88, 0.78, 1.0],
        groundLight: [0.34, 0.28, 0.56],
        sunColor: [1.0, 0.88, 0.96],
        fogStart: 38,
        fogEnd: 132
      },
      seaTex: 'cloud',
      seaY: -8.0,
      seaColor: [0.72, 0.68, 0.95, 0.75],
      spawn: [0, 1.8, 0],
      goal: { x: 0, y: 9.8, z: -137 },
      platforms: [
        plat(0, -1, 0, 10, 2, 10, 'cloud', [1, 1, 1]),
        // Blinking sky bridge! (clearly telegraphed rhythm)
        plat(0, -0.4, -10, 4.8, 1.2, 4.8, 'cloud', [1, 0.95, 1], {
          blinkPeriod: 3.6, blinkOffset: 0
        }),
        plat(0, 0.4, -17.5, 4.8, 1.2, 4.8, 'cloud', [1, 0.95, 1], {
          blinkPeriod: 3.6, blinkOffset: 1.2
        }),
        plat(0, 1.2, -25, 4.8, 1.2, 4.8, 'cloud', [1, 0.95, 1], {
          blinkPeriod: 3.6, blinkOffset: 2.4
        }),
        // Checkpoint 1 + rotating cloud ring
        plat(0, 1.6, -37, 11.5, 2, 11.5, 'cloud', [1, 1, 1]),
        // High bounce leap island
        plat(0, 5.2, -50.5, 9, 2, 9, 'cloud', [1, 0.98, 1]),
        // Narrow royal balance beam with moving bumpers
        plat(0, 5.2, -66.5, 4.2, 1.4, 18, 'wood', [0.95, 0.88, 1]),
        // Checkpoint 2 + dual moving sky platforms
        plat(0, 5.4, -82.5, 10, 2, 9, 'cloud', [1, 1, 1]),
        plat(-3.5, 6.2, -94, 4.6, 1.2, 4.6, 'cloud', [1, 0.95, 1], {
          moveY: 2.2, moveSpeed: 2.0, movePhase: 0
        }),
        plat(3.5, 7.2, -103, 4.6, 1.2, 4.6, 'cloud', [1, 0.95, 1], {
          moveX: -4.2, moveSpeed: 2.0, movePhase: 1.0
        }),
        // Final gauntlet spinner deck
        plat(0, 7.8, -116, 11, 2, 12, 'stone', [0.92, 0.88, 1]),
        // Grand trophy pedestal!
        plat(0, 8.8, -136.5, 13, 2, 14, 'goal', [1, 1, 1], { sideTex: 'cloud', sideColor: [1, 0.9, 1] })
      ],
      spinners: [
        spinner(0, 2.6, -37, 5.2, 2.2, 0.6, 0.72),
        spinner(0, 8.8, -116, 5.4, -2.55, 0.65, 0.72)
      ],
      bumpers: [
        bumper(0, 6.9, -62.5, 1.05, 0, 2.1, 0, 2.9),
        bumper(0, 6.9, -70.5, 1.05, 2.6, 2.1, 0, 3.2)
      ],
      bouncePads: [
        bouncePad(0, 2.6, -41.2, 1.6, 23.0),
        bouncePad(0, 6.4, -85.5, 1.5, 18.5)
      ],
      boostPads: [
        boostPad(0, 8.85, -121.0, 3.6, 2.8, 0, -1, 25)
      ],
      checkpoints: [
        checkpoint(0, 2.6, -33.5),
        checkpoint(0, 6.4, -80.5)
      ],
      bones: [
        bone(0, 1.8, -10),
        bone(0, 2.6, -17.5),
        bone(0, 3.4, -25),
        bone(-3.8, 3.8, -37),
        bone(3.8, 3.8, -37),
        bone(0, 8.2, -45),
        bone(0, 7.6, -50.5),
        bone(0, 7.5, -66.5),
        bone(0, 7.8, -82.5),
        bone(-3.5, 9.2, -94),
        bone(3.5, 9.8, -103),
        bone(0, 10.2, -116),
        bone(-3, 11.2, -133),
        bone(3, 11.2, -133)
      ],
      trees: [
        tree(-3.8, 0, 3.5, 0.9),
        tree(3.8, 0, 3.5, 0.9),
        tree(-4.5, 9.8, -141, 1.25),
        tree(4.5, 9.8, -141, 1.25)
      ]
    }
  ];
})();
