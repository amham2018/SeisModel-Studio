// Tilted rock with attenuation: the lossy half of wave-volume-elastic-tti.mjs, so that both can run side by side.
process.env.LOSS='1';process.env.ONLY||='upright,layers,still';await import('./wave-volume-elastic-tti.mjs');
