---
title: 'NeuralGlare: Real-Time Physically Based Lens Glare'
slug: 'neuralglare'
summary: 'A bloom mip pyramid with tiny MLPs in its upsample passes, trained to reproduce physically based, spatially varying lens glare at roughly the cost of ordinary pyramid bloom.'
date: 2026-10-15
updated: 2026-11-09
tags: ['neural rendering', 'bloom', 'slang', 'unity', 'unreal', 'optics']
cover: '../../assets/neuralglare.avif'
coverAlt: 'Low sun bursting through a pine forest at dusk into a starburst of glare streaks, backlighting tall grass seed heads in the foreground'
type: 'Independent Research (in progress)'
links:
  - label: 'View on GitHub'
    href: 'https://github.com/michaelsalton/NeuralGlare'
draft: false
---

#### Summary

Real lens point spread functions change across the frame. Off-axis, coma, astigmatism and
cat's-eye vignetting stretch and skew the starburst, but every real-time bloom applies one
kernel everywhere. Pyramid bloom is cheap but not physically correct, and FFT convolution
bloom is correct for a single kernel but costs milliseconds. NeuralGlare keeps the standard
bloom mip pyramid and adds a tiny MLP to each upsample pass. It is trained against a
wave-optics reference built from a real-ray-traced lens prescription (a Nikon 35mm f/2), so
it can reproduce spatially varying, chromatic glare for close to the cost of ordinary bloom.

#### Key Insights

- **The MLPs predict filter weights, not colours.** HDR values only pass through a weighted
  sum, so the output is linear in scene light by construction, as real glare is. Screen
  position is the only network input.
- **One Slang source for training and deployment.** The network is trained from Python with
  SlangPy and compiled with `slangc` to HLSL for the engines. Unity's output from the
  generated HLSL is bit-exact with Python's on every mip and level.
- **Unreal's convolution bloom doesn't apply the kernel as given.** Feeding it our PSF showed
  clamping, tinting and mixed-up channel normalisation in its FFT. It also costs
  1.00 / 2.53 / 5.48 ms at 1080p / 1440p / 4K on an RTX 2070, against 0.17 ms for Gaussian
  bloom at 1080p.

#### Practical Note

The networks are tiny, a few hundred multiply-adds per pixel per level, and run on the
plain HLSL scalar path, so no tensor cores or cooperative vectors are needed. That keeps the
technique within reach of a stock Unity URP renderer feature on low-end GPUs.
