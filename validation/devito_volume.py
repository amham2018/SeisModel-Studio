"""The same 3D shot with Devito, and the difference. python validation/devito_volume.py OUT.json [cells in 100 m: 8, 10 or 12]"""
import json, sys
import numpy as np
from devito import Grid, Function, TimeFunction, SparseTimeFunction, SparseFunction, Eq, Operator, solve, grad, div, configuration
configuration['log-level'] = 'ERROR'
configuration['language'] = 'openmp'
a = json.load(open(sys.argv[1])); h = 100/float(sys.argv[2]) if len(sys.argv) > 2 else 10.  # cells in 100 m
# Plain rock goes on for 400 m around the model before the absorbing zone begins. A zone that touches the model
# changes waves that run along it by several percent.
f, before, pad, gap = 12., .16, 800., 400.
step = lambda d, s=30.: .5 + .5*np.tanh(d/s)
def rock(x, y, z):
    bed, salt = step(z - (380 + .18*x + .1*y)), step(130 - np.sqrt((x-620)**2 + (y-420)**2 + (z-330)**2))
    v, r = 2000 + 500*z/800, 2.1 + .1*z/800
    v = v + (3000-v)*bed; r = r + (2.45-r)*bed
    return v + (4300-v)*salt, r + (2.15-r)*salt
size = np.array([1000., 800., 800.]); n = np.round((size + 2*pad)/h).astype(int) + 1
# Every shot and receiver is on a node, for cells of 12.5, 10 or 100/12 m, so nothing is interpolated between nodes.
z0 = a['shot'][2]; origin = (-pad, -pad, z0 - h*np.ceil((z0 + pad)/h))
axes = [np.arange(k)*h + o for k, o in zip(n, origin)]
X = np.meshgrid(*[np.clip(q, 0, m) for q, m in zip(axes, size)], indexing='ij')
v, r = rock(*X)
grid = Grid(shape=tuple(n), extent=tuple((n-1)*h), origin=origin, dtype=np.float32)
so = 12
p = TimeFunction(name='p', grid=grid, time_order=2, space_order=so)
m = Function(name='m', grid=grid, space_order=so); m.data_with_halo[:] = np.pad(1/(r*v*v), so, mode='edge')
b = Function(name='b', grid=grid, space_order=so); b.data_with_halo[:] = np.pad(1/r, so, mode='edge')
d = Function(name='d', grid=grid)
w = sum(np.maximum(0, (np.maximum(-q, q - k) - gap)/(pad - gap)).reshape([-1 if i == j else 1 for j in range(3)])**2 for i, (q, k) in enumerate(zip(axes, size)))
d.data[:] = (1/(r*v*v))*w*3*v/(pad - gap)*np.log(1e3)
dt = .15*h/v.max(); steps = int(np.ceil((before + a['ns']*a['sample'])/dt)) + 2
time = np.arange(steps)*dt - before
y = (np.pi*f*time)**2; pulse = (1 - 2*y)*np.exp(-y)
src = SparseTimeFunction(name='src', grid=grid, npoint=1, nt=steps, coordinates=np.array([a['shot']]))
src.data[:, 0] = pulse/rock(*a['shot'])[1]/h**3
rec = SparseTimeFunction(name='rec', grid=grid, npoint=len(a['receivers']), nt=steps, coordinates=np.array(a['receivers']))
eq = m*p.dt2 - div(b*grad(p, shift=.5), shift=-.5) + d*p.dt
s = grid.stepping_dim.spacing
op = Operator([Eq(p.forward, solve(eq, p.forward))] + src.inject(field=p.forward, expr=src*s**2/m) + rec.interpolate(expr=p))
op.apply(time_M=steps-2, dt=dt)
t = np.arange(a['ns'])*a['sample']; app = np.array(a['traces']).reshape(-1, a['ns']); bad = []
for i in range(len(app)):
    # The pulse injected at step n acts on the wavefield of the next step.
    ref = np.interp(t, time, np.asarray(rec.data)[:, i]); e = np.sqrt(((app[i]-ref)**2).sum()/(ref**2).sum()); bad.append(e)
    print('Receiver %s, misfit %.2f %%, size app/Devito %.4f' % (np.round(a['receivers'][i][:2]).astype(int).tolist(), 100*e, np.dot(app[i], ref)/np.dot(ref, ref)))
print('Devito cells %g m, misfit of all traces %.2f %%' % (h, 100*np.sqrt(np.mean(np.square(bad)))))
np.save(sys.argv[1].replace('.json', '-devito-%g.npy' % h), np.asarray([np.interp(t, time, np.asarray(rec.data)[:, i]) for i in range(len(app))]))
