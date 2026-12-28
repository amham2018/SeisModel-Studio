// The elastic half of wave-volume-attenuation-gpu.mjs, so that both can run side by side.
process.env.ONLY||='3,4,5,6';await import('./wave-volume-attenuation-gpu.mjs');
