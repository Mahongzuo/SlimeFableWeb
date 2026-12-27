"""A soft, continuous contact patch sliding over dry ground. No discrete notes."""
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.interpolate import CubicSpline

def glide(rate=48000):
    rng=np.random.default_rng(70513)
    n=13*rate
    def bed(lo,hi):
        filt=butter(2,[lo,hi],btype='bandpass',fs=rate,output='sos')
        y=sosfilt(filt,rng.standard_normal(n))
        return y/np.std(y)
    def pressure(f):
        # Each layer stretches independently, with no fixed cadence.
        t=np.linspace(0,1,round(13*f))
        field=CubicSpline(t,rng.uniform(-1,1,len(t)))(np.linspace(0,1,n))
        return np.clip(field,-1,1)
    weight=pressure(2.4)
    grain=pressure(25)
    film=bed(340,790)*(.32+.048*grain+.072*weight)
    slide=bed(530,1430)*(.24-.068*weight+.075*pressure(6))
    # A dense fibre-like texture gives slight grip without wet pops or bass taps.
    drag=bed(1080,2660)*(.063+.032*pressure(10)+.03*grain)
    edge=bed(1960,4180)*(.026+.011*pressure(15))
    grip=np.tanh(3.7*bed(170,660))
    body=(film+slide+drag+edge+.085*grip)*(.76+.23*pressure(3)+.075*pressure(8))
    body=sosfilt(butter(2,230,btype='highpass',fs=rate,output='sos'),body)
    # Shallow stick-slip flexes the film as it stretches along the floor.
    shear=.62+.17*pressure(7)+.09*pressure(41)+.07*pressure(95)
    body=body*shear+.13*np.tanh(1.4*bed(350,870))*(.64+.36*pressure(13))
    side=.015*bed(610,2100)
    return np.column_stack((body+side,body-side))
