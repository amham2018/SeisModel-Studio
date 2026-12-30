"""The shots of validation/equations.mjs with Devito. python validation/devito_equations.py OUT.json CASE [cell in m]"""
import json, sys
import numpy as np
from devito import Grid, Function, TimeFunction, VectorTimeFunction, TensorTimeFunction, SparseTimeFunction, Eq, Operator, solve, grad, div, diag, configuration
configuration['log-level'] = 'ERROR'; configuration['language'] = 'openmp'
a = json.load(open(sys.argv[1])); case = sys.argv[2]; h = float(sys.argv[3]) if len(sys.argv) > 3 else 8.
# Enough rock around the model that no echo of its edges can come back within the record.
g = a['g']; f = g['hz']; before = 1.5/f; pad, gap = 3100., 2600.; size = np.array([2400., 1600.]); so = 12
step = lambda d, s=40.: .5 + .5*np.tanh(d/s)
def rock(x, z):
    bed, salt = step(z - (700 + .2*x)), step(220 - np.hypot(x - 1500, z - 650))
    mix = lambda v, b, s: (lambda u: u + (s - u)*salt)(v + (b - v)*bed)
    return mix(2000 + .3*z, 3100., 4300.), mix(900 + .2*z, 1700., 2400.), mix(2.1 + 0*z, 2.4, 2.15)
n = np.round((size + 2*pad)/h).astype(int) + 1; axes = [np.arange(k)*h - pad for k in n]
vp, vs, rho = rock(*np.meshgrid(*[np.clip(q, 0, m) for q, m in zip(axes, size)], indexing='ij'))
grid = Grid(shape=tuple(n), extent=tuple((n-1)*h), origin=(-pad, -pad), dtype=np.float64); x, z = grid.dimensions
def F(name, v):
    q = Function(name=name, grid=grid, space_order=so); q.data_with_halo[:] = np.pad(v, so, mode='edge'); return q
w = [np.maximum(0, np.maximum(-q, q - k) - gap)/(pad - gap) for q, k in zip(axes, size)]
sig = 3*7*vp.max()/(pad - gap)*(w[0][:, None]**2 + w[1][None, :]**2)
# 64 bits, because rounding grows over thousands of small steps.
dt = .12*h/vp.max(); steps = int(np.ceil((before + g['record'])/dt)) + 4; time = np.arange(steps)*dt - before
pulse = lambda t: (1 - 2*(np.pi*f*t)**2)*np.exp(-(np.pi*f*t)**2)
s = grid.stepping_dim.spacing; shot = np.array([[g['shot']['x'], g['shot']['z']]]); rec = np.array([[r['x'], r['z']] for r in g['receivers']])
src = SparseTimeFunction(name='src', grid=grid, npoint=1, nt=steps, coordinates=shot)
R = SparseTimeFunction(name='R', grid=grid, npoint=len(rec), nt=steps, coordinates=rec); D = F('D', sig)
v0, _, r0 = rock(*[np.array([q]) for q in shot[0]]); shift = 0.
if case == 'density':
    p = TimeFunction(name='p', grid=grid, time_order=2, space_order=so); m, b = F('m', 1/(rho*vp**2)), F('b', 1/rho)
    src.data[:, 0] = pulse(time)*v0[0]**2/h**2
    ops = [Eq(p.forward, solve(m*(p.dt2 + 2*D*p.dtc) - div(b*grad(p, shift=.5), shift=-.5), p.forward))] + src.inject(field=p.forward, expr=src*s**2) + R.interpolate(expr=p)
elif case == 'tti':
    # The rock is isotropic at the source, so that no slow S wave is excited there.
    # Rotated second derivatives written out for a constant tilt: H = dzz along the rock, V = across it.
    c, t = np.cos(.5), np.sin(.5); P = [TimeFunction(name=k, grid=grid, time_order=2, space_order=so) for k in 'hv']; m = F('m', 1/vp**2)
    H = lambda q: c*c*q.dx2 + t*t*q.dy2 - 2*c*t*q.dx.dy; V = lambda q: t*t*q.dx2 + c*c*q.dy2 + 2*c*t*q.dx.dy
    src.data[:, 0] = pulse(time)*v0[0]**2/h**2; X = np.meshgrid(*axes, indexing='ij'); k = 1 - np.exp(-((X[0] - shot[0, 0])**2 + (X[1] - shot[0, 1])**2)/200**2)
    A, B = F('A', 1 + .4*k), F('B', np.sqrt(1 + .2*k))
    L = [A*H(P[0]) + B*V(P[1]), B*H(P[0]) + V(P[1])]
    ops = [Eq(q.forward, solve(m*(q.dt2 + 2*D*q.dtc) - l, q.forward)) for q, l in zip(P, L)]
    for q in P: ops += src.inject(field=q.forward, expr=src*s**2)
    ops += R.interpolate(expr=(2*P[0] + P[1])/3)
else:
    # Velocity and stress on a staggered grid, another form of the same physics.
    v = VectorTimeFunction(name='v', grid=grid, space_order=so, time_order=1); T = TensorTimeFunction(name='T', grid=grid, space_order=so, time_order=1)
    l, mu, b = F('l', rho*(vp**2 - 2*vs**2)), F('mu', rho*vs**2), F('b', 1/rho); G = F('G', np.exp(-sig*dt))
    # A point pushes both normal stresses. The stress takes its rate of change.
    src.data[:, 0] = -(pulse(time + dt) - pulse(time))/dt/h**2
    e = grad(v.forward) + grad(v.forward).transpose(inner=False)
    ops = [Eq(v.forward, G*(v + s*b*div(T))), Eq(T.forward, G*(T + s*(l*diag(div(v.forward)) + mu*e)))]
    for q in (T[0, 0], T[1, 1]): ops += src.inject(field=q.forward, expr=src*s)
    ops += R.interpolate(expr=(T[0, 0] + T[1, 1])/2)
Operator(ops).apply(time_M=steps-2, dt=dt)
q = np.asarray(R.data).copy().astype(float); t = np.arange(a['cases'][case]['ns'])*g['sample']; now = time
app = np.array(a['cases'][case]['traces']).reshape(len(rec), -1); ref = np.array([np.interp(t, now, k) for k in q.T])
best = lambda u, r: min((np.sqrt(((np.interp(t - k*1e-4, t, u) - r)**2).sum()/(r**2).sum()), k*.1) for k in range(-30, 31))
for u, r, k in zip(app, ref, rec):
    e, late = best(u, r); print('%s, receiver at %d m: misfit %.2f %%, size %.4f (best after a shift of %.1f ms: %.2f %%)' % (case, k[0], 100*np.sqrt(((u-r)**2).sum()/(r**2).sum()), u@r/(r@r), late, 100*e))
print(case, 'all traces %.2f %%' % (100*np.sqrt(((app-ref)**2).sum()/(ref**2).sum())))
np.save(sys.argv[1].replace('.json', '-%s-%g.npy' % (case, h)), ref)
