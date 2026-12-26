import test from 'node:test';import assert from 'node:assert/strict';
import{blocked}from'../../src/sight.js';
// the camera as game.js places it behind a hero at 0,-10.4: landscape and portrait
const cams=[[.50,30],[.64,46]].map(([p,d])=>({x:0,y:.7+Math.sin(p)*d,z:-9.85+Math.cos(p)*d}));
// a roof over the house at 5.4,-6.2, as level.js lays its hiding spheres
const roof=[3.4,5.4,7.4].flatMap(x=>[1.3,2.8].map(y=>[x,y,-6.2,1.9]));
test('a body behind a roof is hidden in both screen shapes',()=>{for(const c of cams)assert.equal(blocked(roof,c,3.6,0,-9.4),true)});
test('a body in the open lane or in front of the house is not',()=>{for(const c of cams){assert.equal(blocked(roof,c,0,0,-10.4),false);assert.equal(blocked(roof,c,3.6,0,-2),false)}});
test('nothing tall, nothing hidden',()=>{for(const c of cams)assert.equal(blocked([],c,3.6,0,-9.4),false)});
