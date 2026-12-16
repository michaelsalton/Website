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

### D: Normal Distribution Function

This function accounts for the fraction of facets which reflect light at the viewer. A few different model variations can be used here: Blinn-Phong, Beckmann, or GGX, which I use.

$$
D_{GGX}(\mathbf{h}) = \frac{\alpha^2}{\pi \left( (\mathbf{n} \cdot \mathbf{h})^2 (\alpha^2 - 1) + 1 \right)^2}, \qquad \alpha = \text{roughness}^2
$$

### G: Geometric Attenuation Function

This function accounts for the attenuation (the loss in energy) caused by the shadowing and masking of neighbouring microfacets. It describes the fraction of microfacets that are neither occluded nor shadowed.

As with the NDF, there are a few different options for the geometric attenuation function, and the modern ones mainly derive from the 1967 work of B. G. Smith. Smith splits G into separate masking and shadowing terms derived from the NDF. I use the height-correlated form with GGX.

$$
G_2(\mathbf{l}, \mathbf{v}) = \frac{1}{1 + \Lambda(\mathbf{v}) + \Lambda(\mathbf{l})}, \qquad \Lambda(\mathbf{s}) = \frac{-1 + \sqrt{1 + \alpha^2 \tan^2 \theta_s}}{2}
$$

In practice G is folded together with the specular denominator into a single visibility term, which cancels the division and is cheaper to evaluate:

$$
V(\mathbf{l}, \mathbf{v}) = \frac{G_2}{4 (\mathbf{n} \cdot \mathbf{l})(\mathbf{n} \cdot \mathbf{v})} = \frac{0.5}{(\mathbf{n} \cdot \mathbf{l}) \sqrt{(\mathbf{n} \cdot \mathbf{v})^2 (1 - \alpha^2) + \alpha^2} + (\mathbf{n} \cdot \mathbf{v}) \sqrt{(\mathbf{n} \cdot \mathbf{l})^2 (1 - \alpha^2) + \alpha^2}}
$$

### F: Fresnel Function

This function accounts for the Fresnel effect, which is when rays with a high angle of incidence reflect more specularly. In my model I use Schlick's approximation of the Fresnel effect.

$$
F_{Schlick}(\mathbf{v}, \mathbf{h}) = F_0 + (1 - F_0) \left( 1 - (\mathbf{v} \cdot \mathbf{h}) \right)^5
$$

![A sphere shaded with a rusted metal material: bare grey metal with sharp highlights showing through patches of rough, matte orange-brown rust, on a black background](./images/Rusted_Metal.png)
_Rusted metal: smooth, reflective bare metal next to rough, diffuse rust._

## Image-Based Lighting

Now that the model supports shading from a single light, I'll discuss how it supports a whole environment.

The core idea here is from Brian Karis (Epic Games, 2013). Unlike a point light, an environment map lights the surface from every direction, so shading it means integrating the BRDF over the entire environment map. That's too expensive to do per pixel, so we have to approximate it.

The integral is split into two parts that each depend on fewer variables: the environment part and the BRDF part.

<!-- TODO: explain more about Karis's split-sum IBL here -->

## Multiscatter Energy Compensation

Cook-Torrance is a single-scattering model, which means each ray hits one microfacet then reflects. The G term removes the light that is blocked by a neighbouring microfacet, and then that light is gone. However, physically the light would bounce to other facets, which means the model is losing energy, especially on rough surfaces.
