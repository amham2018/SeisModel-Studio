// Python files that go with a training set. @NAME@ is filled in for the chosen goal.
const trainingPython={
load:`"""Reads a SeisModel Studio training set. Needs numpy.

    from load_dataset import TrainingSet
    train = TrainingSet("train")
    x, y = train[0]          # x: (channels, traces, samples), y: (traces, samples)

Put all parts of the dataset in one folder, next to this file.
"""
import csv, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
INPUTS = @INPUTS@
TARGET = "@TARGET@"
KIND = "@KIND@"            # mask, classes or values
CLASSES = @CLASSES@


def read(root, name, item):
    """One array of one model, as sections (sections, traces, samples)."""
    folder = os.path.join(root, name)
    if os.path.isdir(folder) and os.path.exists(os.path.join(folder, item + ".npy")):
        a = np.load(os.path.join(folder, item + ".npy"))
    elif os.path.exists(folder + ".npz"):
        a = np.load(folder + ".npz")[item]
    elif os.path.exists(os.path.join(folder, item + ".sgy")):
        import segyio
        with segyio.open(os.path.join(folder, item + ".sgy"), strict=False) as f:
            line = f.attributes(segyio.TraceField.INLINE_3D)[:]
            a = f.trace.raw[:].reshape(len(np.unique(line)), -1, len(f.samples))
    else:
        raise FileNotFoundError(f"{item} of {name} is not in {root}")
    return a.reshape(-1, a.shape[-2], a.shape[-1])


class TrainingSet:
    def __init__(self, split="train", root=HERE, inputs=INPUTS, target=TARGET):
        self.root, self.inputs, self.target = root, inputs, target
        with open(os.path.join(root, "index.csv"), newline="") as f:
            self.models = [r for r in csv.DictReader(f) if split in ("all", r["split"])]
        self.items = [(m["id"], k) for m in self.models for k in range(int(m["sections"]))]
        self.last = None

    def __len__(self):
        return len(self.items)

    def model(self, name):
        if self.last is None or self.last[0] != name:
            x = np.stack([read(self.root, name, i) for i in self.inputs], 1).astype("float32")
            x /= x.std() + 1e-12
            self.last = name, x, read(self.root, name, self.target)
        return self.last[1:]

    def __getitem__(self, i):
        name, k = self.items[i]
        x, y = self.model(name)
        return x[k], y[k]


if __name__ == "__main__":
    for split in ("train", "validation", "test"):
        data = TrainingSet(split)
        print(f"{split}: {len(data.models)} models, {len(data)} sections", end="")
        if len(data):
            x, y = data[0]
            print(f", input {x.shape}, {TARGET} {y.shape} from {y.min():.4g} to {y.max():.4g}", end="")
        print()
`,
train:`"""A small U-Net as a first result for this dataset. Needs numpy and torch.

    python train_unet.py --steps 2000
    python score.py

It saves the best network in unet.pt and its answers for the test models in predictions/.
"""
import argparse, os
import numpy as np, torch
from torch import nn
from torch.nn import functional as F
from load_dataset import TrainingSet, INPUTS, KIND, CLASSES, HERE

p = argparse.ArgumentParser()
p.add_argument("--steps", type=int, default=2000)
p.add_argument("--batch", type=int, default=8)
p.add_argument("--size", type=int, default=128)
p.add_argument("--width", type=int, default=24)
args = p.parse_args()
device = "cuda" if torch.cuda.is_available() else "cpu"
torch.manual_seed(0)
rng = np.random.default_rng(0)


def block(a, b):
    return nn.Sequential(nn.Conv2d(a, b, 3, padding=1), nn.GroupNorm(4, b), nn.ReLU(), nn.Conv2d(b, b, 3, padding=1), nn.GroupNorm(4, b), nn.ReLU())


class UNet(nn.Module):
    def __init__(self, inputs, outputs, w):
        super().__init__()
        self.down = nn.ModuleList([block(inputs, w), block(w, 2 * w), block(2 * w, 4 * w), block(4 * w, 8 * w)])
        self.up = nn.ModuleList([block(12 * w, 4 * w), block(6 * w, 2 * w), block(3 * w, w)])
        self.out = nn.Conv2d(w, outputs, 1)

    def forward(self, x):
        kept = []
        for i, b in enumerate(self.down):
            x = b(F.max_pool2d(x, 2) if i else x)
            kept.append(x)
        for b, k in zip(self.up, kept[-2::-1]):
            x = b(torch.cat([F.interpolate(x, scale_factor=2, mode="bilinear", align_corners=False), k], 1))
        return self.out(x)


def every(split):
    data = TrainingSet(split)
    return data, [data[i] for i in range(len(data))]


train_set, train = every("train")
_, valid = every("validation")
valid = valid or train[:4]
if not train:
    raise SystemExit("This dataset has no training models.")
outputs = len(CLASSES) if KIND == "classes" else 1
mean = np.mean([y.mean() for _, y in train]) if KIND == "values" else 0.0
std = np.sqrt(np.mean([((y - mean) ** 2).mean() for _, y in train])) + 1e-12 if KIND == "values" else 1.0
if KIND == "mask":
    share = np.mean([(y > 0).mean() for _, y in train])
    weight = torch.tensor(float(np.clip((1 - share) / max(share, 1e-6), 1, 20)), device=device)
if KIND == "classes":
    count = np.bincount(np.concatenate([y.ravel()[::7] for _, y in train]).astype(int), minlength=outputs)
    weight = torch.tensor(np.where(count, 1 / np.sqrt(count / count.sum() + 1e-3), 0), dtype=torch.float32, device=device)


def crop(x, y):
    s = args.size
    x = np.pad(x, ((0, 0), (0, max(0, s - x.shape[1])), (0, max(0, s - x.shape[2]))), mode="edge")
    y = np.pad(y, ((0, max(0, s - y.shape[0])), (0, max(0, s - y.shape[1]))), mode="edge")
    i, j = rng.integers(0, x.shape[1] - s + 1), rng.integers(0, x.shape[2] - s + 1)
    x, y = x[:, i:i + s, j:j + s], y[i:i + s, j:j + s]
    return (x[:, ::-1], y[::-1]) if rng.random() < 0.5 else (x, y)


def loss_of(q, y):
    if KIND == "classes":
        return F.cross_entropy(q, y.long(), weight=weight)
    if KIND == "mask":
        y = (y > 0).float()
        s = torch.sigmoid(q[:, 0])
        dice = 1 - (2 * (s * y).sum() + 1) / (s.sum() + y.sum() + 1)
        return F.binary_cross_entropy_with_logits(q[:, 0], y, pos_weight=weight) + dice
    return F.smooth_l1_loss(q[:, 0], (y.float() - mean) / std)


@torch.no_grad()
def answer(net, x):
    """Raw output for a whole section of any size."""
    n, m = x.shape[1:]
    x = np.pad(x, ((0, 0), (0, -n % 8), (0, -m % 8)), mode="edge")
    return net(torch.from_numpy(x.copy())[None].to(device))[..., :n, :m]


net = UNet(len(INPUTS), outputs, args.width).to(device)
adam = torch.optim.AdamW(net.parameters(), lr=1e-3)
plan = torch.optim.lr_scheduler.OneCycleLR(adam, 2e-3, total_steps=args.steps)
best = np.inf
for step in range(1, args.steps + 1):
    net.train()
    pairs = [crop(*train[rng.integers(len(train))]) for _ in range(args.batch)]
    x = torch.from_numpy(np.stack([a for a, _ in pairs])).to(device)
    y = torch.from_numpy(np.stack([b for _, b in pairs])).to(device)
    loss = loss_of(net(x), y)
    adam.zero_grad()
    loss.backward()
    adam.step()
    plan.step()
    if step % max(1, args.steps // 10) == 0 or step == args.steps:
        net.eval()
        with torch.no_grad():
            v = np.mean([loss_of(answer(net, a), torch.from_numpy(b.copy())[None].to(device)).item() for a, b in valid])
        print(f"step {step}: training loss {loss.item():.4f}, validation loss {v:.4f}", flush=True)
        if v < best:
            best = v
            torch.save(net.state_dict(), os.path.join(HERE, "unet.pt"))

net.load_state_dict(torch.load(os.path.join(HERE, "unet.pt")))
net.eval()
folder = os.path.join(HERE, "predictions")
os.makedirs(folder, exist_ok=True)
test = TrainingSet("test")
for m in test.models:
    x, _ = test.model(m["id"])
    q = torch.cat([answer(net, s) for s in x])
    q = q.argmax(1) if KIND == "classes" else (torch.sigmoid(q[:, 0]) if KIND == "mask" else q[:, 0] * std + mean)
    np.save(os.path.join(folder, m["id"] + ".npy"), q.cpu().numpy())
print(f"{len(test.models)} test models answered in predictions/. Run score.py.")
`,
score:`"""Scores predictions/<id>.npy against the true labels. Needs numpy.

    python score.py                         # test models of this dataset
    python score.py --predictions my_folder --split all

Each file has the axes of the label, or (sections, traces, samples).
"""
import argparse, os
import numpy as np
from load_dataset import TrainingSet, read, TARGET, KIND, CLASSES, HERE

p = argparse.ArgumentParser()
p.add_argument("--predictions", default=os.path.join(HERE, "predictions"))
p.add_argument("--split", default="test")
args = p.parse_args()
pairs = []
for m in TrainingSet(args.split).models:
    path = os.path.join(args.predictions, m["id"] + ".npy")
    if not os.path.exists(path):
        print(m["id"], "has no prediction")
        continue
    y = read(HERE, m["id"], TARGET)
    pairs.append((m, np.load(path).reshape(y.shape), y))
if not pairs:
    raise SystemExit("Nothing to score.")
q = np.concatenate([a.ravel() for _, a, _ in pairs]).astype("float64")
y = np.concatenate([b.ravel() for _, _, b in pairs]).astype("float64")
print(f"{len(pairs)} models, target {TARGET}")
if KIND == "mask":
    y = y > 0
    rows = []
    for t in np.arange(0.05, 1, 0.05):
        a = q >= t
        hit = (a & y).sum()
        rows.append((2 * hit / max(1, a.sum() + y.sum()), t, hit / max(1, a.sum()), hit / max(1, y.sum()), hit / max(1, (a | y).sum())))
    f1, t, precision, recall, iou = max(rows)
    print(f"best threshold {t:.2f}: F1 {f1:.3f}, precision {precision:.3f}, recall {recall:.3f}, IoU {iou:.3f}")
elif KIND == "classes":
    print(f"accuracy {(q == y).mean():.3f}")
    scores = []
    for k, name in enumerate(CLASSES):
        a, b = q == k, y == k
        if b.any():
            scores.append((a & b).sum() / (a | b).sum())
            print(f"  {name}: IoU {scores[-1]:.3f}, {100 * b.mean():.1f}% of samples")
    print(f"mean IoU {np.mean(scores):.3f}")
else:
    e = q - y
    print(f"mean absolute error {np.abs(e).mean():.4g}, RMS error {np.sqrt((e ** 2).mean()):.4g}, R2 {1 - (e ** 2).sum() / ((y - y.mean()) ** 2).sum():.3f}, correlation {np.corrcoef(q, y)[0, 1]:.3f}")
`};
