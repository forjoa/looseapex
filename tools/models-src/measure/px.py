"""px.py car photo x0,y0,s X,Y ... : shown pixels on the skin"""
import sys;a=sys.argv;sys.argv=['x'];exec(open('probe.py').read().split("if __name__")[0]);c=[float(v) for v in a[3].split(',')];L=[tuple(map(float,q.split(','))) for q in a[4:]]
P,ok=seen(a[1],a[2],[(x/c[2]+c[0],y/c[2]+c[1]) for x,y in L]);print(a[2],*[f'{p}->{q.round(3).tolist()}{"" if k else " miss"}' for p,q,k in zip(L,P,ok)],sep='\n  ')
