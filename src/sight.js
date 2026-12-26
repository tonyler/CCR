// is something tall between the camera and a body? spheres are [x,y,z,r], cam is {x,y,z}
export function blocked(spheres,cam,x,y,z){const X=cam.x-x,Y=cam.y-y-.9,Z=cam.z-z,L=Math.hypot(X,Y,Z);for(const[a,b,c,r]of spheres){const u=a-x,v=b-y-.9,w=c-z;if(Math.abs(u)>9||w<-4||w>24)continue;const t=(u*X+v*Y+w*Z)/L;if(t>.4&&t<L+r&&u*u+v*v+w*w-t*t<(r+.3)**2)return true}return false}
