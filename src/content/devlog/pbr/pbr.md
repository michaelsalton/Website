---
title: 'Physically Based Shading in HLSL'
slug: 'physically-based-shading-in-hlsl'
summary: 'My custom physically based shading model built in HLSL: includes GGX, height-correlated Smith visibility and Schlick Fresnel, multiscatter compensation energy-balanced diffuse for the ambient side.'
date: 2026-12-11
tags: ['hlsl', 'pbr', 'brdf']
cover: './images/Concrete.png'
coverAlt: 'A sphere shaded with a weathered concrete material, patches of smooth and rough worn surface catching the light, on a black background'
draft: false
--- 

This project demonstrates a standard shading technique used in real-time rendering. The model is the Cook-Torrance BRDF (Bidirectional Reflectance Distribution Function).

The shader is written in HLSL and built within Unity's Universal Render Pipeline. I'll share an overview of my model, some implementation details, and some of my results. This isn't a tutorial (I don't think we need any more tutorials for Cook-Torrance shading) but rather a showcase of my personal work and a way for me to share things I find interesting.

## The Model

I implement the Cook-Torrance shading model from 1982, proposed by Robert Cook and Kenneth Torrance. The model improves physical accuracy over the previous Blinn-Phong and similar models, mainly by accounting for energy conservation.

The equation for the Cook-Torrance model is:

$$
f_r(\mathbf{l}, \mathbf{v}) = k_d \, \frac{c}{\pi} + k_s \, f_{spec}(\mathbf{l}, \mathbf{v})
$$

The equation for the specular reflection is:

$$
f_{spec}(\mathbf{l}, \mathbf{v}) = \frac{D(\mathbf{h}) \, G(\mathbf{l}, \mathbf{v}) \, F(\mathbf{v}, \mathbf{h})}{4 \, (\mathbf{n} \cdot \mathbf{l}) \, (\mathbf{n} \cdot \mathbf{v})}
$$

This equation contains the terms D, G, and F, which is where the accuracy of this model comes from.

Here $\mathbf{n}$ is the surface normal, $\mathbf{l}$ points toward the light, $\mathbf{v}$ points toward the viewer, and $\mathbf{h}$ is the half vector halfway between them, $\mathbf{h} = \text{normalize}(\mathbf{l} + \mathbf{v})$.

The model treats the surface as millions of tiny mirror-like facets, called microfacets, each with its own normal. A facet only reflects light from $\mathbf{l}$ into $\mathbf{v}$ if its normal lines up with $\mathbf{h}$.

### D: Normal Distribution Function

This function describes how the microfacet normals are spread out. Evaluated at $\mathbf{h}$, it tells us how many facets are oriented to reflect light at the viewer. A smooth surface has its normals tightly concentrated around $\mathbf{n}$, which gives a tall, narrow peak and a sharp highlight. A rough surface spreads them out, which gives a broad, dim highlight.

There are a few options here: a normalized Blinn-Phong distribution, Beckmann, or GGX (also called Trowbridge-Reitz), which I use. GGX has a longer tail than the others, so highlights fade out softly, which matches how real materials look.


$$
D_{GGX}(\mathbf{h}) = \frac{\alpha^2}{\pi \left( (\mathbf{n} \cdot \mathbf{h})^2 (\alpha^2 - 1) + 1 \right)^2}, \qquad \alpha = \text{roughness}^2
$$

The roughness from the material is squared before use. This remapping, from Disney's 2012 BRDF, makes the roughness slider feel perceptually linear; otherwise most of the visible change happens at the low end.

### G: Geometric Attenuation Function

This function accounts for the attenuation (the loss in energy) caused by the shadowing and masking of neighbouring microfacets. It describes the fraction of microfacets that are neither occluded nor shadowed.

As with the NDF, there are a few different options for the geometric attenuation function, and the modern ones mainly derive from the 1967 work of B. G. Smith. Smith splits G into separate masking and shadowing terms derived from the NDF. I use the height-correlated form with GGX.

