---
title: 'Saga'
summary: 'A custom physically based rendering library for Unity''s Universal Render Pipeline (URP 17), replacing URP''s Lit shader with its own shading model.'
role: 'Solo project'
stack: ['Unity', 'URP', 'HLSL', 'C#', 'PBR']
year: 2026
order: 3
cover: '../../assets/saga.avif'
coverAlt: 'A cobblestone street corner outside a green Parisian-style restaurant, Le Petit Coin, with red awnings, string lights, café tables and a blue scooter parked by the kerb'
description: 'On top of that shading model sit a small set of renderer features and components, each an independent, tunable system. The Saga/Standard shader is metallic-roughness PBR: Cook-Torrance direct lighting for every light, and indirect lighting from baked GI and reflection probes weighted by an analytic environment BRDF, so it needs no lookup texture.'
description2: 'Materials take albedo, a normal map and a packed ORM texture, with world-space triplanar UVs for architecture, parallax occlusion mapping and emissive maps that feed HDR bloom.'
gallery:
  - src: '../../assets/dod-temp-20.avif'
    alt: 'Saga rendering pipeline output'
  - src: '../../assets/dod-temp-20.avif'
    alt: 'Saga stylized visuals'
link: 'https://github.com/michaelsalton/Saga'
draft: false
---

### Systems

- **Standard shader**: GGX normal distribution, height-correlated Smith masking-shadowing and Schlick Fresnel, with the shared BRDF terms in `ShaderLibrary/PBR.hlsl`.
- **Depth and normal outlines**: a screen-space renderer feature with separate thresholds for silhouettes and creases. Outlines can be lit by the scene, and a per-object control mask gives each object its own weights and threshold bias.
- **Water**: the most developed system. A tessellated grid with vertex waves, depth-based colour, edge-aware refraction, projected caustics, planar reflections through an oblique clip plane, shoreline foam, sun specular and sparkles, plus a floater component for props.
- **Optional low-resolution presentation**: from Saga's earlier pixel-art direction, a pixel camera that renders at a low internal resolution and snaps to its grid, and a quantize pass that posterizes the image with optional ordered dithering.

You can read more about the BRDF behind the Standard shader [**here**](/devlog/saga-cook-torrance-brdf).
