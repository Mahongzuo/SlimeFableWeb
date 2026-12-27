"""A soft suction release, damped rubber pop and two tiny beads. No samples."""
import numpy as np
from scipy.signal import butter,sosfilt
def bounce(rate=48000):
 r=np.random.default_rng(2801)
 t=np.arange(int(.246*rate))/rate
 def plip(start,low,high,rise,decay,amp):
  u=np.maximum(0,t-start)
  phase=2*np.pi*(high*u+(low-high)*rise*(1-np.exp(-u/rise)))
  return amp*(1-np.exp(-u/.0036))*np.exp(-u/decay)*(np.sin(phase)+.13*np.sin(phase*2.04)+.038*np.sin(phase*3.05))
 def breath(lo,hi,start,duration):
  x=sosfilt(butter(2,[lo,hi],btype='bandpass',fs=rate,output='sos'),r.standard_normal(len(t)))
  return (x/np.std(x))*np.sin(np.pi*np.clip((t-start)/duration,0,1))**2
 body=plip(0,170,112,.011,.032,.58)+plip(.029,242,466,.022,.019,.71)
 body+=plip(.069,467,792,.013,.012,.23)+plip(.012,540,408,.014,.013,.085)
 body+=.061*breath(260,1660,0,.056)+.031*breath(590,3260,.02,.122)
 return np.stack([body+.006*breath(840,2810,.006,.179) for _ in range(2)],axis=1)

# Short, overlapping surface contacts and a small elastic return. No bass hit.
def landing(rate=48000):
 r=np.random.default_rng(2602)
 t=np.arange(int(.184*rate))/rate
 def fold(start,length,lo,hi):
  x=sosfilt(butter(2,[lo,hi],btype='bandpass',fs=rate,output='sos'),r.standard_normal(len(t)))
  return x/np.std(x)*np.sin(np.pi*np.clip((t-start)/length,0,1))**1.7
 def bead(start,first,last,decay):
  u=np.maximum(t-start,0)
  phase=2*np.pi*(last*u+(first-last)*decay*.56*(1-np.exp(-u/(decay*.56))))
  return (np.sin(phase)+.12*np.sin(2.11*phase))*(1-np.exp(-u/.0021))*np.exp(-u/decay)
 body=fold(0,.034,650,3200)*.058+fold(.004,.087,380,1270)*.086+fold(.019,.043,1030,2870)*.029
 body+=bead(.004,810,355,.013)*.41+bead(.013,575,294,.017)*.31+bead(.031,465,320,.012)*.12
 body+=bead(.054,397,570,.012)*.109+bead(.063,814,761,.008)*.042
 body+=bead(.003,628,265,.022)*.59+bead(.046,401,688,.014)*.24
 body+=fold(.032,.09,565,1550)*.029+bead(.066,431,752,.011)*.134
 body+=bead(.028,421,304,.018)*.24+bead(.056,513,394,.017)*.21
 return np.stack([sosfilt(butter(3,235,'highpass',fs=rate,output='sos'),body+.012*fold(.01,.096,740,2350)) for _ in range(2)],axis=1)