$$
G_2(\mathbf{l}, \mathbf{v}) = \frac{1}{1 + \Lambda(\mathbf{v}) + \Lambda(\mathbf{l})}, \qquad \Lambda(\mathbf{s}) = \frac{-1 + \sqrt{1 + \alpha^2 \tan^2 \theta_s}}{2}
$$

Here $\Lambda(\mathbf{v})$ is the masking term and $\Lambda(\mathbf{l})$ is the shadowing term. $\theta_s$ in the angle between $\mathbf{s}$  and the normal, and $\alpha$ is the same rougness as in D. $\Lambda$ grows as a direction gets closer to grazing and as the surface gets rougher, which is when the most light gets blocked. (The 2 in $G_2$ just marks that it covers both directions; it's the G in the specular equation above.)

In practice G is folded together with the specular denominator into a single visibility term:

$$
V(\mathbf{l}, \mathbf{v}) = \frac{G_2}{4 (\mathbf{n} \cdot \mathbf{l})(\mathbf{n} \cdot \mathbf{v})}, \qquad f_{spec} = D \, V \, F
$$

Written out in terms of n·l and n·v, the denominator cancels, leaving a cheaper expression with no division by n·l, which approaches zero at grazing angles.

### F: Fresnel Function

This function accounts for the Fresnel effect: the closer to grazing you look at a surface, the more light it reflects instead of letting in. It's why a lake looks clear when you look straight down but turns into a mirror near the horizon.

The full Fresnel equations are expensive and depend on the material's index of refraction, so I use Schlick's approximation:

$$
F_{Schlick}(\mathbf{v}, \mathbf{h}) = F_0 + (1 - F_0) \left( 1 - (\mathbf{v} \cdot \mathbf{h}) \right)^5
$$

$F_0$ is the reflectance when looking at the surface head-on, and the curve rises from it to full reflection at grazing angles. It uses $\mathbf{v} \cdot \mathbf{h}$ rather than $\mathbf{v} \cdot \mathbf{n}$ because the reflection happens on the microfacets, and the ones reflecting toward the viewer are oriented along $\mathbf{h}$.

$F_0$ is also where the difference between metals and non-metals comes from. Non-metals (dielectrics) reflect about 4% of light head-on, with no tint. Metals reflect far more and tint the reflection with their own colour, so for a metal $F_0$ is the albedo. I blend between the two with the material's metallic value:

$$
F_0 = \text{lerp}(0.04, \; \text{albedo}, \; \text{metallic})
$$

## Image-Based Lighting

Now that the model supports shading from a single light, I'll discuss how it supports a whole environment.

Unlike a single light, an environment map lights the surface from every direction, so shading it means integrating the BRDF over the whole sphere of incoming light, $L_i$:

$$
\int_\Omega L_i(\mathbf{l}) \, f_{spec}(\mathbf{l}, \mathbf{v}) \, (\mathbf{n} \cdot \mathbf{l}) \, d\mathbf{l}
$$

That's far too expensive to evaluate per pixel. The standard approximation is Brian Karis's *split sum*, from *Real Shading in Unreal Engine 4* (SIGGRAPH 2013), which splits the integral into two parts that can each be precomputed:

$$
\approx
\underbrace{\frac{\int_\Omega L_i(\mathbf{l}) \, D(\mathbf{h}) \, (\mathbf{n} \cdot \mathbf{l}) \, d\mathbf{l}}{\int_\Omega D(\mathbf{h}) \, (\mathbf{n} \cdot \mathbf{l}) \, d\mathbf{l}}}_{\text{prefiltered environment}}
\cdot
\underbrace{\int_\Omega f_{spec}(\mathbf{l}, \mathbf{v}) \, (\mathbf{n} \cdot \mathbf{l}) \, d\mathbf{l}}_{\text{environment BRDF}}
$$

**The environment part** is the environment map blurred by the GGX lobe. It depends only on the reflection direction and the roughness, so it can be baked ahead of time: each mip level of a cubemap holds the blur for one roughness, and the shader samples the mip that matches. Unity's reflection probes already do this prefiltering, so I sample them along the reflection vector.

**The BRDF part** depends only on $\mathbf{n} \cdot \mathbf{v}$ and roughness. $F_0$ factors out of it, leaving a scale and a bias:

$$
\int_\Omega f_{spec} \, (\mathbf{n} \cdot \mathbf{l}) \, d\mathbf{l} \approx F_0 \cdot A + B
$$

These are usually stored in a 2D lookup texture. I use Karis's analytic fit of that texture instead (from his 2014 post on physically based shading on mobile), which computes $A$ and $B$ from a few multiply-adds with no texture sample. The final reflection is the prefiltered environment multiplied by $F_0 A + B$.

$A + B$ is also the fraction of light the specular lobe keeps when $F_0 = 1$, which turns out to be exactly what the next section needs.

## Multiscatter Energy Compensation

Cook-Torrance is a single-scattering model, which means each ray hits one microfacet then reflects. The G term removes the light that is blocked by a neighbouring microfacet, and then that light is gone. Physically, though, that light would bounce off another facet and some of it would still escape, so the model loses energy. The loss grows with roughness: rough metals like gold or cast iron render noticeably darker and duller than they should, while smooth surfaces are barely affected.

It's mostly a problem for metals. Each extra bounce multiplies the light by the Fresnel reflectance again, so a dielectric reflecting 4% has very little to lose, while a metal reflecting most of the light loses a lot.

The way to measure it is a *white furnace test*: put the surface in a uniform white environment. A surface that reflects all its light should vanish into the background. With $F_0 = 1$, the single-scatter lobe only reflects

$$
E = A + B
$$

which is the same $A$ and $B$ from the environment BRDF above, so the missing energy is $1 - E$. Following Emmanuel Turquin's *Practical Multiple Scattering Compensation for Microfacet Models* (ILM, 2019), which Filament also uses, I scale the specular lobe to make up the difference:

$$
f_{spec}' = f_{spec} \left( 1 + F_0 \left( \frac{1}{E} - 1 \right) \right)
$$

At $F_0 = 1$ the factor is $1/E$, which restores all the lost energy. At $F_0 = 0.04$ it stays close to 1, matching the point above that dielectrics barely need it. I apply the same factor to both the direct lights and the environment reflection. It costs a few multiply-adds and no extra texture, since $A$ and $B$ are already computed.

## Energy-Balanced Diffuse

The model so far adds a diffuse term and a specular term together, but nothing stops the two from adding up to more light than came in.

When light hits a dielectric, it splits at the surface. Some of it, set by the Fresnel reflectance, bounces straight off: that's specular. It never touches the pigment, so it keeps the light's colour, which is why highlights on red plastic are white. The rest refracts into the material, scatters off pigment particles, is partly absorbed (which is where the colour comes from), and whatever is left eventually leaves in random directions: that's diffuse. Every photon goes one way or the other, so for a real surface:

$$
\text{specular share} + \text{diffuse share} \leq 1
$$

Giving diffuse a constant share breaks that. The specular share rises toward grazing angles with Fresnel, but the diffuse share stays the same, so near the silhouette the two together reflect more light than the surface received. In ambient light this shows up as a faint glowing rim, and in a white furnace a dielectric sphere's edges come out brighter than the environment around them.

The fix is to give diffuse only what specular didn't take. The environment BRDF already tells us how much light the specular lobe reflects in total, including the multiscatter compensation, so the diffuse weight, the $k_d$ from the model equation, is the remainder:

$$
k_d = (1 - \text{metallic}) \, (1 - E_{spec}), \qquad E_{spec} = (F_0 A + B) \cdot \left( 1 + F_0 \left( \frac{1}{E} - 1 \right) \right)
$$

The $(1 - \text{metallic})$ term is there because metals have no diffuse at all: the light that enters a metal is absorbed rather than scattered back out.

This only needs to happen for ambient lighting, where diffuse and specular are both integrated over the same environment. For direct lights I use a constant diffuse weight of $(1 - F_0)$.
