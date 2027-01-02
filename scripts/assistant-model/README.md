# The small language model of the assistant

Trained from nothing. Its sentences are made by rules in `sentences.mjs`; no other model and no outside text went into it. 2.7 million numbers, 2.8 MB.

```
node data.mjs train 4000000 1     # sentences and their steps
node data.mjs val 4000 2
python train.py 25                # minutes, on four processor cores; needs PyTorch and NumPy
python train.py 15 net.pt         # goes on from there, for example with new sentences
python export.py net.pt           # own.bin, which belongs into assistant/
```

Run the commands in this folder. When an earth or a window gets a new name, change `names.json`, add its other names to `sentences.mjs` and train again. `src/assistant-own.js` reads the words, runs the network and keeps its answers in the form of steps.
